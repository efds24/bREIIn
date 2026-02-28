# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Chat router — CRUD for chat sessions stored in MongoDB.
"""
import asyncio
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.db import get_collection
from app.models.chat import ChatMessage, ChatSession

router = APIRouter(prefix="/chat", tags=["chat"])

COLLECTION = "chat_sessions"


# ── Request bodies ────────────────────────────────────────────────────────

class CreateSessionBody(BaseModel):
    title: str = "Nueva conversación"


class AddMessageBody(BaseModel):
    role: str = "user"
    content: str


class UpdateTitleBody(BaseModel):
    title: str


# ── Helpers ───────────────────────────────────────────────────────────────

def _col():
    return get_collection(COLLECTION)


# ── Endpoints ─────────────────────────────────────────────────────────────

@router.get("/sessions")
async def list_sessions():
    """Return all chat sessions (without messages) sorted by newest first."""

    def _query():
        return list(
            _col()
            .find({}, {"messages": 0})
            .sort("updated_at", -1)
        )

    docs = await asyncio.to_thread(_query)
    for d in docs:
        d["id"] = d.pop("_id")
    return docs


@router.post("/sessions", status_code=201)
async def create_session(body: CreateSessionBody):
    """Create a new empty chat session."""
    now = datetime.now(timezone.utc)
    session = ChatSession(
        _id=uuid.uuid4().hex,
        title=body.title,
        messages=[],
        created_at=now,
        updated_at=now,
    )

    def _insert():
        _col().insert_one(session.to_mongo())

    await asyncio.to_thread(_insert)
    return {"id": session.id, "title": session.title, "created_at": session.created_at.isoformat()}


@router.get("/sessions/{session_id}")
async def get_session(session_id: str):
    """Return a full session with all messages."""

    def _find():
        return _col().find_one({"_id": session_id})

    doc = await asyncio.to_thread(_find)
    if not doc:
        raise HTTPException(404, "Session not found")
    doc["id"] = doc.pop("_id")
    return doc


@router.patch("/sessions/{session_id}/title")
async def update_title(session_id: str, body: UpdateTitleBody):
    """Update session title."""

    def _update():
        return _col().update_one(
            {"_id": session_id},
            {"$set": {"title": body.title, "updated_at": datetime.now(timezone.utc)}},
        )

    result = await asyncio.to_thread(_update)
    if result.matched_count == 0:
        raise HTTPException(404, "Session not found")
    return {"ok": True}


@router.post("/sessions/{session_id}/messages")
async def add_message(session_id: str, body: AddMessageBody):
    """Append a message to a session."""
    msg = ChatMessage(id=uuid.uuid4().hex, role=body.role, content=body.content)

    def _push():
        return _col().update_one(
            {"_id": session_id},
            {
                "$push": {"messages": msg.model_dump()},
                "$set": {"updated_at": datetime.now(timezone.utc)},
            },
        )

    result = await asyncio.to_thread(_push)
    if result.matched_count == 0:
        raise HTTPException(404, "Session not found")

    # Auto-update title from first user message
    if body.role == "user":
        def _maybe_set_title():
            doc = _col().find_one({"_id": session_id}, {"messages": {"$slice": 1}, "title": 1})
            if doc and doc.get("title") == "Nueva conversación" and doc.get("messages"):
                first = doc["messages"][0].get("content", "")[:50]
                _col().update_one({"_id": session_id}, {"$set": {"title": first}})

        await asyncio.to_thread(_maybe_set_title)

    return {"id": msg.id, "role": msg.role, "content": msg.content}


@router.delete("/sessions/{session_id}", status_code=204)
async def delete_session(session_id: str):
    """Delete a chat session."""

    def _delete():
        return _col().delete_one({"_id": session_id})

    result = await asyncio.to_thread(_delete)
    if result.deleted_count == 0:
        raise HTTPException(404, "Session not found")
