# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
MongoDB connection using PyMongo (synchronous driver).
Call connect_db() on startup and close_db() on shutdown.
DB operations must be run via asyncio.to_thread() to avoid blocking the event loop.
"""
import logging
import os

import certifi
from pymongo import ASCENDING, MongoClient
from pymongo.collection import Collection

logger = logging.getLogger(__name__)

_client: MongoClient | None = None


def get_client() -> MongoClient:
    if _client is None:
        raise RuntimeError("Database not connected. Call connect_db() first.")
    return _client


def get_collection(name: str) -> Collection:
    db_name = os.getenv("MONGO_DB", "breiin")
    return get_client()[db_name][name]


def connect_db() -> None:
    global _client
    uri = os.environ["MONGO_URI"]
    _client = MongoClient(uri, tlsCAFile=certifi.where(), serverSelectionTimeoutMS=10000)
    # Ping to fail fast on bad config
    try:
        _client.admin.command("ping")
    except Exception as exc:
        logger.error("MongoDB ping failed: %s", exc)
        raise
    # Ensure indexes
    col = get_collection("entries")
    col.create_index([("type", ASCENDING)])
    col.create_index([("created_at", ASCENDING)])
    col.create_index([("user_id", ASCENDING)])

    users_col = get_collection("users")
    users_col.create_index([("email", ASCENDING)], unique=True)

    chat_col = get_collection("chat_sessions")
    chat_col.create_index([("user_id", ASCENDING)])


def close_db() -> None:
    global _client
    if _client:
        _client.close()
        _client = None
