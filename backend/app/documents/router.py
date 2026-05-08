import uuid
import os
import shutil
from pathlib import Path

from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, BackgroundTasks, Query
from fastapi.responses import StreamingResponse, FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete

from app.auth.utils import get_current_user
from app.auth.models import User
from app.config import get_settings
from app.database import get_db
from app.documents.models import Document
from app.documents.schemas import DocumentOut, DocumentListOut
from app.documents.service import sse_generator, run_pipeline_async

router = APIRouter(prefix="/documents", tags=["documents"])
settings = get_settings()

MAX_BATCH = 5
MAX_BYTES = settings.max_upload_size_mb * 1024 * 1024


def _validate_file(file: UploadFile):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in settings.allowed_extensions:
        raise HTTPException(400, f"File type '{ext}' not allowed.")


@router.post("/upload", status_code=202)
async def upload_documents(
    files: list[UploadFile] = File(...),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if len(files) > MAX_BATCH:
        raise HTTPException(400, f"Maximum {MAX_BATCH} files per batch.")

    for f in files:
        _validate_file(f)

    upload_root = Path(settings.upload_dir)
    upload_root.mkdir(parents=True, exist_ok=True)

    created = []
    for f in files:
        doc_uuid = str(uuid.uuid4())
        ext = Path(f.filename or "unknown").suffix.lower()
        stored_name = f"{doc_uuid}{ext}"
        doc_dir = upload_root / doc_uuid
        doc_dir.mkdir(parents=True, exist_ok=True)
        dest = doc_dir / f"original{ext}"

        content = await f.read()
        if len(content) > MAX_BYTES:
            raise HTTPException(413, f"{f.filename} exceeds {settings.max_upload_size_mb}MB limit.")

        dest.write_bytes(content)

        doc = Document(
            uuid=doc_uuid,
            original_filename=f.filename or "unknown",
            stored_filename=stored_name,
            file_extension=ext,
            file_size=len(content),
            uploaded_by=user.id,
            status="queued",
        )
        db.add(doc)
        await db.commit()
        await db.refresh(doc)
        created.append(doc_uuid)

        background_tasks.add_task(
            run_pipeline_async, doc_uuid, str(dest), ext, user.id
        )

    return {"queued": created}


@router.get("/stream/{document_uuid}")
async def stream_progress(
    document_uuid: str,
    user: User = Depends(get_current_user),
):
    return StreamingResponse(
        sse_generator(document_uuid),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("", response_model=DocumentListOut)
async def list_documents(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    department: str = Query(""),
    status: str = Query(""),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Document)
    if user.role != "admin":
        q = q.where(Document.uploaded_by == user.id)
    if department:
        q = q.where(Document.department == department)
    if status:
        q = q.where(Document.status == status)

    count_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(count_q)).scalar_one()

    q = q.order_by(Document.created_at.desc()).offset(skip).limit(limit)
    items = (await db.execute(q)).scalars().all()
    return {"items": items, "total": total}


@router.get("/{document_uuid}", response_model=DocumentOut)
async def get_document(
    document_uuid: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    doc = await _get_doc_or_404(document_uuid, db, user)
    return doc


@router.get("/{document_uuid}/content")
async def get_document_content(
    document_uuid: str,
    version: str = Query("restructured"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    doc = await _get_doc_or_404(document_uuid, db, user)
    path_map = {
        "raw": doc.raw_text_path,
        "cleaned": doc.cleaned_text_path,
        "restructured": doc.restructured_path,
    }
    path_str = path_map.get(version, doc.restructured_path)
    if not path_str or not Path(path_str).exists():
        raise HTTPException(404, "Content not available yet.")
    return {"content": Path(path_str).read_text(encoding="utf-8")}


@router.get("/{document_uuid}/download")
async def download_original(
    document_uuid: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    doc = await _get_doc_or_404(document_uuid, db, user)
    original = Path(settings.upload_dir) / document_uuid / f"original{doc.file_extension}"
    if not original.exists():
        raise HTTPException(404, "Original file not found.")
    return FileResponse(
        str(original),
        media_type="application/octet-stream",
        filename=doc.original_filename,
    )


@router.post("/{document_uuid}/reprocess", status_code=202)
async def reprocess_document(
    document_uuid: str,
    background_tasks: BackgroundTasks = BackgroundTasks(),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    doc = await _get_doc_or_404(document_uuid, db, user)
    original = Path(settings.upload_dir) / document_uuid / f"original{doc.file_extension}"
    if not original.exists():
        raise HTTPException(404, "Original file not found.")
    doc.status = "queued"
    doc.error_message = ""
    await db.commit()
    background_tasks.add_task(run_pipeline_async, document_uuid, str(original), doc.file_extension, user.id)
    return {"queued": document_uuid}


@router.delete("/{document_uuid}", status_code=204)
async def delete_document(
    document_uuid: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    doc = await _get_doc_or_404(document_uuid, db, user)

    from app.pipeline.embedder import delete_document_chunks
    try:
        delete_document_chunks(document_uuid)
    except Exception:
        pass

    doc_dir = Path(settings.upload_dir) / document_uuid
    if doc_dir.exists():
        shutil.rmtree(doc_dir)

    await db.delete(doc)
    await db.commit()


@router.post("/bulk/delete", status_code=204)
async def bulk_delete(
    uuids: list[str],
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    for doc_uuid in uuids:
        try:
            await delete_document(doc_uuid, db, user)
        except HTTPException:
            pass


async def _get_doc_or_404(document_uuid: str, db: AsyncSession, user: User) -> Document:
    q = select(Document).where(Document.uuid == document_uuid)
    if user.role != "admin":
        q = q.where(Document.uploaded_by == user.id)
    result = await db.execute(q)
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(404, "Document not found.")
    return doc
