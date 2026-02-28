# bREIIn — Virtual Brain

> Ingesta, clasifica y organiza conocimiento desde cualquier fuente: audio, YouTube, documentos, webs o texto libre.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.134-green.svg)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)

---

## Qué hace

Un **cerebro virtual** que acepta contenido desde múltiples fuentes, lo procesa localmente (sin API keys de terceros), lo categoriza automáticamente y lo persiste en MongoDB + Google Cloud Storage.

| Entrada | Procesamiento |
|---|---|
| Audio (`.mp3`, `.wav`, `.m4a`…) | Transcrito con **faster-whisper** (local) |
| URL de YouTube | Metadatos vía **oEmbed API** |
| Documento (`.pdf`, `.docx`, `.txt`…) | Texto extraído + archivo subido a **GCS** |
| URL de web | Scraping + resumen con **sumy LexRank** (local) |
| Texto libre | Almacenado tal cual |

Todo se categoriza automáticamente y se guarda en MongoDB con un `entry_id` único.

---

## Arquitectura

```
┌──────────────────────┐       ┌──────────────────────────┐
│   Frontend (React)   │──────▶│   Backend (FastAPI)      │
│   Vite + Tailwind    │  API  │                          │
│   puerto 5173 (dev)  │       │   puerto 8000 (dev)      │
└──────────────────────┘       │                          │
                               │  ┌────────────────────┐  │
                               │  │ Processors         │  │
                               │  │  audio (whisper)   │  │
                               │  │  youtube (oEmbed)  │  │
                               │  │  document (pdf…)   │  │
                               │  │  web (sumy)        │  │
                               │  │  categorizer       │  │
                               │  └────────────────────┘  │
                               └──────┬──────────┬────────┘
                                      │          │
                               ┌──────▼──┐  ┌───▼──────────┐
                               │ MongoDB │  │ Google Cloud  │
                               │ Atlas   │  │ Storage      │
                               └─────────┘  └──────────────┘
```

---

## Requisitos previos

- **Python 3.10+**
- **Node.js 18+** y npm
- **MongoDB** (local o Atlas)
- **Google Cloud Storage** (opcional — sin él, solo se guarda texto en MongoDB)

---

## Quick start (desarrollo local)

### 1. Clonar

```bash
git clone https://github.com/your-org/bREIIn.git
cd bREIIn
```

### 2. Backend

```bash
# Crear entorno virtual e instalar dependencias
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

# Configurar variables de entorno
cp backend/.env.example backend/.env
# Editar backend/.env → como mínimo MONGO_URI
# (GCS_BUCKET es opcional para dev)

# Arrancar
cd backend
uvicorn app.main:app --reload
```

API disponible en `http://localhost:8000`
Documentación interactiva en `http://localhost:8000/docs`

### 3. Frontend

```bash
# En otra terminal, desde la raíz del proyecto
cd frontend
npm install
npm run dev
```

App disponible en `http://localhost:5173`

---

## Despliegue en producción

### Opción A: Docker Compose

```bash
# 1. Preparar credenciales GCP
mkdir -p backend/credentials
cp /ruta/a/service-account.json backend/credentials/service-account.json

# 2. Crear archivo de entorno de producción
cp backend/.env.production.example backend/.env.production
# Editar backend/.env.production con valores reales:
#   API_KEY       → python -c "import secrets; print(secrets.token_urlsafe(32))"
#   MONGO_URI     → tu connection string de Atlas
#   ALLOWED_ORIGINS → https://tu-dominio.com

# 3. Levantar
docker compose up --build -d
```

Frontend + API en `http://localhost:8080` (nginx proxy inverso, misma IP).

### Opción B: Google Cloud Run

```bash
# Editar deploy.sh con tu PROJECT_ID, URIs reales, y API_KEY
chmod +x deploy.sh
./deploy.sh
```

> En Cloud Run no necesitas montar el JSON de credenciales. Asigna la service account
> directamente al servicio con `--service-account` y usa ADC.

---

## API

### `POST /ingest`

Envía **uno** de estos campos:

| Campo | Tipo | Descripción |
|---|---|---|
| `file` | `multipart/form-data` | Archivo de audio o documento |
| `url` | `string` (form) | URL de YouTube, web o enlace directo |
| `text` | `string` (form) | Texto libre |

```bash
# Audio
curl -X POST http://localhost:8000/ingest -F "file=@grabacion.mp3"

# YouTube
curl -X POST http://localhost:8000/ingest -F "url=https://www.youtube.com/watch?v=dQw4w9WgXcQ"

# Web
curl -X POST http://localhost:8000/ingest -F "url=https://es.wikipedia.org/wiki/Inteligencia_artificial"

# Documento PDF
curl -X POST http://localhost:8000/ingest -F "file=@paper.pdf"

# Texto
curl -X POST http://localhost:8000/ingest -F "text=La IA está transformando el mundo."
```

Respuesta:

```json
{
  "type": "audio",
  "content": "transcripción / resumen / texto extraído",
  "metadata": { "...": "campos según tipo" },
  "main_category": "Tecnología",
  "subcategories": ["Inteligencia Artificial"],
  "entry_id": "a3f1c8..."
}
```

