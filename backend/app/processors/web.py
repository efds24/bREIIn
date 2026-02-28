# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Web processor: scrapes a URL and generates an extractive summary using sumy.
No API key required — runs fully offline.
"""
import asyncio
import re

import httpx
from bs4 import BeautifulSoup
from sumy.nlp.tokenizers import Tokenizer
from sumy.parsers.plaintext import PlaintextParser
from sumy.summarizers.lex_rank import LexRankSummarizer
from sumy.utils import get_stop_words

_SUMMARIZER = LexRankSummarizer()


def _clean_html(html: str, url: str) -> tuple[str, dict]:
    """Returns (clean_text, page_metadata)."""
    soup = BeautifulSoup(html, "html.parser")

    # Remove noise tags
    for tag in soup(["script", "style", "noscript", "nav", "footer",
                     "aside", "form", "header", "iframe", "svg"]):
        tag.decompose()

    title = (soup.title.string.strip() if soup.title and soup.title.string else "")
    meta_desc = ""
    meta_tag = soup.find("meta", attrs={"name": "description"})
    if meta_tag:
        meta_desc = meta_tag.get("content", "")

    # Extract visible text
    text = soup.get_text(separator="\n")
    # Collapse whitespace
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = text.strip()

    # Truncate to avoid slow LexRank on huge texts
    if len(text) > 8000:
        text = text[:8000] + "…"

    return text, {"title": title, "meta_description": meta_desc, "url": url}


def _detect_language(html: str) -> str:
    """Best-effort language detection from the HTML lang attribute."""
    match = re.search(r'<html[^>]+lang=["\']?([a-zA-Z-]+)', html, re.IGNORECASE)
    if match:
        lang = match.group(1).split("-")[0].lower()
        # sumy supports: english, spanish, french, german, portuguese, italian, czech, slovak
        supported = {"en": "english", "es": "spanish", "fr": "french",
                     "de": "german", "pt": "portuguese", "it": "italian",
                     "cs": "czech", "sk": "slovak"}
        return supported.get(lang, "english")
    return "english"


def _summarize(text: str, html: str, sentence_count: int = 7) -> str:
    """Extractive summarization with LexRank — no API, no model download.
    NOTE: must be run in a thread pool (blocking CPU work)."""
    language = _detect_language(html)
    parser = PlaintextParser.from_string(text, Tokenizer(language))
    sentences = _SUMMARIZER(parser.document, sentence_count)
    return " ".join(str(s) for s in sentences)


async def process_web(url: str) -> dict:
    """
    Fetches a URL, extracts readable text, and returns an extractive summary.
    """
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (compatible; bREIIn-bot/1.0; +https://github.com/bREIIn)"
        ),
        "Accept-Language": "en,es;q=0.9",
    }

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(connect=10.0, read=15.0, write=5.0, pool=5.0),
        follow_redirects=True,
    ) as client:
        response = await client.get(url, headers=headers)
        response.raise_for_status()
        final_url = str(response.url)
        html = response.text

    text, metadata = _clean_html(html, final_url)

    # Run blocking CPU-bound summarization in a thread pool
    loop = asyncio.get_event_loop()
    summary = await loop.run_in_executor(None, _summarize, text, html)

    return {
        **metadata,
        "summary": summary,
        "raw_text_length": len(text),
    }
