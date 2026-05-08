# ─── Stage 1: Build frontend ──────────────────────────────────────────────────
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# ─── Stage 2: Python backend + static frontend ───────────────────────────────
FROM python:3.11-slim
WORKDIR /app

# System deps
RUN apt-get update && apt-get install -y --no-install-recommends gcc && rm -rf /var/lib/apt/lists/*

# Python deps
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Backend code
COPY backend/ .

# Frontend build
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

# Directories
RUN mkdir -p uploads chroma_db

ENV PYTHONPATH=/app
ENV DATABASE_URL=sqlite+aiosqlite:///./knowledgeforge.db
ENV UPLOAD_DIR=./uploads
ENV CHROMA_PERSIST_DIR=./chroma_db

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