### `GET /entries?skip=0&limit=50`

Lista las entradas almacenadas en MongoDB (paginado, máx. 200).

### `DELETE /entries/{entry_id}`

Elimina una entrada de MongoDB y su archivo de GCS (si existe).

### `GET /health`

```json
{ "status": "ok", "service": "bREIIn ingestion" }
```

> Los endpoints `POST` y `DELETE` requieren header `X-API-Key` si `API_KEY` está configurado.

---

## Estructura del proyecto

```
bREIIn/
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   ├── .env.production.example
│   ├── .gcloudignore
│   └── app/
│       ├── main.py                 ← FastAPI + CORS + rate limiting + security headers
│       ├── api/
│       │   └── api_router.py       ← POST /ingest, GET /entries, DELETE, GET /health
│       ├── core/
│       │   ├── auth.py             ← API key authentication
│       │   ├── db.py               ← PyMongo connection + indexes
│       │   └── storage.py          ← Google Cloud Storage upload/delete
│       ├── models/
│       │   └── entry.py            ← Pydantic model
│       └── processors/
│           ├── detector.py         ← Auto-detección de tipo de entrada
│           ├── audio.py            ← Transcripción con faster-whisper (local)
│           ├── youtube.py          ← Metadatos vía oEmbed API
│           ├── document.py         ← Extracción PDF / DOCX / TXT
│           ├── web.py              ← Scraping + resumen LexRank
│           └── categorizer.py      ← Clasificación automática por categorías
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── src/app/
│       ├── api/ingest.ts           ← Cliente API (ingest, entries, delete)
│       └── components/
│           ├── Archivos.tsx        ← Vista inbox con add/delete
│           ├── Dashboard.tsx       ← Vista post-its agrupados por categoría
│           └── Chatbot.tsx         ← Vista chat con filtro por topic
├── docker-compose.yml
├── deploy.sh                       ← Despliegue a Cloud Run
└── LICENSE
```

---

## Variables de entorno

### Seguridad

| Variable | Requerida | Default | Descripción |
|---|---|---|---|
| `API_KEY` | ❌ | — | Protege POST/DELETE. Sin ella, acceso libre (dev local) |
| `ALLOWED_ORIGINS` | ❌ | `localhost:*` | Orígenes CORS (separados por coma) |
| `ENV` | ❌ | `development` | Si `production`, desactiva `/docs` |

### Whisper (transcripción de audio)

| Variable | Requerida | Default | Descripción |
|---|---|---|---|
| `WHISPER_MODEL` | ❌ | `base` | `tiny`, `base`, `small`, `medium`, `large-v3` |
| `WHISPER_DEVICE` | ❌ | `cpu` | `cpu` o `cuda` |
| `WHISPER_COMPUTE_TYPE` | ❌ | `int8` | `int8`, `float16`, `float32` |

### MongoDB

| Variable | Requerida | Default | Descripción |
|---|---|---|---|
| `MONGO_URI` | ✅ | — | Connection string (local o Atlas) |
| `MONGO_DB` | ❌ | `breiin` | Nombre de la base de datos |

### Google Cloud Storage

| Variable | Requerida | Default | Descripción |
|---|---|---|---|
| `GCS_BUCKET` | ❌ | — | Nombre del bucket. Sin él, no se suben archivos |
| `GOOGLE_APPLICATION_CREDENTIALS` | ❌ | — | Ruta al JSON de service account |
| `GCS_CREDENTIALS_JSON` | ❌ | — | JSON inline (útil en contenedores) |
| `GCS_PUBLIC` | ❌ | `false` | `true` = URL pública, `false` = URL firmada |
| `GCS_PRESIGN_TTL` | ❌ | `86400` | TTL de URL firmada en segundos (24h) |

### Frontend

| Variable | Requerida | Default | Descripción |
|---|---|---|---|
| `VITE_API_URL` | ❌ | `http://localhost:8000` | URL base del backend |
| `VITE_API_KEY` | ❌ | — | API key para enviar en header `X-API-Key` |

---

## Seguridad

- **Autenticación** por API key (`X-API-Key` header) en endpoints de escritura
- **Rate limiting** — 60 req/min global, 10 req/min en `/ingest`
- **SSRF protection** — URLs validadas contra IPs privadas y metadatos cloud
- **Security headers** — `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
- **Upload limits** — 50 MB máximo por archivo, 500K caracteres de texto
- **CORS restringido** — solo orígenes configurados
- **Docs deshabilitados** en producción (`ENV=production`)
- **Container non-root** — el backend corre como usuario `app`
- **Dependencias pinneadas** — versiones exactas en `requirements.txt`

> **No se requieren API keys de terceros** — todo el procesamiento de audio y texto se ejecuta localmente.

---

## Contributing

1. Fork del repo
2. Crea una rama: `git checkout -b feat/mi-feature`
3. Commit: `git commit -m 'feat: add my feature'`
4. Push y abre un PR

---

## License

[MIT](LICENSE) © 2026 bREIIn Contributors
