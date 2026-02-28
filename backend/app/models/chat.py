# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Pydantic models for chat sessions persisted in MongoDB.
"""
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    """A single message in a conversation."""
    id: str
    role: Literal["user", "assistant"]
    content: str


class ChatSession(BaseModel):
    """A full conversation stored in the 'chat_sessions' collection."""
    id: str = Field(..., alias="_id")
    title: str
    messages: list[ChatMessage] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}

    def to_mongo(self) -> dict:
        return self.model_dump(by_alias=True)
