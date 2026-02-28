<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-9b87f5?style=for-the-badge" alt="License MIT" />
  <img src="https://img.shields.io/badge/python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.10+" />
  <img src="https://img.shields.io/badge/react-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/FastAPI-0.134-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Docker-ready-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Cloud%20Run-deployed-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white" alt="Cloud Run" />
</p>

# 🧠 bREIIn — Tu Segundo Cerebro Digital

**bREIIn** es una plataforma de gestión del conocimiento personal de código abierto que ingesta, clasifica, conecta y permite consultar todo tipo de contenido (documentos, audio, enlaces web, vídeos de YouTube, notas de texto) mediante inteligencia artificial. Piensa en ello como un **segundo cerebro** que no solo almacena tu información, sino que la entiende y la relaciona.

---

## ✨ Características Principales

| Funcionalidad | Descripción |
|---|---|
| 📄 **Ingesta multi-formato** | PDFs, DOCX, TXT, Markdown, CSV, PPTX, audio (MP3/WAV/M4A…), YouTube, páginas web, texto libre |
| 🎙️ **Transcripción local** | Transcribe audio con [faster-whisper](https://github.com/SYSTRAN/faster-whisper) — sin API externa, 100% privado |
| 🌐 **Resumen web automático** | Extrae y resume páginas web con scraping + [sumy](https://github.com/miso-belica/sumy) (LexRank) |
| 🧠 **Grafo de conocimiento** | Genera automáticamente un grafo en **Neo4j** con relaciones semánticas, temáticas y temporales |
| 🔍 **Búsqueda semántica** | Embeddings con **Google GenAI** + búsqueda vectorial en **Qdrant** |
| 💬 **Chatbot RAG** | Preguntas y respuestas sobre tus documentos usando **retrieval-augmented generation** con LLM (Ollama) |
| 📊 **Dashboard interactivo** | Visualización por temas en tarjetas + grafo 3D interactivo con zoom semántico (nivel de detalle) |
| 🔌 **Extensión de Chrome** | Guarda enlaces directamente desde el navegador con un clic |
| 🔒 **Seguridad** | API key auth, protección SSRF, CORS restrictivo, headers de seguridad, contenedor non-root |
| 🚀 **Production-ready** | Docker multi-stage, CI/CD con Cloud Build, despliegue en Google Cloud Run |

---

## 🏗️ Arquitectura

```
┌──────────────────────────────────────────────────────────────────┐
│                        Frontend (React)                          │
│  ┌──────────┐  ┌───────────┐  ┌──────────┐  ┌───────────────┐  │
│  │ Chatbot  │  │ Dashboard │  │ Archivos │  │  GraphView 3D │  │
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

### Extensión de Chrome

```
┌─────────────────────┐    POST /ingest     ┌──────────┐
│  bREIIn Saver       │ ──────────────────→ │ Backend  │
│  (Manifest V3)      │                     │          │
│  Captura URL activa  │                     └──────────┘
└─────────────────────┘
```

---

## 🛠️ Stack Tecnológico

### Backend

| Tecnología | Versión | Propósito | Licencia |
|---|---|---|---|
| [Python](https://python.org) | 3.10+ | Runtime | PSF |
| [FastAPI](https://fastapi.tiangolo.com) | 0.134.0 | Framework web / API REST | MIT |
| [Uvicorn](https://www.uvicorn.org) | 0.41.0 | Servidor ASGI | BSD-3 |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) | 1.2.1 | Transcripción de audio local | MIT |
| [PyMongo](https://pymongo.readthedocs.io) | 4.16.0 | Driver de MongoDB | Apache-2.0 |
| [neo4j](https://neo4j.com/docs/python-manual/current/) | 5.28.1 | Driver de Neo4j | Apache-2.0 |
| [qdrant-client](https://qdrant.tech) | 1.11.1 | Cliente de Qdrant (vector DB) | Apache-2.0 |
| [google-genai](https://ai.google.dev) | 1.12.1 | Google AI embeddings | Apache-2.0 |
| [google-cloud-storage](https://cloud.google.com/storage) | 3.9.0 | Almacenamiento de archivos en GCS | Apache-2.0 |
| [Ollama](https://ollama.com) | 0.4.8 | Cliente LLM (generación de texto) | MIT |
| [LangChain](https://langchain.com) | 0.3.20 | Prompt templates + text splitters | MIT |
| [pdfplumber](https://github.com/jsvine/pdfplumber) | 0.11.9 | Extracción de texto de PDFs | MIT |
| [python-docx](https://python-docx.readthedocs.io) | 1.2.0 | Extracción de texto de DOCX | MIT |
| [Beautiful Soup](https://www.crummy.com/software/BeautifulSoup/) | 4.14.3 | Scraping HTML | MIT |
| [sumy](https://github.com/miso-belica/sumy) | 0.12.0 | Resumen extractivo (LexRank) | Apache-2.0 |
| [NLTK](https://www.nltk.org) | 3.9.3 | Tokenización para NLP | Apache-2.0 |
| [httpx](https://www.python-httpx.org) | 0.28.1 | Cliente HTTP async | BSD-3 |
| [python-dotenv](https://github.com/theskumar/python-dotenv) | 1.2.1 | Carga de variables de entorno | BSD-3 |

### Frontend

| Tecnología | Versión | Propósito | Licencia |
|---|---|---|---|
| [React](https://react.dev) | 18.3.1 | Biblioteca UI | MIT |
| [Vite](https://vite.dev) | 6.3.5 | Bundler / dev server | MIT |
| [Tailwind CSS](https://tailwindcss.com) | 4.1.12 | Framework CSS utility-first | MIT |
| [Radix UI](https://www.radix-ui.com) | varias | Componentes accesibles (shadcn/ui) | MIT |
| [MUI Material](https://mui.com) | 7.3.5 | Componentes UI adicionales | MIT |
| [react-force-graph-3d](https://github.com/vasturiano/react-force-graph) | 1.29+ | Visualización de grafo 3D | MIT |
| [Three.js](https://threejs.org) | 0.183+ | Rendering 3D WebGL | MIT |
| [react-markdown](https://github.com/remarkjs/react-markdown) | 10.1+ | Renderizado de Markdown | MIT |
| [Recharts](https://recharts.org) | 2.15.2 | Gráficas de datos | MIT |
| [Lucide React](https://lucide.dev) | 0.487.0 | Iconos SVG | ISC |
| [React Router](https://reactrouter.com) | 7.13.0 | Navegación SPA | MIT |
| [react-dnd](https://react-dnd.github.io/react-dnd) | 16.0.1 | Drag & drop | MIT |
| [Motion](https://motion.dev) | 12.23.24 | Animaciones | MIT |
| [Sonner](https://sonner.emilkowal.dev) | 2.0.3 | Notificaciones toast | MIT |
| [React Hook Form](https://react-hook-form.com) | 7.55.0 | Gestión de formularios | MIT |

### Servicios Cloud

| Servicio | Uso |
|---|---|
| [MongoDB Atlas](https://www.mongodb.com/atlas) | Base de datos principal (entradas + sesiones de chat) |
| [Neo4j Aura](https://neo4j.com/cloud/aura/) | Base de datos de grafos (conocimiento) |
| [Qdrant Cloud](https://qdrant.tech) | Base de datos vectorial (búsqueda semántica) |
| [Google Cloud Storage](https://cloud.google.com/storage) | Almacenamiento de archivos (documentos y audio) |
| [Google Cloud Run](https://cloud.google.com/run) | Hosting backend y frontend (serverless containers) |
| [Google Cloud Build](https://cloud.google.com/build) | CI/CD pipeline |
| [Google GenAI](https://ai.google.dev) | Embeddings de texto (`text-embedding-004`) |

### Herramientas de Desarrollo / Infraestructura

| Herramienta | Propósito |
|---|---|
| [Docker](https://www.docker.com) | Contenedorización multi-stage |
| [Docker Compose](https://docs.docker.com/compose/) | Orquestación local |
| [Nginx](https://nginx.org) | Servidor estático para frontend |
| [Google Secret Manager](https://cloud.google.com/secret-manager) | Gestión de secretos en producción |

---

## 🚀 Inicio Rápido

### Requisitos previos

- **Python 3.10+**
- **Node.js 20+**
- **Docker** y **Docker Compose** (recomendado)
- Cuentas en: [MongoDB Atlas](https://www.mongodb.com/atlas), [Neo4j Aura](https://neo4j.com/cloud/aura/) (free tier), [Qdrant Cloud](https://qdrant.tech) (free tier)
- **Google API Key** para embeddings ([Google AI Studio](https://aistudio.google.com))

### Opción 1: Docker Compose (recomendada)

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/bREIIn.git
cd bREIIn

# 2. Configurar variables de entorno del backend
cp backend/.env.example backend/.env
# Editar backend/.env con tus credenciales (ver tabla de variables abajo)

# 3. Levantar todo
docker compose up --build

# Backend:  http://localhost:8080
# Frontend: http://localhost:3000
```

### Opción 2: Desarrollo local

```bash
# ── Backend ──────────────────────────────────────────────
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Configurar entorno
cp .env.example .env
# Editar .env con tus credenciales

# Ejecutar
uvicorn app.main:app --reload --port 8000

# ── Frontend (en otra terminal) ──────────────────────────
cd frontend
npm install
npm run dev

# Abrir http://localhost:5173
```

### Opción 3: Despliegue en Google Cloud Run

```bash
# Requiere gcloud CLI autenticado y proyecto configurado
chmod +x deploy.sh

./deploy.sh all      # Despliega backend + frontend
./deploy.sh back     # Solo backend
./deploy.sh front    # Solo frontend
```

---

## ⚙️ Variables de Entorno

### Backend

| Variable | Requerida | Por defecto | Descripción |
|---|---|---|---|
| `MONGO_URI` | ✅ | — | URI de conexión a MongoDB Atlas |
| `MONGO_DB` | — | `breiin` | Nombre de la base de datos |
| `API_KEY` | — | — | Clave para proteger endpoints POST/DELETE |
| `ALLOWED_ORIGINS` | — | `localhost:5173,...` | Orígenes CORS (separados por coma) |
| `ENV` | — | `development` | `production` desactiva `/docs` |
| `GCS_BUCKET` | — | — | Nombre del bucket GCS (sin él no se suben archivos) |
| `GCS_PROJECT` | — | — | ID del proyecto GCP |
| `GOOGLE_APPLICATION_CREDENTIALS` | — | — | Ruta al JSON de service account |
| `GOOGLE_API_KEY` | — | — | API key para embeddings de Google GenAI |
| `EMBEDDING_MODEL` | — | `text-embedding-004` | Modelo de embeddings |
| `QDRANT_HOST` | — | — | URL del servidor Qdrant |
| `QDRANT_API_KEY` | — | — | Clave de autenticación de Qdrant |
| `QDRANT_COLLECTION` | — | — | Nombre de la colección en Qdrant |
| `NEO4J_URI` | — | — | URI de conexión a Neo4j |
| `NEO4J_USERNAME` | — | — | Usuario de Neo4j |
| `NEO4J_PASSWORD` | — | — | Contraseña de Neo4j |
| `OLLAMA_API_KEY` | — | — | Token de autenticación para Ollama |
| `LLM_MODEL` | — | `gpt-oss:120b` | Modelo LLM a usar |
| `WHISPER_MODEL` | — | `base` | Modelo Whisper: `tiny`, `base`, `small`, `medium`, `large-v3` |
| `WHISPER_DEVICE` | — | `cpu` | Dispositivo: `cpu` o `cuda` |
| `WHISPER_COMPUTE_TYPE` | — | `int8` | Precisión: `int8`, `float16`, `float32` |

> 💡 **Degradación elegante:** el backend funciona sin configurar los servicios de IA (Ollama, Qdrant, Neo4j, Google GenAI). Cada servicio se inicializa dentro de un bloque try/except y se omite si no está disponible.

### Frontend (variables de build en Vite)

| Variable | Por defecto | Descripción |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000` | URL base de la API del backend |
| `VITE_API_KEY` | `""` | API key enviada como header `X-API-Key` |

---

## 📡 API REST

### Ingesta y Documentos

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/ingest` | 🔑 | Ingesta contenido (archivo, URL o texto). Auto-detecta el tipo. |
| `GET` | `/entries` | — | Lista entradas ingestadas (paginación: `?skip=0&limit=50`) |
| `DELETE` | `/entries/{id}` | 🔑 | Elimina entrada de MongoDB + GCS + Qdrant + Neo4j |
| `GET` | `/health` | — | Health check |
| `GET` | `/search?q=...` | — | Búsqueda semántica en todos los documentos |

### Grafo de Conocimiento

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/graph/visualize` | — | Nodos y relaciones para visualización (`?limit=50`) |
| `GET` | `/graph/stats` | — | Estadísticas del grafo |

### Chat (RAG)

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/chat/sessions` | — | Lista sesiones de chat |
| `POST` | `/chat/sessions` | 🔑 | Crea nueva sesión |
| `GET` | `/chat/sessions/{id}` | — | Obtiene sesión completa con mensajes |
| `POST` | `/chat/sessions/{id}/ask` | 🔑 | Pregunta RAG: embedding → Qdrant → Neo4j → LLM → respuesta |
| `POST` | `/chat/sessions/{id}/messages` | 🔑 | Añade mensaje a sesión |
| `PATCH` | `/chat/sessions/{id}/title` | 🔑 | Actualiza título de sesión |
| `DELETE` | `/chat/sessions/{id}` | 🔑 | Elimina sesión |

> 🔑 = Requiere header `X-API-Key`

---

## 📂 Estructura del Proyecto

```
bREIIn/
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── main.py                    # Entrypoint FastAPI
│       ├── api/
│       │   ├── api_router.py          # Rutas /ingest, /entries, /graph, /search
│       │   └── chat_router.py         # Rutas /chat/sessions (RAG)
│       ├── core/
│       │   ├── auth.py                # Autenticación por API key
│       │   ├── config.py              # Carga de configuración
│       │   ├── db.py                  # Conexión MongoDB (PyMongo)
│       │   └── storage.py             # Upload/download Google Cloud Storage
│       ├── models/
│       │   ├── entry.py               # Modelo IngestionEntry
│       │   └── chat.py                # Modelos ChatSession, ChatMessage
│       ├── processors/
│       │   ├── detector.py            # Auto-detección de tipo de input
│       │   ├── audio.py               # Transcripción con faster-whisper
│       │   ├── youtube.py             # Metadatos de YouTube
│       │   ├── document.py            # Extracción PDF/DOCX/TXT
│       │   └── web.py                 # Scraping + resumen LexRank
│       └── services/
│           ├── embeddings_service.py   # Google GenAI + Qdrant
│           ├── graph_service.py        # Neo4j grafo de conocimiento
│           └── llm_service.py          # Cliente Ollama LLM
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       └── app/
│           ├── App.tsx
│           ├── routes.ts               # / → Chatbot, /dashboard, /archivos
│           ├── api/
│           │   ├── ingest.ts           # Cliente API de ingesta
│           │   ├── chat.ts             # Cliente API de chat
│           │   └── graph.ts            # Cliente API de grafo
│           └── components/
│               ├── Chatbot.tsx         # Chat RAG con historial
│               ├── Dashboard.tsx       # Vista tarjetas + toggle grafo
│               ├── Archivos.tsx        # Gestión de archivos
│               ├── GraphView.tsx       # Grafo 3D interactivo
│               ├── Layout.tsx          # Layout general
│               └── ui/                 # Componentes Radix/shadcn
├── extension/
│   ├── manifest.json                   # Manifest V3
│   ├── popup.html / popup.js           # Captura URL → POST /ingest
│   ├── options.html / options.js       # Configuración apiUrl + apiKey
├── deploy.sh                           # Script de despliegue Cloud Run
├── cloudbuild.yaml                     # Pipeline CI/CD Cloud Build
├── docker-compose.yml                  # Orquestación local
├── contributing.md                     # Guía de contribución
└── LICENSE                             # MIT
```

---

## 🔒 Seguridad

- **Autenticación**: Los endpoints mutantes requieren header `X-API-Key`
- **SSRF Protection**: Bloqueo de URLs a IPs privadas/reservadas antes de fetches HTTP
- **CORS**: Orígenes restringidos y configurables; soporte para extensiones de Chrome
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`
- **Docker non-root**: El backend corre con usuario `app` sin privilegios
- **Límites de upload**: 50 MB máximo para archivos, 100K caracteres para texto
- **Secretos**: Gestionados via Google Secret Manager en producción
- **Docs desactivados en producción**: Swagger UI no se expone con `ENV=production`

---

## 🔄 CI/CD

El proyecto usa **Google Cloud Build** para CI/CD automático:

1. **Trigger**: Push a la rama `main`
2. **Pipeline** (definido en `cloudbuild.yaml`):
   - Build y push de imagen Docker del backend
   - Build y push de imagen Docker del frontend (en paralelo)
   - Deploy a Cloud Run (backend y frontend)
   - Verificación de health checks post-deploy
3. **Secretos**: Inyectados desde Google Secret Manager
4. **Máquina**: `E2_HIGHCPU_8`, timeout de 30 minutos

```bash
# Deploy manual alternativo:
./deploy.sh all
```

---

## 🧩 Extensión de Chrome

**bREIIn Saver** permite guardar cualquier enlace en tu cerebro digital con un solo clic.

### Instalación

1. Navega a `chrome://extensions/`
2. Activa **Modo desarrollador**
3. Clic en **Cargar descomprimida** → selecciona la carpeta `extension/`
4. Configura la URL del backend y API key en las opciones de la extensión

### Uso

1. Navega a cualquier página web
2. Clic en el icono de bREIIn
3. La URL se envía automáticamente al backend para ingesta

---

## 🤝 Contribuir

¡Las contribuciones son bienvenidas! Consulta [contributing.md](contributing.md) para las guías de:

- Reporte de bugs
- Pull requests
- Configuración del entorno local
- Código de conducta

### Desarrollo local

```bash
# Backend con hot-reload
cd backend && uvicorn app.main:app --reload --port 8000

# Frontend con hot-reload
cd frontend && npm run dev
```

---

## 📜 Licencia

Este proyecto está licenciado bajo la **Licencia MIT** — consulta el archivo [LICENSE](LICENSE) para más detalles.

```
MIT License
Copyright (c) 2026 bREIIn Contributors
```

Todas las dependencias utilizadas son de código abierto bajo licencias compatibles (MIT, Apache-2.0, BSD-3, ISC, PSF).

---

## 🙏 Agradecimientos

- [FastAPI](https://fastapi.tiangolo.com) por el framework web moderno
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper) por la transcripción local eficiente
- [Neo4j](https://neo4j.com) por la base de datos de grafos
- [Qdrant](https://qdrant.tech) por la búsqueda vectorial
- [shadcn/ui](https://ui.shadcn.com) y [Radix UI](https://radix-ui.com) por los componentes accesibles
- [react-force-graph](https://github.com/vasturiano/react-force-graph) por la visualización de grafos 3D
- [sumy](https://github.com/miso-belica/sumy) por el resumen extractivo offline

---

<p align="center">
  Hecho con 💜 por el equipo <strong>bREIIn</strong>
</p>
