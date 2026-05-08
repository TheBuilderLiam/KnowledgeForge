from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class DocumentOut(BaseModel):
    id: int
    uuid: str
    original_filename: str
    file_extension: str
    file_size: int
    title: str
    department: str
    document_id_field: str
    version: str
    tags: str
    summary: str
    status: str
    error_message: str
    chunk_count: int
    quality_score: float
    quality_details: str
    processing_time_seconds: float
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DocumentListOut(BaseModel):
    items: list[DocumentOut]
    total: int


class ProcessingEvent(BaseModel):
    document_uuid: str
    stage: str
    status: str
    message: str
