# KnowledgeForge

**SOP Knowledge Management Transformer** — Transform messy corporate documents (Word, PDF, Excel) into AI-ready, RAG-optimized documents with intelligent restructuring and quality review.

## Features

- **Multi-format upload**: Drag-and-drop support for `.docx`, `.pdf`, `.xlsx`, `.xls`, `.csv` (up to 5 files, 50MB each)
- **5-stage processing pipeline**: Parse → Clean → AI Restructure → AI Quality Review → Chunk & Embed
- **Two-pass AI quality**: Claude restructures, then a separate Claude pass verifies nothing was lost
- **Real-time progress**: Server-Sent Events stream live status for each processing stage
- **RAG-ready output**: Semantic chunking + vector embeddings via ChromaDB
- **Knowledge search**: Ask natural language questions, get AI-synthesized answers with source citations
- **Side-by-side comparison**: View original vs. AI-restructured content
- **Quality scoring**: 1-5 scale on completeness, accuracy, clarity, and RAG-readiness
- **Graceful degradation**: Pipeline works with rule-based cleanup if Claude API is unavailable
- **JWT auth**: Role-based access (admin/user) with refresh tokens

## Prerequisites

- **Python 3.11+**
- **Node.js 18+** (for building frontend)
- **Anthropic API key** from [console.anthropic.com](https://console.anthropic.com)

## Quick Start (Local)

### 1. Clone and set up environment

```bash
cd knowledgeforge
cp backend/.env.example backend/.env
```

Edit `backend/.env` and set your keys:

```env
ANTHROPIC_API_KEY=sk-ant-your-key-here
JWT_SECRET=generate-a-long-random-string-here
```

### 2. Install backend dependencies

```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Build frontend

```bash
cd ../frontend
npm install
npm run build
```

### 4. Start the server

```bash
cd ../backend
PYTHONPATH=. uvicorn app.main:app --reload --port 8000
```

The app is now running at **http://localhost:8000**.

### 5. Create an admin user

```bash
cd backend
PYTHONPATH=. python -m app.cli create-admin
```

Follow the prompts to set email, password, and name.

### 6. Frontend development mode (optional)

For hot-reload during frontend development:

```bash
cd frontend
npm run dev
```

This starts a Vite dev server at `http://localhost:5173` that proxies API calls to the backend.

## Quick Start (Docker)

```bash
docker build -t knowledgeforge .
docker run -p 8000:8000 \
  -e ANTHROPIC_API_KEY=sk-ant-your-key \
  -e JWT_SECRET=your-secret-key \
  -v knowledgeforge-data:/app/uploads \
  -v knowledgeforge-chroma:/app/chroma_db \
  -v knowledgeforge-db:/app \
  knowledgeforge
```

Then create an admin user:

```bash
docker exec -it <container-id> python -m app.cli create-admin
```

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | — | Anthropic API key for Claude |
| `JWT_SECRET` | Yes | random | Secret for JWT token signing |
| `DATABASE_URL` | No | `sqlite+aiosqlite:///./knowledgeforge.db` | SQLAlchemy database URL |
| `UPLOAD_DIR` | No | `./uploads` | Directory for uploaded files |
| `CHROMA_PERSIST_DIR` | No | `./chroma_db` | ChromaDB persistence directory |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `60` | Access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `30` | Refresh token lifetime |
| `MAX_UPLOAD_SIZE_MB` | No | `50` | Maximum file upload size |
| `FRONTEND_ORIGIN` | No | `http://localhost:5173` | CORS allowed origin |

## Architecture

```
┌─────────────┐     ┌──────────────────────────────────────────┐
│   React UI  │────▶│  FastAPI Backend                          │
│  (Vite/TS)  │◀────│                                          │
│             │ SSE │  /api/v1/auth/*      JWT Auth             │
│             │     │  /api/v1/documents/* Upload & Pipeline    │
│             │     │  /api/v1/search/*    RAG Query            │
│             │     │  /api/v1/analytics/* Stats                │
└─────────────┘     │                                          │
                    │  Pipeline:                                │
                    │  Parse → Clean → AI Restructure →         │
                    │  AI Quality Review → Chunk → Embed        │
                    │                                          │
                    │  ┌──────────┐  ┌──────────┐              │
                    │  │  SQLite  │  │ ChromaDB │              │
                    │  │  (users, │  │ (vectors)│              │
                    │  │  docs)   │  │          │              │
                    │  └──────────┘  └──────────┘              │
                    └──────────────────────────────────────────┘
```

## Processing Pipeline

Each uploaded document goes through:

1. **Parse & Extract** — Text extraction preserving structure (headings, tables, lists)
2. **Rule-Based Cleanup** — Unicode normalization, whitespace cleanup, heading detection, metadata extraction (zero AI cost)
3. **AI Restructure (Pass 1)** — Claude transforms into a standardized SOP template with YAML metadata
4. **AI Quality Review (Pass 2)** — Claude verifies no content was lost, scores quality 1-5 on four dimensions
5. **Chunking** — Semantic splitting at section boundaries, respecting token limits
6. **Vector Embedding** — Sentence-transformer embeddings stored in ChromaDB for similarity search

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Create account |
| POST | `/api/v1/auth/login` | Get JWT tokens |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| GET | `/api/v1/auth/me` | Current user info |
| POST | `/api/v1/documents/upload` | Upload files (max 5) |
| GET | `/api/v1/documents` | List documents |
| GET | `/api/v1/documents/{uuid}` | Document details |
| GET | `/api/v1/documents/{uuid}/content` | Get raw/cleaned/restructured text |
| GET | `/api/v1/documents/{uuid}/download` | Download original file |
| POST | `/api/v1/documents/{uuid}/reprocess` | Re-run pipeline |
| DELETE | `/api/v1/documents/{uuid}` | Delete document |
| GET | `/api/v1/documents/stream/{uuid}` | SSE progress stream |
| GET | `/api/v1/search?q=...` | RAG search with AI answer |
| GET | `/api/v1/analytics` | Processing statistics |

## License

MIT
