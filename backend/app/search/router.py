from fastapi import APIRouter, Depends, Query
from app.auth.utils import get_current_user
from app.auth.models import User
from app.search.service import search_and_answer

router = APIRouter(prefix="/search", tags=["search"])


@router.get("")
async def search(
    q: str = Query(..., min_length=2),
    department: str = Query(""),
    document_uuid: str = Query(""),
    n: int = Query(8, ge=1, le=20),
    user: User = Depends(get_current_user),
):
    return search_and_answer(
        question=q,
        n_results=n,
        department=department,
        document_uuid=document_uuid,
    )
