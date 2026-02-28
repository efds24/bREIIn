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
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile

from app.core.auth import require_api_key
from app.core.db import get_collection
from app.core.storage import upload_file, delete_file
from app.models.entry import IngestionEntry
from app.processors.audio import process_audio
from app.processors.detector import InputType, detect_input_type
from app.processors.document import process_document
from app.processors.web import process_web
from app.processors.youtube import process_youtube

logger = logging.getLogger(__name__)

router = APIRouter()

_STORAGE_ENABLED = bool(os.getenv("GCS_BUCKET"))
_MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB
_MAX_TEXT_CHARS = 500_000

# ── Categories ─────────────────────────────────────────────────────────

_SIMILARITY_THRESHOLD = 0.55  # minimum cosine similarity to trust neighbours


def _classify_with_llm(llm_service, content: str, metadata: dict | None = None) -> dict:
    """Pure-LLM classification (used when no similar docs exist yet)."""
    meta_str = ""
    if metadata:
        meta_str = "\n".join(f"  {k}: {v}" for k, v in metadata.items() if isinstance(v, str))

    prompt = f"""Classify the following content into EXACTLY one main category and up to 5 subcategories.

Content (first 2000 chars):
{content[:2000]}

Metadata:
{meta_str}

Respond ONLY in this exact format (no extra text):
MAIN_CATEGORY: <category>
SUBCATEGORIES: <sub1>, <sub2>, ...
"""
    response = llm_service.generate_response(prompt)
    main_cat = "General"
    subs: list[str] = []
    for line in response.strip().split("\n"):
        if line.startswith("MAIN_CATEGORY:"):
            candidate = line.replace("MAIN_CATEGORY:", "").strip()
            if candidate:
                main_cat = candidate
        elif line.startswith("SUBCATEGORIES:"):
            subs = [s.strip() for s in line.replace("SUBCATEGORIES:", "").split(",") if s.strip()]
    return {"main_category": main_cat, "subcategories": subs[:5]}


def _classify__and_add_to_embeddings_database(
    doc_id, graph_service, content: str, title: str = ""
) -> dict | None:
    """
    Classify by looking at the categories of the most similar existing documents.
    Returns None if there are no neighbours above the similarity threshold.
    """
    from collections import Counter

    similar = graph_service.add_document(doc_id, content, )
    # Filter by threshold
    similar = [s for s in similar if s.get("score", 0) >= _SIMILARITY_THRESHOLD]
    if not similar:
        return None

    # Fetch categories from MongoDB for the matching doc_ids
    col = get_collection("entries")
    doc_ids = list({s["doc_id"] for s in similar})
    docs = list(col.find({"_id": {"$in": doc_ids}}, {"main_category": 1, "subcategories": 1}))

    if not docs:
        return None

    # Majority vote weighted by similarity score
    score_by_id = {s["doc_id"]: s.get("score", 0) for s in similar}
    cat_weights: dict[str, float] = {}
    all_subs: list[str] = []

    for doc in docs:
        cat = doc.get("main_category", "General")
        weight = score_by_id.get(doc["_id"], 0.5)
        cat_weights[cat] = cat_weights.get(cat, 0) + weight
        all_subs.extend(doc.get("subcategories") or [])

    main_cat = max(cat_weights, key=cat_weights.get)
    # Top subcategories by frequency
    sub_counts = Counter(all_subs)
    top_subs = [s for s, _ in sub_counts.most_common(5)]

    return {"main_category": main_cat, "subcategories": top_subs}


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
    request: Request,
    file_url: str | None = None,
    source_url: str | None = None,
) -> str:
    """Persist the ingestion result: classify, save to MongoDB, index in graph+Qdrant."""
    content = result.get("content", "")
    metadata = result.get("metadata")
    doc_type = str(result.get("type", "text"))
    graph_service = getattr(request.app.state, "graph_service", None)
    llm_service = getattr(request.app.state, "llm_service", None)
    
    # ponemos titulo a nuestro contenido con un llm
    if llm_service:
        try:
            title_prompt = f"Generate a concise title (max 10 words) for the following content:\n\n{content[:2000]}"
            title_response = llm_service.generate_response(title_prompt)
            title = title_response.strip().split("\n")[0][:100]  
        except Exception:
            title = ""
    if graph_service:
        entry_id = uuid.uuid4().hex
        doc_id = graph_service.add_document(doc_id=entry_id, content=content, doc_type=doc_type, title=title, metadata=metadata)
        doc = graph_service.get_document_by_id(doc_id)
        if doc:
            result["main_category"] = doc.get("main_topic", "")
            result["subcategories"] = doc.get("subtopics", [])
            entry = IngestionEntry.from_result(
                entry_id=entry_id,
                result=result,
                file_url=file_url,
                source_url=source_url,
            )
            col = get_collection("entries")
            await asyncio.to_thread(col.insert_one, entry.to_mongo())
            
    return entry_id
            
        

