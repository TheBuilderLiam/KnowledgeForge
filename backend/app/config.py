from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache
import secrets


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    anthropic_api_key: str = ""
    jwt_secret: str = secrets.token_hex(32)
    database_url: str = "sqlite+aiosqlite:///./knowledgeforge.db"
    upload_dir: str = "./uploads"
    chroma_persist_dir: str = "./chroma_db"

    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30
    max_upload_size_mb: int = 50
    frontend_origin: str = "http://localhost:5173"

    algorithm: str = "HS256"

    allowed_mime_types: list[str] = [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "text/csv",
        "application/csv",
    ]
    allowed_extensions: set[str] = {".docx", ".doc", ".pdf", ".xlsx", ".xls", ".csv"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
