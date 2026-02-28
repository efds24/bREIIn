# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Document processor: extracts plain text from PDF, DOCX, TXT, CSV, MD, etc.
"""
import io
import os


def _extract_pdf(data: bytes) -> str:
    import pdfplumber

    text_parts = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                text_parts.append(text)
    return "\n\n".join(text_parts)


def _extract_docx(data: bytes) -> str:
    from docx import Document as DocxDocument

    doc = DocxDocument(io.BytesIO(data))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    return "\n\n".join(paragraphs)


def _extract_plain(data: bytes) -> str:
    for encoding in ("utf-8", "latin-1", "cp1252"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def process_document(file_bytes: bytes, filename: str) -> dict:
    """
    Extracts text from a document file.
    Returns extracted text and basic metadata.
    """
    ext = ("." + filename.rsplit(".", 1)[-1].lower()) if "." in filename else ""

    if ext == ".pdf":
        text = _extract_pdf(file_bytes)
        doc_type = "pdf"
    elif ext in (".docx", ".doc"):
        text = _extract_docx(file_bytes)
        doc_type = "word"
    elif ext in (".txt", ".md", ".csv", ".tsv"):
        text = _extract_plain(file_bytes)
        doc_type = ext.lstrip(".")
    else:
        # Fallback: try as plain text
        text = _extract_plain(file_bytes)
        doc_type = "unknown"

    word_count = len(text.split())
    char_count = len(text)

    return {
        "text": text,
        "doc_type": doc_type,
        "filename": filename,
        "word_count": word_count,
        "char_count": char_count,
    }
