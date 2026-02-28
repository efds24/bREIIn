# bREIIn — Virtual Brain Ingestion API

> Feed your virtual brain from any source: audio, YouTube, documents, web pages, or plain text.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111+-green.svg)](https://fastapi.tiangolo.com/)

---

## What it does

A single `POST /ingest` endpoint that accepts any kind of content, auto-detects its type, processes it, persists the result to MongoDB, and (for documents) uploads the original file to Google Cloud Storage.

| Input | Detection | Processing |
|---|---|---|
| `.mp3`, `.wav`, `.m4a`, … | Audio file | Transcribed with **faster-whisper** (local, no API key) |
| YouTube URL | `youtube.com` / `youtu.be` | Metadata + subtitles hint via **yt-dlp** |
| `.pdf`, `.docx`, `.txt`, … | Document file | Text extracted with **pdfplumber** / **python-docx** + uploaded to **GCS** |
| Any other URL | Web page | Scraped + summarised with **sumy LexRank** (local, no API key) |
| Plain string | Text | Returned as-is |

Every response includes an `entry_id` that identifies the record stored in MongoDB.

---

## Quick start

### 1. Clone & install

```bash
git clone https://github.com/your-org/bREIIn.git
cd bREIIn
python -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt
```

### 2. Configure

```bash
cp backend/.env.example backend/.env
# Edit backend/.env — set at minimum MONGO_URI and GCS_BUCKET (+ GCP credentials)
```

### 3. Run

```bash
cd backend
uvicorn app.main:app --reload
```

API docs available at `http://localhost:8000/docs`.

---

## API

### `POST /ingest`

Send exactly **one** of:

| Field | Type | Description |
|---|---|---|
| `file` | `multipart/form-data` | Audio or document file |
| `url` | `string` (form field) | YouTube URL, web page, or direct link to a file |
| `text` | `string` (form field) | Raw plain text |

#### Response

```json
{
  "type": "audio | youtube | document | web | text",
  "content": "<transcript / summary / extracted text>",
  "metadata": { "...": "type-specific fields" },
  "entry_id": "a3f1c8..."
}
```

For **document** uploads, `metadata` also includes `"file_url"` — the GCS download URL (signed or public, depending on config).

#### Examples

```bash
# Audio file
curl -X POST http://localhost:8000/ingest \
  -F "file=@recording.mp3"

# YouTube video
curl -X POST http://localhost:8000/ingest \
  -F "url=https://www.youtube.com/watch?v=dQw4w9WgXcQ"

# Web page
curl -X POST http://localhost:8000/ingest \
  -F "url=https://en.wikipedia.org/wiki/Artificial_intelligence"

# PDF document (extracted text saved to MongoDB, original file uploaded to GCS)
curl -X POST http://localhost:8000/ingest \
  -F "file=@paper.pdf"

# Plain text
curl -X POST http://localhost:8000/ingest \
  -F "text=Artificial intelligence is transforming the world."
```

### `GET /health`

```json
{ "status": "ok", "service": "bREIIn ingestion" }
```

---

## Project structure

```
bREIIn/
├── backend/
│   ├── requirements.txt
│   ├── README.md
│   └── app/
│       ├── main.py                ← FastAPI app + lifespan (DB connect, NLTK, Whisper)
│       ├── api/
│       │   └── api_router.py      ← POST /ingest + GET /health
│       ├── core/
│       │   ├── db.py              ← PyMongo connection + index setup
│       │   └── storage.py         ← Google Cloud Storage upload
│       ├── models/
│       │   └── entry.py           ← Pydantic model for a persisted entry
│       └── processors/
│           ├── detector.py        ← auto-detects input type
│           ├── audio.py           ← faster-whisper transcription (local)
│           ├── youtube.py         ← yt-dlp metadata extraction
│           ├── document.py        ← PDF / DOCX / TXT text extraction
│           └── web.py             ← web scraping + sumy LexRank summarisation
├── .env.example          ← copy to .env and fill in
└── LICENSE
```

---

## Environment variables

### Whisper (audio transcription)

| Variable | Required | Default | Description |
|---|---|---|---|
| `WHISPER_MODEL` | ❌ | `base` | Model size: `tiny`, `base`, `small`, `medium`, `large-v3` |
| `WHISPER_DEVICE` | ❌ | `cpu` | `cpu` or `cuda` (NVIDIA GPU) |
| `WHISPER_COMPUTE_TYPE` | ❌ | `int8` | `int8`, `float16`, or `float32` |

### MongoDB

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGO_URI` | ✅ | — | Connection string, e.g. `mongodb://localhost:27017` or Atlas URI |
| `MONGO_DB` | ❌ | `breiin` | Database name |

### Google Cloud Storage (document uploads)

| Variable | Required | Default | Description |
|---|---|---|---|
| `GCS_BUCKET` | ✅* | — | Bucket name. Leave unset to skip file storage. |
| `GOOGLE_APPLICATION_CREDENTIALS` | ❌ | — | Path to service account JSON key file |
| `GCS_CREDENTIALS_JSON` | ❌ | — | Service account JSON pasted inline (useful in containers) |
| `GCS_PROJECT` | ❌ | — | GCP project ID (optional when using ADC) |
| `GCS_PUBLIC` | ❌ | `false` | `true` = public URL, `false` = signed URL |
| `GCS_PRESIGN_TTL` | ❌ | `86400` | Signed URL TTL in seconds (24 h) |

> \* If `GCS_BUCKET` is not set, document files are not uploaded — only the extracted text is stored in MongoDB.

> **No third-party API keys required** — all audio and text processing runs locally.

---

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

1. Fork the repo
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Commit your changes: `git commit -m 'feat: add my feature'`
4. Push and open a PR

---

## License

[MIT](LICENSE) © 2026 bREIIn Contributors
