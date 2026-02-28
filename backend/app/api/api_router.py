# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Ingestion router — POST /ingest, GET /health
"""
import asyncio
import logging
import os
import socket
import uuid
from ipaddress import ip_address
from typing import Annotated
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile

from app.core.auth import require_api_key
from app.core.db import get_collection
from app.core.storage import upload_file, delete_file
from app.models.entry import IngestionEntry
from app.processors.audio import process_audio
from app.processors.detector import InputType, detect_input_type
from app.processors.document import process_document
from app.processors.web import process_web
from app.processors.youtube import process_youtube
from app.processors.categorizer import classify

logger = logging.getLogger(__name__)

router = APIRouter()

_STORAGE_ENABLED = bool(os.getenv("GCS_BUCKET"))
_MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB
_MAX_TEXT_CHARS = 500_000


def _validate_url(url: str) -> None:
    """Block SSRF: reject private IPs, non-http schemes, cloud metadata."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise ValueError(f"URL scheme '{parsed.scheme}' not allowed.")
    hostname = parsed.hostname or ""
    blocked = {"localhost", "metadata.google.internal", "169.254.169.254"}
    if hostname in blocked:
        raise ValueError("URL target is not allowed.")
    try:
        resolved = socket.getaddrinfo(hostname, None)
        for _, _, _, _, addr in resolved:
            ip = ip_address(addr[0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                raise ValueError("URL resolves to a private/reserved address.")
    except socket.gaierror:
        raise ValueError(f"Cannot resolve hostname: {hostname}")


async def _persist(
    result: dict,
    file_url: str | None = None,
    source_url: str | None = None,
) -> str:
    """Classify, save a processed result to MongoDB, and return its entry_id."""
    # Auto-classify content
    cats = classify(result.get("content", ""), result.get("metadata"))
    result["main_category"] = cats["main_category"]
    result["subcategories"] = cats["subcategories"]

    entry_id = uuid.uuid4().hex
    entry = IngestionEntry.from_result(
        entry_id=entry_id,
        result=result,
        file_url=file_url,
        source_url=source_url,
    )
    col = get_collection("entries")
    # PyMongo is synchronous — run in a thread to avoid blocking the event loop
    await asyncio.to_thread(col.insert_one, entry.to_mongo())
    return entry_id


@router.post("/ingest", summary="Ingest any type of content", dependencies=[Depends(require_api_key)])
async def ingest(
    file: Annotated[UploadFile | None, File(description="Audio or document file")] = None,
    url: Annotated[str | None, Form(description="YouTube URL, web page, or direct file link")] = None,
    text: Annotated[str | None, Form(description="Plain text to store as-is")] = None,
):
    """
    Ingest content from any source and return structured output.

    - **file**: audio (mp3, wav, m4a…) or document (pdf, docx, txt…)
    - **url**: YouTube URL, web page, or direct link to a file
    - **text**: raw plain text
    """
    if not file and not url and not text:
        raise HTTPException(
            status_code=422,
            detail="Provide at least one of: 'file' (upload), 'url', or 'text'.",
        )

    # ── Validate URL (SSRF protection) ─────────────────────────────────
    if url:
        try:
            _validate_url(url)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))

    # ── Enforce upload size limit ──────────────────────────────────────
    if file:
        contents = await file.read()
        if len(contents) > _MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File too large. Max {_MAX_UPLOAD_BYTES // (1024*1024)} MB.",
            )
        # Seek back so processors can re-read if needed
        await file.seek(0)

    # ── Enforce text length limit ──────────────────────────────────────
    if text and len(text) > _MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=413,
            detail=f"Text too long. Max {_MAX_TEXT_CHARS:,} characters.",
        )

    try:
        input_type = detect_input_type(
            text=text,
            url=url,
            filename=file.filename if file else None,
            content_type=file.content_type if file else None,
        )

        # ── AUDIO ──────────────────────────────────────────────────────────
        if input_type == InputType.AUDIO:
            file_bytes = await file.read() if file else None
            filename_audio = file.filename if file else "audio.mp3"
            ct_audio = (file.content_type if file else None) or "audio/mpeg"
            data = await process_audio(
                file_bytes=file_bytes,
                filename=filename_audio,
                url=url if not file else None,
            )

            # Upload audio file to GCS bucket
            file_url: str | None = None
            if _STORAGE_ENABLED and file_bytes:
                file_url = await upload_file(file_bytes, filename_audio, ct_audio, folder="audio")

            result = {
                "type": InputType.AUDIO,
                "content": data["transcript"],
                "metadata": {
                    "language": data["language"],
                    "language_probability": data.get("language_probability"),
                    "duration_seconds": data["duration_seconds"],
                    "segments": data["segments"],
                    "file_url": file_url,
                },
            }
            entry_id = await _persist(result, file_url=file_url, source_url=url)
            return {**result, "entry_id": entry_id}

        # ── YOUTUBE ────────────────────────────────────────────────────────
        elif input_type == InputType.YOUTUBE:
            data = await process_youtube(url)
            result = {
                "type": InputType.YOUTUBE,
                "content": data.get("title", ""),
                "metadata": data,
            }
            entry_id = await _persist(result, source_url=url)
            return {**result, "entry_id": entry_id}

        # ── DOCUMENT ───────────────────────────────────────────────────────
        elif input_type == InputType.DOCUMENT:
            if file:
                file_bytes = await file.read()
                filename = file.filename
                ct = file.content_type or "application/octet-stream"
            else:
                async with httpx.AsyncClient(timeout=30) as http:
                    r = await http.get(url)
                    r.raise_for_status()
                    file_bytes = r.content
                    ct = r.headers.get("content-type", "application/octet-stream")
                filename = url.split("/")[-1] or "document"

            # Upload raw file to S3 bucket (if storage is configured)
            file_url: str | None = None
            if _STORAGE_ENABLED:
                file_url = await upload_file(file_bytes, filename, ct, folder="documents")

            data = process_document(file_bytes, filename)
            result = {
                "type": InputType.DOCUMENT,
                "content": data["text"],
                "metadata": {
                    "doc_type": data["doc_type"],
                    "filename": data["filename"],
                    "word_count": data["word_count"],
                    "char_count": data["char_count"],
                    "file_url": file_url,
                },
            }
            entry_id = await _persist(result, file_url=file_url, source_url=url)
            return {**result, "entry_id": entry_id}

        # ── WEB ────────────────────────────────────────────────────────────
        elif input_type == InputType.WEB:
            data = await process_web(url)
            result = {
                "type": InputType.WEB,
                "content": data["summary"],
                "metadata": {
                    "title": data["title"],
                    "url": data["url"],
                    "meta_description": data["meta_description"],
                    "raw_text_length": data["raw_text_length"],
                },
            }
            entry_id = await _persist(result, source_url=url)
            return {**result, "entry_id": entry_id}

        # ── PLAIN TEXT ─────────────────────────────────────────────────────
        elif input_type == InputType.TEXT:
            result = {
                "type": InputType.TEXT,
                "content": text,
                "metadata": {
                    "char_count": len(text),
                    "word_count": len(text.split()),
                },
            }
            entry_id = await _persist(result)
            return {**result, "entry_id": entry_id}

    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Ingestion failed")
        raise HTTPException(status_code=500, detail="Internal processing error.")


