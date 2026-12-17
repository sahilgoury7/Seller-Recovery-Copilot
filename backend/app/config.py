"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime configuration sourced from backend/.env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    port: int = 8000
    database_path: str = "./data/recovery_copilot.db"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    groq_api_key: str = ""
    groq_primary_model: str = "openai/gpt-oss-20b"
    groq_fallback_model: str = "qwen/qwen3.8-27b"
    groq_timeout_seconds: int = 12
    max_upload_mb: int = 5
    app_brand_name: str = "Seller Recovery Copilot"
    groq_custom_prompt_addon: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins cleanly."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def groq_configured(self) -> bool:
        """Return True only when a non-placeholder Groq key is present."""
        key = self.groq_api_key.strip()
        return bool(key) and key != "your_groq_api_key_here"

    @property
    def resolved_database_path(self) -> Path:
        """Return database path resolved relative to backend root if relative."""
        raw = Path(self.database_path)
        if raw.is_absolute():
            return raw
        backend_root = Path(__file__).resolve().parent.parent
        return (backend_root / raw).resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings singleton."""
    return Settings()
