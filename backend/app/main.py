"""FastAPI application entrypoint for Seller Recovery Copilot."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.db.database import init_db
from app.routers.audits import build_validation_error_payload
from app.routers.audits import router as audits_router
from app.routers.health import router as health_router
from app.services.ingestion import IngestionValidationError


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Ensure SQLite database schema exists at startup."""
    settings = get_settings()
    init_db(settings.resolved_database_path)
    yield


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_brand_name,
        version="1.0.0",
        description="Deterministic Flipkart fee reconciliation & AI claim drafting API.",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(IngestionValidationError)
    async def ingestion_error_handler(
        _request: Request,
        exc: IngestionValidationError,
    ) -> JSONResponse:
        return JSONResponse(status_code=422, content=build_validation_error_payload(exc))

    application.include_router(health_router, prefix="/api/v1")
    application.include_router(audits_router, prefix="/api/v1")

    @application.get("/", tags=["root"])
    def root() -> dict[str, str]:
        return {"service": settings.app_brand_name, "docs": "/docs", "health": "/api/v1/health"}

    return application


app = create_app()