@router.get("/entries", summary="List all ingested entries")
async def list_entries(
    skip: int = Query(0, ge=0, description="Number of entries to skip"),
    limit: int = Query(50, ge=1, le=200, description="Max entries to return"),
):
    """Return entries stored in MongoDB, newest first (paginated)."""
    col = get_collection("entries")
    docs = await asyncio.to_thread(
        lambda: list(col.find().sort("created_at", -1).skip(skip).limit(limit))
    )
    # Convert ObjectId / datetime for JSON serialisation
    for d in docs:
        d["id"] = d.pop("_id")
        if "created_at" in d:
            d["created_at"] = d["created_at"].isoformat()
    return docs


@router.delete("/entries/{entry_id}", summary="Delete an entry", dependencies=[Depends(require_api_key)])
async def delete_entry(entry_id: str):
    """Remove an entry from MongoDB (and its GCS file, if any) by _id."""
    col = get_collection("entries")
    # Fetch entry first to get file_url before deleting
    entry = await asyncio.to_thread(col.find_one, {"_id": entry_id})
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")

    # Delete file from GCS if it exists
    file_url = entry.get("file_url")
    if file_url:
        try:
            await delete_file(file_url)
        except Exception:
            pass  # Best-effort: don't block deletion if GCS fails

    await asyncio.to_thread(col.delete_one, {"_id": entry_id})
    return {"deleted": entry_id}


@router.get("/health", summary="Health check")
async def health():
    return {"status": "ok", "service": "bREIIn ingestion"}
