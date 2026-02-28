# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
YouTube processor: extracts basic video metadata using the YouTube oEmbed API.
No dependencies beyond httpx — responds in milliseconds.
"""
import re
from urllib.parse import quote

import httpx

_OEMBED_URL = "https://www.youtube.com/oembed"

# Extract video ID from various YouTube URL formats
_VIDEO_ID_RE = re.compile(
    r"(?:v=|/v/|youtu\.be/|/embed/|/shorts/)([a-zA-Z0-9_-]{11})"
)


def _extract_video_id(url: str) -> str | None:
    m = _VIDEO_ID_RE.search(url)
    return m.group(1) if m else None


async def process_youtube(url: str) -> dict:
    """
    Returns basic metadata for a YouTube video via oEmbed (instant).
    """
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(
            _OEMBED_URL,
            params={"url": url, "format": "json"},
        )
        resp.raise_for_status()
        data = resp.json()

    video_id = _extract_video_id(url)

    return {
        "video_id": video_id,
        "title": data.get("title"),
        "channel": data.get("author_name"),
        "channel_url": data.get("author_url"),
        "thumbnail": f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg" if video_id else None,
        "webpage_url": url,
    }
