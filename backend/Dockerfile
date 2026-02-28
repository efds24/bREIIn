# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors

# ── Stage 1: build dependencies ──────────────────────────────────────────
FROM python:3.10-slim AS builder

WORKDIR /build
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# ── Stage 2: runtime image ───────────────────────────────────────────────
FROM python:3.10-slim

# Security: run as non-root user
RUN groupadd -r app && useradd -r -g app -d /app -s /sbin/nologin app

# System deps for pdfplumber (pdfminer), lxml & TLS
RUN apt-get update && \
    apt-get install -y --no-install-recommends libxml2 libxslt1.1 ca-certificates && \
    update-ca-certificates && \
    rm -rf /var/lib/apt/lists/*

COPY --from=builder /install /usr/local

WORKDIR /app
COPY app/ ./app/

# Pre-download NLTK data at build time into a shared location
ENV NLTK_DATA=/app/nltk_data
RUN python -c "import nltk; nltk.download('punkt', download_dir='/app/nltk_data', quiet=True); nltk.download('punkt_tab', download_dir='/app/nltk_data', quiet=True); nltk.download('stopwords', download_dir='/app/nltk_data', quiet=True)"

# Pre-download Whisper model at build time so it's cached
ENV HF_HOME=/app/.cache/huggingface
RUN python -c "from faster_whisper import WhisperModel; WhisperModel('base', device='cpu', compute_type='int8')" 2>/dev/null || true

# Ensure the non-root user owns all app files
RUN chown -R app:app /app

# Switch to non-root user
USER app

# Uvicorn listens on $PORT (Cloud Run injects this)
ENV PORT=8080
EXPOSE 8080

# No --reload in production; single worker for Cloud Run cold starts
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --workers 1 --log-level info"]
