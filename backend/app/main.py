# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
from contextlib import asynccontextmanager

import nltk
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from app.api.api_router import router
from app.core.db import close_db, connect_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Download NLTK data (used by sumy) if not already cached
    nltk.download("punkt", quiet=True)
    nltk.download("punkt_tab", quiet=True)
    nltk.download("stopwords", quiet=True)
    # Connect to MongoDB (sync PyMongo)
    connect_db()
    # Pre-load Whisper so the first audio request isn't slow
    from app.processors.audio import _get_model
    _get_model()
    yield
    # Shutdown
    close_db()


app = FastAPI(
    title="bREIIn Ingestion API",
    description="Virtual brain input layer — audio, YouTube, documents, web, text.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
