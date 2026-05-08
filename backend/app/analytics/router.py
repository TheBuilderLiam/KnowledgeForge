from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.auth.utils import get_current_user
from app.auth.models import User
from app.documents.models import Document
from app.database import get_db

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("")
async def analytics(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q_base = select(Document)
    if user.role != "admin":
        q_base = q_base.where(Document.uploaded_by == user.id)

    # Total documents
    total = (await db.execute(select(func.count()).select_from(q_base.subquery()))).scalar_one()

    # By status
    status_rows = (
        await db.execute(
            select(Document.status, func.count().label("count"))
            .select_from(q_base.subquery())
            .group_by(Document.status)
        )
    ).all()
    by_status = {row[0]: row[1] for row in status_rows}

    # By department
    dept_rows = (
        await db.execute(
            select(Document.department, func.count().label("count"))
            .select_from(q_base.subquery())
            .where(Document.department != "")
            .group_by(Document.department)
            .order_by(func.count().desc())
            .limit(10)
        )
    ).all()
    by_department = [{"department": r[0], "count": r[1]} for r in dept_rows]

    # Average quality score
    avg_quality = (
        await db.execute(
            select(func.avg(Document.quality_score)).select_from(q_base.subquery())
        )
    ).scalar_one()

    # Average processing time
    avg_time = (
        await db.execute(
            select(func.avg(Document.processing_time_seconds)).select_from(q_base.subquery())
        )
    ).scalar_one()

    # Total chunks
    total_chunks = (
        await db.execute(
            select(func.sum(Document.chunk_count)).select_from(q_base.subquery())
        )
    ).scalar_one()

    # Recent 10 documents
    recent_q = q_base.order_by(Document.created_at.desc()).limit(10)
    recent_docs = (await db.execute(recent_q)).scalars().all()

    return {
        "total_documents": total,
        "by_status": by_status,
        "by_department": by_department,
        "avg_quality_score": round(float(avg_quality or 0), 2),
        "avg_processing_time_seconds": round(float(avg_time or 0), 1),
        "total_chunks": total_chunks or 0,
        "recent_documents": [
            {
                "uuid": d.uuid,
                "title": d.title or d.original_filename,
                "status": d.status,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in recent_docs
        ],
    }