async def _persist_v1(
    result: dict,
    request: Request,
    file_url: str | None = None,
    source_url: str | None = None,
) -> str:
    """Classify via embeddings/graph → LLM fallback, save to MongoDB, index in graph+Qdrant."""
    content = result.get("content", "")
    metadata = result.get("metadata")
    graph_service = getattr(request.app.state, "graph_service", None)
    llm_service = getattr(request.app.state, "llm_service", None)

    cats = None

    # 1. Try embedding-based classification (nearest-neighbour vote)
    if graph_service:
        try:
            cats = await asyncio.to_thread(_classify__and_add_to_embeddings_database, graph_service, content)
            if cats:
                logger.info("Classified via embeddings: %s", cats["main_category"])
        except Exception:
            logger.warning("Embedding classification failed")

    # 2. Fallback to LLM classification (no close neighbours or no embeddings)
    if not cats and llm_service:
        try:
            cats = await asyncio.to_thread(_classify_with_llm, llm_service, content, metadata)
            logger.info("Classified via LLM: %s", cats["main_category"])
        except Exception:
            logger.warning("LLM classification also failed, defaulting to General")

    if not cats:
        cats = {"main_category": "General", "subcategories": []}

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
    await asyncio.to_thread(col.insert_one, entry.to_mongo())

    # ── Index in graph + Qdrant (best-effort, non-blocking) ────────────
    graph_service = getattr(request.app.state, "graph_service", None)
    if graph_service:
        try:
            content = result.get("content", "")
            doc_type = str(result.get("type", "text"))
            title = (result.get("metadata") or {}).get("title") or \
                    (result.get("metadata") or {}).get("filename") or \
                    content[:80]
            metadata = result.get("metadata") or {}
            await asyncio.to_thread(
                graph_service.add_document,
                doc_id=entry_id,
                content=content,
                doc_type=doc_type,
                title=title,
                metadata=metadata,
            )
            logger.info("Indexed entry %s in graph + Qdrant", entry_id)
        except Exception:
            logger.exception("Graph/embedding indexing failed for %s (non-fatal)", entry_id)

    return entry_id


@router.post("/ingest", summary="Ingest any type of content", dependencies=[Depends(require_api_key)])
async def ingest(
    request: Request,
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
            entry_id = await _persist(result, request, file_url=file_url, source_url=url)
            return {**result, "entry_id": entry_id}

        # ── YOUTUBE ────────────────────────────────────────────────────────
        elif input_type == InputType.YOUTUBE:
            data = await process_youtube(url)
            result = {
                "type": InputType.YOUTUBE,
                "content": data.get("title", ""),
                "metadata": data,
            }
            entry_id = await _persist(result, request, source_url=url)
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
            entry_id = await _persist(result, request, file_url=file_url, source_url=url)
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
            entry_id = await _persist(result, request, source_url=url)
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
            entry_id = await _persist(result, request)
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
async def delete_entry(entry_id: str, request: Request):
    """Remove an entry from MongoDB, GCS, Qdrant, and Neo4j by _id."""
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
            pass  # Best-effort

    # Delete vectors from Qdrant
    embedding_service = getattr(request.app.state, "embedding_service", None)
    if embedding_service:
        try:
            await asyncio.to_thread(embedding_service.delete_doc_vectors, entry_id)
        except Exception:
            logger.warning("Failed to delete Qdrant vectors for %s", entry_id)

    # Delete document node from Neo4j
    graph_service = getattr(request.app.state, "graph_service", None)
    if graph_service:
        try:
            await asyncio.to_thread(graph_service.delete_document, entry_id)
        except Exception:
            logger.warning("Failed to delete Neo4j node for %s", entry_id)

    await asyncio.to_thread(col.delete_one, {"_id": entry_id})
    return {"deleted": entry_id}


@router.get("/health", summary="Health check")
async def health():
    return {"status": "ok", "service": "bREIIn ingestion"}


@router.get("/graph/visualize", summary="Get graph data for visualization")
async def graph_visualize(request: Request, limit: int = Query(50, ge=1, le=500)):
    """Return nodes and relationships for graph visualization."""
    graph_service = getattr(request.app.state, "graph_service", None)
    if not graph_service:
        raise HTTPException(503, "Graph service not available")
    data = await asyncio.to_thread(graph_service.visualize_graph, limit)
    return data


@router.get("/graph/stats", summary="Get knowledge graph statistics")
async def graph_stats(request: Request):
    """Return statistics about the document knowledge graph."""
    graph_service = getattr(request.app.state, "graph_service", None)
    if not graph_service:
        raise HTTPException(503, "Graph service not available")
    stats = await asyncio.to_thread(graph_service.get_document_stats)
    return stats


@router.get("/search", summary="Semantic search across documents")
async def semantic_search(
    request: Request,
    q: str = Query(..., min_length=1, description="Search query"),
    top_k: int = Query(10, ge=1, le=50),
):
    """Search documents by semantic similarity using Qdrant."""
    embedding_service = getattr(request.app.state, "embedding_service", None)
    if not embedding_service:
        raise HTTPException(503, "Embedding service not available")
    results = await asyncio.to_thread(embedding_service.search_similar, q, top_k)
    return {"query": q, "results": results}
