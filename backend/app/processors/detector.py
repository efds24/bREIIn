# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Detects the type of input: audio, youtube, document, web, or plain text.
"""
import re
from enum import Enum
from urllib.parse import urlparse


class InputType(str, Enum):
    AUDIO = "audio"
    YOUTUBE = "youtube"
    DOCUMENT = "document"
    WEB = "web"
    TEXT = "text"


AUDIO_EXTENSIONS = {".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac", ".wma", ".opus"}
DOCUMENT_EXTENSIONS = {".pdf", ".docx", ".doc", ".md", ".pptx", ".xlsx", ".csv"}
TEXT_EXTENSIONS = {".txt"}

YOUTUBE_PATTERNS = [
    r"(?:https?://)?(?:www\.)?youtube\.com/watch\?.*v=[\w-]+",
    r"(?:https?://)?(?:www\.)?youtube\.com/shorts/[\w-]+",
    r"(?:https?://)?youtu\.be/[\w-]+",
    r"(?:https?://)?(?:www\.)?youtube\.com/embed/[\w-]+",
]


def detect_input_type(
    text: str | None = None,
    url: str | None = None,
    filename: str | None = None,
    content_type: str | None = None,
) -> InputType:
    """
    Returns the InputType based on available hints.
    Priority: filename/content_type > url > text content.
    """
    # --- File upload path ---
    if filename or content_type:
        return _detect_from_file(filename, content_type)

    # --- URL path ---
    if url:
        return _detect_from_url(url)

    # --- Raw text path ---
    if text:
        stripped = text.strip()
        # Could be a URL typed as plain text
        if re.match(r"https?://", stripped):
            return _detect_from_url(stripped)
        return InputType.TEXT

    raise ValueError("No input provided. Supply 'text', 'url', or a file upload.")


def _detect_from_file(filename: str | None, content_type: str | None) -> InputType:
    ext = ""
    if filename:
        ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    # Audio by MIME type
    if content_type and content_type.startswith("audio/"):
        return InputType.AUDIO
    # Audio by extension
    if ext in AUDIO_EXTENSIONS:
        return InputType.AUDIO
    # Plain text file (.txt) → treat as note, not document
    if ext in TEXT_EXTENSIONS:
        return InputType.TEXT
    # Document by MIME type
    if content_type in (
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
        "text/csv",
        "text/markdown",
    ):
        return InputType.DOCUMENT
    # Document by extension
    if ext in DOCUMENT_EXTENSIONS:
        return InputType.DOCUMENT

    raise ValueError(f"Unsupported file type: filename={filename}, content_type={content_type}")


def _detect_from_url(url: str) -> InputType:
    # YouTube check first
    for pattern in YOUTUBE_PATTERNS:
        if re.match(pattern, url, re.IGNORECASE):
            return InputType.YOUTUBE

    parsed = urlparse(url)
    path = parsed.path.lower()

    # Audio file URL
    for ext in AUDIO_EXTENSIONS:
        if path.endswith(ext):
            return InputType.AUDIO

    # Document file URL
    for ext in DOCUMENT_EXTENSIONS:
        if path.endswith(ext):
            return InputType.DOCUMENT

    # Everything else is a web page
    return InputType.WEB
