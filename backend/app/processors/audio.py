# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Audio processor: transcribes audio locally using faster-whisper.
No API key required. Model is cached after first load.
"""
import asyncio
import os
import tempfile
from functools import lru_cache

import httpx
from faster_whisper import WhisperModel


@lru_cache(maxsize=1)
def _get_model() -> WhisperModel:
    """Load and cache the Whisper model (downloaded once on first use)."""
    model_size = os.getenv("WHISPER_MODEL", "base")
    device = os.getenv("WHISPER_DEVICE", "cpu")
    compute_type = os.getenv("WHISPER_COMPUTE_TYPE", "int8")
    return WhisperModel(model_size, device=device, compute_type=compute_type)


def _transcribe(audio_path: str) -> dict:
    """Synchronous transcription (runs in a thread pool)."""
    model = _get_model()
    segments_iter, info = model.transcribe(audio_path, beam_size=5)

    segments = []
    full_text_parts = []
    for seg in segments_iter:
        segments.append({"start": round(seg.start, 2), "end": round(seg.end, 2), "text": seg.text.strip()})
        full_text_parts.append(seg.text.strip())

    return {
        "transcript": " ".join(full_text_parts),
        "language": info.language,
        "language_probability": round(info.language_probability, 3),
        "duration_seconds": round(info.duration, 2),
        "segments": segments,
    }


async def process_audio(
    file_bytes: bytes | None = None,
    filename: str = "audio.mp3",
    url: str | None = None,
) -> dict:
    """
    Transcribes audio using local faster-whisper.
    Provide either `file_bytes` (from an upload) or a public `url`.
    """
    if url and not file_bytes:
        async with httpx.AsyncClient(timeout=60) as http:
            response = await http.get(url)
            response.raise_for_status()
            file_bytes = response.content
            filename = url.split("/")[-1] or "audio.mp3"

    if not file_bytes:
        raise ValueError("No audio data provided.")

    _ALLOWED_AUDIO_EXT = {".mp3", ".wav", ".m4a", ".ogg", ".flac", ".wma", ".aac", ".webm"}
    suffix = ("."+filename.rsplit(".",1)[-1]) if "." in filename else ".mp3"
    suffix = suffix.lower()
    if suffix not in _ALLOWED_AUDIO_EXT:
        suffix = ".mp3"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(file_bytes)
        tmp_path = tmp.name

    try:
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, _transcribe, tmp_path)
    finally:
        os.unlink(tmp_path)

    return result
