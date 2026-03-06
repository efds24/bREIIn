# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Chat router — CRUD for chat sessions stored in MongoDB + RAG-powered replies.
"""
import asyncio
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.core.auth import require_api_key
from app.core.db import get_collection
from app.models.chat import ChatMessage, ChatSession

logger = logging.getLogger(__name__)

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


@router.post("/sessions", status_code=201, dependencies=[Depends(require_api_key)])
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


@router.patch("/sessions/{session_id}/title", dependencies=[Depends(require_api_key)])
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


@router.post("/sessions/{session_id}/messages", dependencies=[Depends(require_api_key)])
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


@router.delete("/sessions/{session_id}", status_code=204, dependencies=[Depends(require_api_key)])
async def delete_session(session_id: str):
    """Delete a chat session."""

    def _delete():
        return _col().delete_one({"_id": session_id})

    result = await asyncio.to_thread(_delete)
    if result.deleted_count == 0:
        raise HTTPException(404, "Session not found")


# ── RAG ask endpoint ─────────────────────────────────────────────────────

class AskBody(BaseModel):
    question: str


@router.post("/sessions/{session_id}/ask", dependencies=[Depends(require_api_key)])
async def ask(session_id: str, body: AskBody, request: Request):
    """
    RAG-powered Q&A: embed the question, retrieve relevant chunks from
    Qdrant, gather graph context from Neo4j, build a prompt, and call the LLM.
    Both the user question and the assistant answer are persisted as messages.
    """
    embedding_service = getattr(request.app.state, "embedding_service", None)
    llm_service = getattr(request.app.state, "llm_service", None)
    graph_service = getattr(request.app.state, "graph_service", None)

    if not llm_service:
        raise HTTPException(503, "LLM service not available")

    # Verify session exists
    def _find():
        return _col().find_one({"_id": session_id})

    doc = await asyncio.to_thread(_find)
    if not doc:
        raise HTTPException(404, "Session not found")

    question = body.question

    # 1. Save user message
    user_msg = ChatMessage(id=uuid.uuid4().hex, role="user", content=question)

    def _push_user():
        _col().update_one(
            {"_id": session_id},
            {
                "$push": {"messages": user_msg.model_dump()},
                "$set": {"updated_at": datetime.now(timezone.utc)},
            },
        )

    await asyncio.to_thread(_push_user)

    # Auto-set title from first user message
    def _maybe_set_title():
        d = _col().find_one({"_id": session_id}, {"messages": {"$slice": 1}, "title": 1})
        if d and d.get("title") == "Nueva conversación" and d.get("messages"):
            first_text = d["messages"][0].get("content", "")[:50]
            _col().update_one({"_id": session_id}, {"$set": {"title": first_text}})

    await asyncio.to_thread(_maybe_set_title)

    # 2. Retrieve context via RAG
    context_chunks: list[str] = []
    graph_context = ""

    if embedding_service:
        try:
            similar = await asyncio.to_thread(embedding_service.search_similar, question, 8)
            context_chunks = [hit["text"] for hit in similar]
        except Exception:
            logger.exception("Qdrant retrieval failed (non-fatal)")

    if graph_service:
        try:
            # Get graph relationships for the most-relevant doc
            if embedding_service:
                similar_docs = await asyncio.to_thread(embedding_service.search_similar, question, 3)
                if similar_docs:
                    top_doc_id = similar_docs[0]["doc_id"]
                    rels_query = """
                    MATCH (d:Document {id: $doc_id})-[r]-(d2:Document)
                    RETURN type(r) as rel_type, d2.title as related_title, d2.main_topic as topic
                    LIMIT 10
                    """
                    rels = await asyncio.to_thread(
                        graph_service.query, rels_query, {"doc_id": top_doc_id}
                    )
                    if rels:
                        graph_context = "Related documents in knowledge graph:\n"
                        for rel in rels:
                            graph_context += f"  - [{rel['rel_type']}] {rel['related_title']}"
                            if rel.get("topic"):
                                graph_context += f" (topic: {rel['topic']})"
                            graph_context += "\n"
        except Exception:
            logger.exception("Graph context retrieval failed (non-fatal)")

    # 3. Build conversation history (last 10 messages)
    messages = doc.get("messages", [])[-10:]
    conversation_history = ""
    for m in messages:
        role_label = "User" if m["role"] == "user" else "Assistant"
        conversation_history += f"{role_label}: {m['content']}\n"

    # 4. Build RAG prompt
    context_text = "\n---\n".join(context_chunks) if context_chunks else "(No relevant documents found)"
    prompt = f"""You are bREIIn, an intelligent knowledge assistant. Answer the user's question
        using the provided document context and conversation history.
        If the context doesn't contain enough information, say so honestly.
        Respond in the same language the user uses.

        === DOCUMENT CONTEXT ===
        {context_text}

        {graph_context}
        === CONVERSATION HISTORY ===
        {conversation_history}

        === CURRENT QUESTION ===
        {question}

        Answer:
    """

    # 5. Call LLM
    try:
        answer = await asyncio.to_thread(llm_service.generate_response, prompt)
    except Exception:
        logger.exception("LLM generation failed")
        answer = "Lo siento, no he podido generar una respuesta en este momento. Inténtalo de nuevo."

    # 6. Save assistant message
    assistant_msg = ChatMessage(id=uuid.uuid4().hex, role="assistant", content=answer)

    def _push_assistant():
        _col().update_one(
            {"_id": session_id},
            {
                "$push": {"messages": assistant_msg.model_dump()},
                "$set": {"updated_at": datetime.now(timezone.utc)},
            },
        )

    await asyncio.to_thread(_push_assistant)

    return {
        "user_message": {"id": user_msg.id, "role": "user", "content": question},
        "assistant_message": {"id": assistant_msg.id, "role": "assistant", "content": answer},
    }
    
    
    
    
@router.get("/sessions/{session_id}/daily_digest", dependencies=[Depends(require_api_key)])
async def daily_digest(session_id: str, request: Request):
    """
    Do a daily digest
    """
    llm_service = getattr(request.app.state, "llm_service", None)

    if not llm_service:
        raise HTTPException(503, "LLM service not available")

    # Verify session exists
    def _find():
        return _col().find_one({"_id": session_id})

    doc = await asyncio.to_thread(_find)
    if not doc:
        raise HTTPException(404, "Session not found")


    # 1. Save user message
    user_msg = ChatMessage(id=uuid.uuid4().hex, role="user", content="Daily digest!")

    def _push_user():
        _col().update_one(
            {"_id": session_id},
            {
                "$push": {"messages": user_msg.model_dump()},
                "$set": {"updated_at": datetime.now(timezone.utc)},
            },
        )

    await asyncio.to_thread(_push_user)
    
    col = get_collection("entries")
    pipeline = [
        {"$addFields": {"dateOnly": {"$dateTrunc": {"date": "$created_at", "unit": "day"}}}},
        {"$sort": {"dateOnly": -1}},
        {"$group": {"_id": "$dateOnly", "docs": {"$push": "$$ROOT"}}},
        {"$limit": 1},
        {"$unwind": "$docs"},
        {"$replaceRoot": {"newRoot": "$docs"}},
    ]
    docs = await asyncio.to_thread(lambda: list(col.aggregate(pipeline)))
    for d in docs:
        if "created_at" in d:
            d["created_at"] = d["created_at"].isoformat()
        if "dateOnly" in d:
            d["dateOnly"] = d["dateOnly"].isoformat()

    # Auto-set title from first user message
    def _maybe_set_title():
        first_text = "Daily digest"
        _col().update_one({"_id": session_id}, {"$set": {"title": first_text}})

    await asyncio.to_thread(_maybe_set_title)
    
    documents = ""
    
    for doc in docs:
        documents += f"""
        {{
            "doc_type": {doc["type"]},
            "content" : {doc["content"][:500]}
            "main_category" : {doc["main_category"]}
        }}
        """
        
    print(documents)
    
    prompt = f"""You are bREIIn, an intelligent knowledge assistant. You will be given al the documents that the user has added today. You have to give him a short summary, as the one that a human personal assistant would give. The answer must be the same words as the humman assistant would tell, taking into account he/she should sound really naturally.
    
        {documents}

        Answer:
    """

    # 5. Call LLM
    try:
        answer = await asyncio.to_thread(llm_service.generate_response, prompt)
    except Exception:
        logger.exception("LLM generation failed")
        answer = "Lo siento, no he podido generar una respuesta en este momento. Inténtalo de nuevo."

    # 6. Save assistant message
    assistant_msg = ChatMessage(id=uuid.uuid4().hex, role="assistant", content=answer)

    def _push_assistant():
        _col().update_one(
            {"_id": session_id},
            {
                "$push": {"messages": assistant_msg.model_dump()},
                "$set": {"updated_at": datetime.now(timezone.utc)},
            },
        )

    await asyncio.to_thread(_push_assistant)

    return {
        "user_message": {"id": user_msg.id, "role": "user", "content": "Daily digest"},
        "assistant_message": {"id": assistant_msg.id, "role": "assistant", "content": answer},
    }




