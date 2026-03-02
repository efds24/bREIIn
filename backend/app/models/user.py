# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Pydantic model for user accounts stored in MongoDB.
"""
from datetime import datetime, timezone

from pydantic import BaseModel, Field


class User(BaseModel):
    """A registered user."""

    id: str = Field(..., alias="_id")
    email: str
    name: str
    hashed_password: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}

    def to_mongo(self) -> dict:
        return self.model_dump(by_alias=True)
