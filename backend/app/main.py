# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
import os
from contextlib import asynccontextmanager

import nltk
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response
import logging
import uvicorn

load_dotenv()

from app.api.api_router import router
from app.api.auth_router import router as auth_router
from app.api.chat_router import router as chat_router
from app.core.db import close_db, connect_db
from app.core.config import EMBEDDING_MODEL, LLM_MODEL

logger = logging.getLogger(__name__)


# ── Security headers middleware ───────────────────────────────────────────
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Download NLTK data (used by sumy) if not already cached
    for pkg in ("punkt", "punkt_tab", "stopwords"):
        try:
            nltk.data.find(f"tokenizers/{pkg}" if pkg.startswith("punkt") else f"corpora/{pkg}")
        except LookupError:
            nltk.download(pkg, quiet=True)
    # Connect to MongoDB (sync PyMongo)
    connect_db()
    # Pre-load Whisper so the first audio request isn't slow
    from app.processors.audio import _get_model
    _get_model()
    yield
    # Shutdown
    close_db()


_is_prod = os.getenv("ENV", "development").lower() == "production"

app = FastAPI(
    title="bREIIn Ingestion API",
    description="Virtual brain input layer — audio, YouTube, documents, web, text.",
    version="0.1.0",
    lifespan=lifespan,
    # Disable docs in production
    docs_url=None if _is_prod else "/docs",
    redoc_url=None if _is_prod else "/redoc",
    openapi_url=None if _is_prod else "/openapi.json",
)

# Security headers
app.add_middleware(SecurityHeadersMiddleware)

# CORS origins: configurable via ALLOWED_ORIGINS env var (comma-separated)
_DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:4173",
    "http://127.0.0.1:5173",
]
_origins = os.getenv("ALLOWED_ORIGINS")
_allowed_origins = [o.strip() for o in _origins.split(",") if o.strip()] if _origins else _DEFAULT_ORIGINS

# Allow Chrome extensions (origin = chrome-extension://*)
_allow_origin_regex = r"^chrome-extension://.*$"

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_origin_regex=_allow_origin_regex,
    allow_methods=["GET", "POST", "DELETE", "PATCH"],
    allow_headers=["X-API-Key", "Content-Type", "Authorization"],
)

embedding_service = None
llm_service = None
graph_service = None

try:
    from app.services.llm_service import LLMService
    llm_service = LLMService(model=LLM_MODEL)
    logger.info("LLM service initialized (model=%s)", LLM_MODEL)
except Exception as e:
    logger.warning("LLM service unavailable: %s", e)

try:
    from app.services.embeddings_service import EmbeddingService
    embedding_service = EmbeddingService(embedding_model=EMBEDDING_MODEL)
    logger.info("Embedding service initialized (model=%s)", EMBEDDING_MODEL)
except Exception as e:
    logger.warning("Embedding service unavailable: %s", e)

if llm_service and embedding_service:
    try:
        from app.services.graph_service import GraphService
        graph_service = GraphService(llm_service=llm_service, embedding_service=embedding_service)
        logger.info("Graph service initialized")
    except Exception as e:
        logger.warning("Graph service unavailable: %s", e)

app.state.embedding_service = embedding_service
app.state.llm_service = llm_service
app.state.graph_service = graph_service


app.include_router(router)
app.include_router(auth_router)
app.include_router(chat_router)

if __name__ == "__main__":

    uvicorn.run(app, host="0.0.0.0", port=8000)
