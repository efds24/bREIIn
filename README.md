<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-9b87f5?style=for-the-badge" alt="License MIT" />
  <img src="https://img.shields.io/badge/python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.10+" />
  <img src="https://img.shields.io/badge/react-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/FastAPI-0.134-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Docker-ready-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Cloud%20Run-deployed-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white" alt="Cloud Run" />
</p>

# 🧠 bREIIn — Your Digital Second Brain

**bREIIn** is an open-source personal knowledge management platform that ingests, classifies, connects, and lets you query all kinds of content (documents, audio, web links, YouTube videos, text notes) using artificial intelligence. Think of it as a **second brain** that not only stores your information but understands and relates it.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 📄 **Multi-format ingestion** | PDFs, DOCX, TXT, Markdown, CSV, PPTX, audio (MP3/WAV/M4A…), YouTube, web pages, free text |
| 🎙️ **Local transcription** | Transcribes audio with [faster-whisper](https://github.com/SYSTRAN/faster-whisper) — no external API, 100% private |
| 🌐 **Automatic web summarization** | Extracts and summarizes web pages with scraping + [sumy](https://github.com/miso-belica/sumy) (LexRank) |
| 🧠 **Knowledge graph** | Automatically generates a graph in **Neo4j** with semantic, thematic, and temporal relationships |
| 🔍 **Semantic search** | Embeddings with **Google GenAI** + vector search in **Qdrant** |
| 💬 **RAG Chatbot** | Question and answer over your documents using **retrieval-augmented generation** with LLM (Ollama) |
| 📊 **Interactive dashboard** | Topic-based card view + interactive 3D graph with semantic zoom (level of detail) |
| 🔌 **Chrome Extension** | Save links directly from the browser with a single click |
| 🔒 **Security** | API key auth, SSRF protection, restrictive CORS, security headers, non-root container |
| 🚀 **Production-ready** | Multi-stage Docker, CI/CD with Cloud Build, deployment on Google Cloud Run |

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        Frontend (React)                          │
│  ┌──────────┐  ┌───────────┐  ┌──────────┐  ┌───────────────┐  │
│  │ Chatbot  │  │ Dashboard │  │  Files   │  │  GraphView 3D │  │
│  └────┬─────┘  └─────┬─────┘  └────┬─────┘  └───────┬───────┘  │
│       └───────────────┴─────────────┴────────────────┘           │
└────────────────────────────────┬─────────────────────────────────┘
                                 │  REST API
┌────────────────────────────────┴─────────────────────────────────┐
│                       Backend (FastAPI)                           │
│  ┌────────────┐  ┌──────────────┐  ┌───────────────────────┐    │
│  │ Processors │  │   Services   │  │      API Routes       │    │
│  │ ─ audio    │  │ ─ embeddings │  │ ─ /ingest             │    │
│  │ ─ document │  │ ─ graph      │  │ ─ /entries            │    │
│  │ ─ web      │  │ ─ llm        │  │ ─ /chat/sessions/ask  │    │
│  │ ─ youtube  │  │              │  │ ─ /graph/visualize    │    │
│  └────────────┘  └──────────────┘  └───────────────────────┘    │
└──────┬──────────────┬──────────────┬──────────────┬──────────────┘
       │              │              │              │
  ┌────┴────┐   ┌─────┴─────┐  ┌────┴────┐   ┌────┴────┐
  │ MongoDB │   │  Qdrant   │  │  Neo4j  │   │  GCS    │
  │ Atlas   │   │  Cloud    │  │  Aura   │   │ Bucket  │
  └─────────┘   └───────────┘  └─────────┘   └─────────┘
```

### Chrome Extension

```
┌─────────────────────┐    POST /ingest     ┌──────────┐
│  bREIIn Saver       │ ──────────────────→ │ Backend  │
│  (Manifest V3)      │                     │          │
│  Captures active URL │                     └──────────┘
└─────────────────────┘
```

---

## 🛠️ Tech Stack

### Backend

| Technology | Version | Purpose | License |
|---|---|---|---|
| [Python](https://python.org) | 3.10+ | Runtime | PSF |
| [FastAPI](https://fastapi.tiangolo.com) | 0.134.0 | Web framework / REST API | MIT |
| [Uvicorn](https://www.uvicorn.org) | 0.41.0 | ASGI server | BSD-3 |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) | 1.2.1 | Local audio transcription | MIT |
| [PyMongo](https://pymongo.readthedocs.io) | 4.16.0 | MongoDB driver | Apache-2.0 |
| [neo4j](https://neo4j.com/docs/python-manual/current/) | 5.28.1 | Neo4j driver | Apache-2.0 |
| [qdrant-client](https://qdrant.tech) | 1.11.1 | Qdrant client (vector DB) | Apache-2.0 |
| [google-genai](https://ai.google.dev) | 1.12.1 | Google AI embeddings | Apache-2.0 |
| [google-cloud-storage](https://cloud.google.com/storage) | 3.9.0 | File storage on GCS | Apache-2.0 |
| [Ollama](https://ollama.com) | 0.4.8 | LLM client (text generation) | MIT |
| [LangChain](https://langchain.com) | 0.3.20 | Prompt templates + text splitters | MIT |
| [pdfplumber](https://github.com/jsvine/pdfplumber) | 0.11.9 | PDF text extraction | MIT |
| [python-docx](https://python-docx.readthedocs.io) | 1.2.0 | DOCX text extraction | MIT |
| [Beautiful Soup](https://www.crummy.com/software/BeautifulSoup/) | 4.14.3 | HTML scraping | MIT |
| [sumy](https://github.com/miso-belica/sumy) | 0.12.0 | Extractive summarization (LexRank) | Apache-2.0 |
| [NLTK](https://www.nltk.org) | 3.9.3 | Tokenization for NLP | Apache-2.0 |
| [httpx](https://www.python-httpx.org) | 0.28.1 | Async HTTP client | BSD-3 |
| [python-dotenv](https://github.com/theskumar/python-dotenv) | 1.2.1 | Environment variable loading | BSD-3 |

### Frontend

| Technology | Version | Purpose | License |
|---|---|---|---|
| [React](https://react.dev) | 18.3.1 | UI library | MIT |
| [Vite](https://vite.dev) | 6.3.5 | Bundler / dev server | MIT |
| [Tailwind CSS](https://tailwindcss.com) | 4.1.12 | Utility-first CSS framework | MIT |
| [Radix UI](https://www.radix-ui.com) | various | Accessible components (shadcn/ui) | MIT |
| [MUI Material](https://mui.com) | 7.3.5 | Additional UI components | MIT |
| [react-force-graph-3d](https://github.com/vasturiano/react-force-graph) | 1.29+ | 3D graph visualization | MIT |
| [Three.js](https://threejs.org) | 0.183+ | 3D WebGL rendering | MIT |
| [react-markdown](https://github.com/remarkjs/react-markdown) | 10.1+ | Markdown rendering | MIT |
| [Recharts](https://recharts.org) | 2.15.2 | Data charts | MIT |
| [Lucide React](https://lucide.dev) | 0.487.0 | SVG icons | ISC |
| [React Router](https://reactrouter.com) | 7.13.0 | SPA navigation | MIT |
| [react-dnd](https://react-dnd.github.io/react-dnd) | 16.0.1 | Drag & drop | MIT |
| [Framer Motion](https://github.com/motiondivision/motion#readme) | 12.23.24 | Animations | MIT |
| Sonner | 2.0.3 | Toast notifications | MIT |
| [React Hook Form](https://react-hook-form.com) | 7.55.0 | Form management | MIT |


### AI Models

| Model | Provider | License | Purpose |
|---|---|---|---|
| [Whisper](https://github.com/openai/whisper) (base, small, medium, large-v3) | OpenAI | MIT | Audio transcription (via faster-whisper, runs locally) |
| [GPT-OSS 120B](https://ollama.com/) | Ollama | [Ollama Terms of Service](https://ollama.com/terms) | Entity extraction, chat and topic analysis (via Ollama cloud) |
| [Gemini Embedding](https://ai.google.dev/gemini-api/docs/embeddings) | Google | [Google API Terms of Service](https://ai.google.dev/gemini-api/terms) | Text embeddings for vector search (cloud API) |
| [Gemini](https://ai.google.dev/) | Google | [Google API Terms of Service](https://ai.google.dev/gemini-api/terms) | Text-to-speech generation (cloud API) |

> Whisper runs **fully locally** — no data leaves your machine. GPT-OSS 120B is accessed through Ollama's cloud. Gemini is accessed through Google's cloud API. Both cloud services are subject to their respective Terms of Service.

### Cloud Services

| Service | Usage |
|---|---|
| [MongoDB Atlas](https://www.mongodb.com/atlas) | Primary database (entries + chat sessions) |
| [Neo4j Aura](https://neo4j.com/cloud/aura/) | Graph database (knowledge) |
| [Qdrant Cloud](https://qdrant.tech) | Vector database (semantic search) |
| [Google Cloud Storage](https://cloud.google.com/storage) | File storage (documents and audio) |
| [Google Cloud Run](https://cloud.google.com/run) | Backend and frontend hosting (serverless containers) |
| [Google Cloud Build](https://cloud.google.com/build) | CI/CD pipeline |
| [Google GenAI](https://ai.google.dev) | Text embeddings (`text-embedding-004`) |

### Development Tools / Infrastructure

| Tool | Purpose |
|---|---|
| [Docker](https://www.docker.com) | Multi-stage containerization |
| [Docker Compose](https://docs.docker.com/compose/) | Local orchestration |
| [Nginx](https://nginx.org) | Static server for frontend |
| [Google Secret Manager](https://cloud.google.com/secret-manager) | Secret management in production |

---

## 🚀 Quick Start

### Prerequisites

- **Python 3.10+**
- **Node.js 20+**
- **Docker** and **Docker Compose** (recommended)
- Accounts on: [MongoDB Atlas](https://www.mongodb.com/atlas), [Neo4j Aura](https://neo4j.com/cloud/aura/) (free tier), [Qdrant Cloud](https://qdrant.tech) (free tier)
- **Google API Key** for embeddings ([Google AI Studio](https://aistudio.google.com))

### Option 1: Docker Compose (recommended)

```bash
# 1. Clone the repository
git clone https://github.com/your-username/bREIIn.git
cd bREIIn

# 2. Configure backend environment variables
cp backend/.env.example backend/.env
# Edit backend/.env with your credentials (see variables table below)

# 3. Start everything
docker compose up --build

# Backend:  http://localhost:8080
# Frontend: http://localhost:3000
```

### Option 2: Local development

```bash
# ── Backend ──────────────────────────────────────────────
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your credentials

# Run
uvicorn app.main:app --reload --port 8000

# ── Frontend (in another terminal) ───────────────────────
cd frontend
npm install
npm run dev

# Open http://localhost:5173
```

### Option 3: Deploy to Google Cloud Run

```bash
# Requires authenticated gcloud CLI and configured project
chmod +x deploy.sh

./deploy.sh all      # Deploy backend + frontend
./deploy.sh back     # Backend only
./deploy.sh front    # Frontend only
```

---

## ⚙️ Environment Variables

### Backend

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGO_URI` | ✅ | — | MongoDB Atlas connection URI |
| `MONGO_DB` | — | `breiin` | Database name |
| `API_KEY` | — | — | Key to protect POST/DELETE endpoints |
| `ALLOWED_ORIGINS` | — | `localhost:5173,...` | CORS origins (comma-separated) |
| `ENV` | — | `development` | `production` disables `/docs` |
| `GCS_BUCKET` | — | — | GCS bucket name (without it, files are not uploaded) |
| `GCS_PROJECT` | — | — | GCP project ID |
| `GOOGLE_APPLICATION_CREDENTIALS` | — | — | Path to service account JSON |
| `GOOGLE_API_KEY` | — | — | API key for Google GenAI embeddings |
| `EMBEDDING_MODEL` | — | `text-embedding-004` | Embeddings model |
| `QDRANT_HOST` | — | — | Qdrant server URL |
| `QDRANT_API_KEY` | — | — | Qdrant authentication key |
| `QDRANT_COLLECTION` | — | — | Qdrant collection name |
| `NEO4J_URI` | — | — | Neo4j connection URI |
| `NEO4J_USERNAME` | — | — | Neo4j username |
| `NEO4J_PASSWORD` | — | — | Neo4j password |
| `OLLAMA_API_KEY` | — | — | Ollama authentication token |
| `LLM_MODEL` | — | `gpt-oss:120b` | LLM model to use |
| `WHISPER_MODEL` | — | `base` | Whisper model: `tiny`, `base`, `small`, `medium`, `large-v3` |
| `WHISPER_DEVICE` | — | `cpu` | Device: `cpu` or `cuda` |
| `WHISPER_COMPUTE_TYPE` | — | `int8` | Precision: `int8`, `float16`, `float32` |

> 💡 **Graceful degradation:** the backend works without configuring AI services (Ollama, Qdrant, Neo4j, Google GenAI). Each service is initialized within a try/except block and is skipped if unavailable.

### Frontend (Vite build variables)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000` | Backend API base URL |
| `VITE_API_KEY` | `""` | API key sent as `X-API-Key` header |

---

## 📡 REST API

### Ingestion and Documents

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/ingest` | 🔑 | Ingest content (file, URL, or text). Auto-detects type. |
| `GET` | `/entries` | — | List ingested entries (pagination: `?skip=0&limit=50`) |
| `DELETE` | `/entries/{id}` | 🔑 | Delete entry from MongoDB + GCS + Qdrant + Neo4j |
| `GET` | `/health` | — | Health check |
| `GET` | `/search?q=...` | — | Semantic search across all documents |

### Knowledge Graph

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/graph/visualize` | — | Nodes and relationships for visualization (`?limit=50`) |
| `GET` | `/graph/stats` | — | Graph statistics |

### Chat (RAG)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/chat/sessions` | — | List chat sessions |
| `POST` | `/chat/sessions` | 🔑 | Create new session |
| `GET` | `/chat/sessions/{id}` | — | Get full session with messages |
| `POST` | `/chat/sessions/{id}/ask` | 🔑 | RAG query: embedding → Qdrant → Neo4j → LLM → response |
| `POST` | `/chat/sessions/{id}/messages` | 🔑 | Add message to session |
| `PATCH` | `/chat/sessions/{id}/title` | 🔑 | Update session title |
| `DELETE` | `/chat/sessions/{id}` | 🔑 | Delete session |

> 🔑 = Requires `X-API-Key` header

---

## 📂 Project Structure

```
bREIIn/
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── main.py                    # FastAPI entrypoint
│       ├── api/
│       │   ├── api_router.py          # Routes /ingest, /entries, /graph, /search
│       │   └── chat_router.py         # Routes /chat/sessions (RAG)
│       ├── core/
│       │   ├── auth.py                # API key authentication
│       │   ├── config.py              # Configuration loading
│       │   ├── db.py                  # MongoDB connection (PyMongo)
│       │   └── storage.py             # Upload/download Google Cloud Storage
│       ├── models/
│       │   ├── entry.py               # IngestionEntry model
│       │   └── chat.py                # ChatSession, ChatMessage models
│       ├── processors/
│       │   ├── detector.py            # Input type auto-detection
│       │   ├── audio.py               # Transcription with faster-whisper
│       │   ├── youtube.py             # YouTube metadata
│       │   ├── document.py            # PDF/DOCX/TXT extraction
│       │   └── web.py                 # Scraping + LexRank summarization
│       └── services/
│           ├── embeddings_service.py   # Google GenAI + Qdrant
│           ├── graph_service.py        # Neo4j knowledge graph
│           └── llm_service.py          # Ollama LLM client
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       └── app/
│           ├── App.tsx
│           ├── routes.ts               # / → Chatbot, /dashboard, /files
│           ├── api/
│           │   ├── ingest.ts           # Ingestion API client
│           │   ├── chat.ts             # Chat API client
│           │   └── graph.ts            # Graph API client
│           └── components/
│               ├── Chatbot.tsx         # RAG chat with history
│               ├── Dashboard.tsx       # Card view + graph toggle
│               ├── Archivos.tsx        # File management
│               ├── GraphView.tsx       # Interactive 3D graph
│               ├── Layout.tsx          # General layout
│               └── ui/                 # Radix/shadcn components
├── extension/
│   ├── manifest.json                   # Manifest V3
│   ├── popup.html / popup.js           # Capture URL → POST /ingest
│   ├── options.html / options.js       # apiUrl + apiKey configuration
├── deploy.sh                           # Cloud Run deployment script
├── cloudbuild.yaml                     # CI/CD Cloud Build pipeline
├── docker-compose.yml                  # Local orchestration
├── contributing.md                     # Contributing guide
└── LICENSE                             # MIT
```

---

## 🔒 Security

- **Authentication**: Mutating endpoints require `X-API-Key` header
- **SSRF Protection**: URLs to private/reserved IPs are blocked before HTTP fetches
- **CORS**: Restricted and configurable origins; Chrome extension support
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`
- **Docker non-root**: The backend runs with an unprivileged `app` user
- **Upload limits**: 50 MB max for files, 100K characters for text
- **Secrets**: Managed via Google Secret Manager in production
- **Docs disabled in production**: Swagger UI is not exposed when `ENV=production`

---

## 🔄 CI/CD

The project uses **Google Cloud Build** for automatic CI/CD:

1. **Trigger**: Push to the `main` branch
2. **Pipeline** (defined in `cloudbuild.yaml`):
   - Build and push backend Docker image
   - Build and push frontend Docker image (in parallel)
   - Deploy to Cloud Run (backend and frontend)
   - Post-deploy health check verification
3. **Secrets**: Injected from Google Secret Manager
4. **Machine**: `E2_HIGHCPU_8`, 30-minute timeout

```bash
# Alternative manual deploy:
./deploy.sh all
```

---

## 🧩 Chrome Extension

**bREIIn Saver** lets you save any link to your digital brain with a single click.

### Installation

1. Navigate to `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** → select the `extension/` folder
4. Configure the backend URL and API key in the extension options

### Usage

1. Navigate to any web page
2. Click the bREIIn icon
3. The URL is automatically sent to the backend for ingestion

---

## 🤝 Contributing

Contributions are welcome! Check [contributing.md](contributing.md) for guidelines on:

- Bug reports
- Pull requests
- Local environment setup
- Code of conduct

### Local development

```bash
# Backend with hot-reload
cd backend && uvicorn app.main:app --reload --port 8000

# Frontend with hot-reload
cd frontend && npm run dev
```

---

## 📜 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

```
MIT License
Copyright (c) 2026 bREIIn Contributors
```

All dependencies used are open source under compatible licenses (MIT, Apache-2.0, BSD-3, ISC, PSF).

---

## 🙏 Acknowledgments

- [FastAPI](https://fastapi.tiangolo.com) for the modern web framework
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper) for efficient local transcription
- [Neo4j](https://neo4j.com) for the graph database
- [Qdrant](https://qdrant.tech) for vector search
- [shadcn/ui](https://ui.shadcn.com) and [Radix UI](https://radix-ui.com) for accessible components
- [react-force-graph](https://github.com/vasturiano/react-force-graph) for 3D graph visualization
- [sumy](https://github.com/miso-belica/sumy) for offline extractive summarization

---

<p align="center">
  Made with 💜 by the <strong>bREIIn</strong> team
</p>
