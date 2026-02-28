# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Pydantic model for a persisted ingestion entry.
"""
from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, Field


class IngestionEntry(BaseModel):
    """Represents one ingested item stored in MongoDB."""

    id: str = Field(..., alias="_id")
    type: str                          # audio | youtube | document | web | text
    content: str                       # transcript / summary / extracted text
    metadata: dict[str, Any]           # type-specific metadata
    main_category: str = "General"     # auto-assigned topic
    subcategories: list[str] = Field(default_factory=list)
    file_url: str | None = None        # only set for document uploads
    source_url: str | None = None      # original URL if input was a URL
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}

    def to_mongo(self) -> dict:
        d = self.model_dump(by_alias=True)
        return d

    @classmethod
    def from_result(
        cls,
        entry_id: str,
        result: dict,
        file_url: str | None = None,
        source_url: str | None = None,
    ) -> "IngestionEntry":
        return cls(
            **{
                "_id": entry_id,
                "type": result["type"],
                "content": result["content"],
                "metadata": result["metadata"],
                "main_category": result.get("main_category", "General"),
                "subcategories": result.get("subcategories", []),
                "file_url": file_url,
                "source_url": source_url,
            }
        )
