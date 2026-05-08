"""Orchestrates the full processing pipeline and emits SSE events."""
import asyncio
import json
import logging
import time
import uuid
from pathlib import Path
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.config import get_settings
from app.database import AsyncSessionLocal
from app.documents.models import Document, ProcessingJob

logger = logging.getLogger(__name__)
settings = get_settings()

# In-memory queue: document_uuid -> list of event dicts
_event_queues: dict[str, asyncio.Queue] = {}


def get_or_create_queue(document_uuid: str) -> asyncio.Queue:
    if document_uuid not in _event_queues:
        _event_queues[document_uuid] = asyncio.Queue(maxsize=200)
    return _event_queues[document_uuid]


async def sse_generator(document_uuid: str) -> AsyncGenerator[str, None]:
    queue = get_or_create_queue(document_uuid)
    try:
        while True:
            try:
                event = await asyncio.wait_for(queue.get(), timeout=30.0)
            except asyncio.TimeoutError:
                yield "data: {\"type\":\"ping\"}\n\n"
                continue
            yield f"data: {json.dumps(event)}\n\n"
            if event.get("status") in ("done", "error"):
                break
    finally:
        _event_queues.pop(document_uuid, None)


def emit(document_uuid: str, stage: str, status: str, message: str) -> None:
    """Thread-safe event emit (called from sync background thread)."""
    event = {"document_uuid": document_uuid, "stage": stage, "status": status, "message": message}
    queue = get_or_create_queue(document_uuid)
    try:
        queue.put_nowait(event)
    except asyncio.QueueFull:
        pass


async def run_pipeline_async(document_uuid: str, file_path: str, extension: str, user_id: int) -> None:
    """Run the pipeline in a separate thread via asyncio.to_thread."""
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, _run_pipeline_sync, document_uuid, file_path, extension, user_id)


def _run_pipeline_sync(document_uuid: str, file_path_str: str, extension: str, user_id: int) -> None:
    import asyncio
    asyncio.run(_pipeline_with_db(document_uuid, file_path_str, extension, user_id))


