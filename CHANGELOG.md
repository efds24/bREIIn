# Changelog

All notable changes to bREIIn will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

---

## [1.0.0] - 2026-03-01

### Added

#### Content Ingestion
- Multi-source ingestion pipeline: PDF, DOCX, audio files, YouTube URLs, web pages, and free text
- Audio transcription using **faster-whisper** (local, no API key required)
- Web scraping with **BeautifulSoup** and extractive summarization via **LexRank** (sumy)
- YouTube metadata extraction through the oEmbed API

#### Databases
- **MongoDB** (Cloud) — stores ingested entries and chat session history (via PyMongo)
- **Neo4j** (Cloud) — knowledge graph with document nodes and semantic, thematic, and temporal relationships between them
- **Qdrant** (Cloud) — vector store for document chunk embeddings, used for similarity search in the RAG pipeline

#### LLM
- **Ollama** (`gpt-oss:120b` by default) — used for RAG-powered chat responses, content classification, category inference, and relationship extraction between documents

#### Embeddings
- **Google GenAI** (`multilingual-e5-large` by default) — generates vector embeddings for document chunks, enabling semantic similarity search across the knowledge base

#### Frontend & Visualization
- Interactive 2D knowledge graph visualization and dashboard
- RAG chatbot interface with session history

#### Chrome Extension
- One-click link saving from the browser to the ingestion pipeline

#### Infrastructure
- File storage on **Google Cloud Storage**
- Docker Compose and Cloud Run deployment
- FastAPI backend with security headers middleware and API-key authentication
