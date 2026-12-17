"""FastAPI application entrypoint for Seller Recovery Copilot."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers.health import router as health_router


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_brand_name,
        version="1.0.0",
        description="Deterministic Flipkart fee reconciliation & AI claim drafting API.",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health_router, prefix="/api/v1")

    @application.get("/", tags=["root"])
    def root() -> dict[str, str]:
        return {"service": settings.app_brand_name, "docs": "/docs", "health": "/api/v1/health"}

    return application


app = create_app()