async def _pipeline_with_db(document_uuid: str, file_path_str: str, extension: str, user_id: int) -> None:
    start = time.time()
    file_path = Path(file_path_str)
    upload_dir = Path(settings.upload_dir) / document_uuid
    upload_dir.mkdir(parents=True, exist_ok=True)

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Document).where(Document.uuid == document_uuid))
        doc = result.scalar_one_or_none()
        if not doc:
            return

        async def update_doc(**kwargs):
            for k, v in kwargs.items():
                setattr(doc, k, v)
            await db.commit()

        try:
            # ── Step 1: Parse ──────────────────────────────────────────────
            emit(document_uuid, "parsing", "running", "Extracting text from document...")
            await update_doc(status="parsing")

            from app.pipeline.parser import parse_file
            raw_text, parse_meta = parse_file(file_path, extension)

            raw_path = upload_dir / "raw.txt"
            raw_path.write_text(raw_text, encoding="utf-8")
            await update_doc(raw_text_path=str(raw_path))

            ocr_warning = parse_meta.get("ocr_warning", "")
            if ocr_warning:
                emit(document_uuid, "parsing", "warning", ocr_warning)

            emit(document_uuid, "parsing", "done", f"Extracted {len(raw_text):,} characters.")

            # ── Step 2: Clean ──────────────────────────────────────────────
            emit(document_uuid, "cleaning", "running", "Running rule-based cleanup...")
            await update_doc(status="cleaning")

            from app.pipeline.cleaner import clean_text
            cleaned, extracted_meta, issues = clean_text(raw_text)

            cleaned_path = upload_dir / "cleaned.txt"
            cleaned_path.write_text(cleaned, encoding="utf-8")
            await update_doc(cleaned_text_path=str(cleaned_path))

            if issues:
                emit(document_uuid, "cleaning", "warning", f"Issues detected: {'; '.join(issues)}")
            emit(document_uuid, "cleaning", "done", "Cleanup complete.")

            # ── Step 3a: AI Restructure ────────────────────────────────────
            emit(document_uuid, "restructuring", "running", "AI restructuring (Pass 1)...")
            await update_doc(status="restructuring")

            restructured = None
            try:
                from app.pipeline.restructurer import restructure
                restructured = restructure(cleaned, extracted_meta)
                emit(document_uuid, "restructuring", "done", "AI restructure complete.")
            except Exception as e:
                logger.exception("AI restructure failed")
                emit(document_uuid, "restructuring", "warning", f"AI restructure failed: {e}. Using cleaned text.")
                restructured = cleaned

            # ── Step 3b: AI Quality Review ────────────────────────────────
            emit(document_uuid, "reviewing", "running", "AI quality review (Pass 2)...")
            await update_doc(status="reviewing")

            quality = {}
            try:
                from app.pipeline.reviewer import review
                final_doc, quality = review(cleaned, restructured)
                emit(document_uuid, "reviewing", "done", f"Quality review complete. Score: {quality.get('overall', 'N/A')}/5")
            except Exception as e:
                logger.exception("AI review failed")
                final_doc = restructured
                emit(document_uuid, "reviewing", "warning", f"AI review failed: {e}. Using restructured text.")

            restructured_path = upload_dir / "restructured.md"
            restructured_path.write_text(final_doc, encoding="utf-8")

            overall_score = float(quality.get("overall", 0.0))
            quality_details = json.dumps(quality)

            # Extract metadata from YAML front-matter if present
            doc_title = extracted_meta.get("title", doc.original_filename)
            doc_dept = extracted_meta.get("department", "")
            doc_ver = extracted_meta.get("version", "1.0")
            doc_id_field = extracted_meta.get("document_id_field", "")
            doc_tags = ""
            doc_summary = ""

            import re, yaml as _yaml
            yaml_match = re.search(r"^---\n(.*?)\n---", final_doc, re.DOTALL | re.MULTILINE)
            if yaml_match:
                try:
                    fm = _yaml.safe_load(yaml_match.group(1))
                    if isinstance(fm, dict):
                        doc_title = fm.get("title", doc_title)
                        doc_dept = fm.get("department", doc_dept)
                        doc_ver = fm.get("version", doc_ver)
                        doc_id_field = fm.get("document_id", doc_id_field)
                        tags = fm.get("tags", [])
                        doc_tags = ", ".join(tags) if isinstance(tags, list) else str(tags)
                        doc_summary = fm.get("summary", "")
                except Exception:
                    pass

            await update_doc(
                restructured_path=str(restructured_path),
                quality_score=overall_score,
                quality_details=quality_details,
                title=doc_title[:500],
                department=doc_dept[:255],
                version=doc_ver[:50],
                document_id_field=doc_id_field[:100],
                tags=doc_tags[:500],
                summary=doc_summary[:2000],
            )

            # ── Step 4: Chunk ──────────────────────────────────────────────
            emit(document_uuid, "chunking", "running", "Splitting into semantic chunks...")
            await update_doc(status="chunking")

            from app.pipeline.chunker import chunk_document, save_chunks
            doc_meta = {
                "title": doc_title, "department": doc_dept,
                "version": doc_ver, "document_id": doc_id_field,
                "tags": doc_tags,
            }
            chunks = chunk_document(final_doc, document_uuid, doc_meta)
            chunks_path = upload_dir / "chunks.json"
            save_chunks(chunks, chunks_path)
            emit(document_uuid, "chunking", "done", f"Created {len(chunks)} chunks.")

            # ── Step 5: Embed ──────────────────────────────────────────────
            emit(document_uuid, "embedding", "running", "Embedding chunks into vector store...")
            await update_doc(status="embedding")

            from app.pipeline.embedder import upsert_chunks, delete_document_chunks
            delete_document_chunks(document_uuid)  # idempotent re-process
            upsert_chunks(chunks)
            emit(document_uuid, "embedding", "done", f"Stored {len(chunks)} vectors.")

            elapsed = round(time.time() - start, 1)
            await update_doc(
                status="complete",
                chunks_path=str(chunks_path),
                chunk_count=len(chunks),
                processing_time_seconds=elapsed,
            )
            emit(document_uuid, "done", "done", f"Processing complete in {elapsed}s.")

        except Exception as e:
            logger.exception("Pipeline failed for %s", document_uuid)
            await update_doc(status="failed", error_message=str(e)[:2000])
            emit(document_uuid, "error", "error", f"Processing failed: {e}")
