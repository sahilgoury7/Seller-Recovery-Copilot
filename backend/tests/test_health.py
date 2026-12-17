"""Tests for health readiness endpoint."""

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import create_app


def test_health_endpoint_returns_ok(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify /api/v1/health returns 200 OK and never leaks Groq API keys."""
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_secret_12345")
    get_settings.cache_clear()
    client = TestClient(create_app())

    response = client.get("/api/v1/health")
    assert response.status_code == 200

    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] in {"ok", "ready"}
    assert payload["groq_configured"] is True
    assert "primary_model" in payload
    assert "brand_name" in payload
    assert "gsk_test_secret_12345" not in response.text

    get_settings.cache_clear()


def test_health_endpoint_handles_placeholder_key(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify placeholder key is reported as unconfigured."""
    monkeypatch.setenv("GROQ_API_KEY", "your_groq_api_key_here")
    get_settings.cache_clear()
    client = TestClient(create_app())

    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["groq_configured"] is False

    get_settings.cache_clear()
