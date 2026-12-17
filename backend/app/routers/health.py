"""Health check router for readiness and configuration probes."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.config import get_settings

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    """Health endpoint payload; never exposes secret values."""

    status: str
    database: str
    groq_configured: bool
    primary_model: str
    brand_name: str


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Report API readiness, database file state, and Groq key configuration."""
    settings = get_settings()
    db_path = settings.resolved_database_path
    db_status = "ok" if db_path.exists() else "ready"
    return HealthResponse(
        status="ok",
        database=db_status,
        groq_configured=settings.groq_configured,
        primary_model=settings.groq_primary_model,
        brand_name=settings.app_brand_name,
    )
