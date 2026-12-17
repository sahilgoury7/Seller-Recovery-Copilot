"""End-to-end FastAPI TestClient tests for /api/v1/audits and /discrepancies endpoints."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import create_app


@pytest.fixture
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create isolated TestClient backed by temporary SQLite and offline template fallback."""
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "api_test.db"))
    monkeypatch.setenv("GROQ_API_KEY", "")
    get_settings.cache_clear()
    with TestClient(create_app()) as client:
        yield client
    get_settings.cache_clear()


def test_sample_audit_list_and_detail_endpoints(api_client: TestClient) -> None:
    """Verify POST /audits/sample, GET /audits, and GET /audits/{id}."""
    create_resp = api_client.post("/api/v1/audits/sample", json={"seller_tier": "bronze"})
    assert create_resp.status_code == 201
    data = create_resp.json()
    audit_id = data["audit"]["audit_id"]

    assert data["audit"]["total_orders"] == 12
    assert data["audit"]["total_recoverable_inr"] == 526.28
    assert data["audit"]["urgent_claims_count"] == 3
    assert len(data["orders"]) == 12
    assert len(data["discrepancies"]) == 8  # 7 active + 1 expired

    list_resp = api_client.get("/api/v1/audits")
    assert list_resp.status_code == 200
    assert len(list_resp.json()["audits"]) == 1

    detail_resp = api_client.get(f"/api/v1/audits/{audit_id}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["audit"]["audit_id"] == audit_id

    missing_resp = api_client.get("/api/v1/audits/non-existent-id")
    assert missing_resp.status_code == 404


def test_draft_caching_status_update_and_claim_package(api_client: TestClient) -> None:
    """Verify draft caching, regenerate flag, checklist eligibility upgrade, and .txt pack."""
    audit = api_client.post("/api/v1/audits/sample").json()
    disc = next(d for d in audit["discrepancies"] if d["order_item_id"] == "OI9003")
    disc_id = disc["discrepancy_id"]

    first = api_client.post(f"/api/v1/discrepancies/{disc_id}/draft")
    assert first.status_code == 200
    assert first.json()["cached"] is False
    assert first.json()["draft"]["policy_id"] == "FK-WT-01"

    second = api_client.post(f"/api/v1/discrepancies/{disc_id}/draft")
    assert second.status_code == 200
    assert second.json()["cached"] is True

    regen = api_client.post(
        f"/api/v1/discrepancies/{disc_id}/draft",
        json={"regenerate": True},
    )
    assert regen.status_code == 200
    assert regen.json()["cached"] is False

    patch_resp = api_client.patch(
        f"/api/v1/discrepancies/{disc_id}/status",
        json={
            "status": "READY_TO_FILE",
            "checked_evidence": [
                "weighing_scale_photo",
                "shipping_label_photo",
                "dimensions_tape_photo",
            ],
        },
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["status"] == "READY_TO_FILE"
    assert updated["eligibility_status"] == "VERIFIED_ELIGIBLE"

    pack_resp = api_client.get(f"/api/v1/discrepancies/{disc_id}/package")
    assert pack_resp.status_code == 200
    assert "text/plain" in pack_resp.headers["content-type"]
    assert "SELLER RECOVERY COPILOT - FLIPKART CLAIM DOSSIER" in pack_resp.text
    assert "[x] Clear photo of the packed shipment" in pack_resp.text
    assert "OI9003" in pack_resp.text


def test_upload_csv_export_formula_guard_and_422_error(api_client: TestClient) -> None:
    """Verify CSV upload, CSV formula-injection neutralization, and 422 on bad CSV."""
    bad_resp = api_client.post(
        "/api/v1/audits/upload",
        files={"settlement_file": ("bad.csv", b"order_id,sku\nOD1,S1\n", "text/csv")},
    )
    assert bad_resp.status_code == 422
    assert bad_resp.json()["code"] == "MISSING_COLUMNS"

    # Include an Excel formula-injection payload inside sku to confirm export neutralization
    csv_bytes = (
        "order_id,order_item_id,sku,zone,order_date,settlement_date,"
        "selling_price_inr,billed_shipping_ex_gst,billed_commission_ex_gst,"
        "dead_weight_g,length_cm,breadth_cm,height_cm,category\n"
        "OD500,=OI500,=CMD|calc,national,2026-12-10,2026-12-12,1100,115,132,300,15,10,5,"
        "mobile_accessories\n"
    ).encode("utf-8")

    up_resp = api_client.post(
        "/api/v1/audits/upload",
        files={"settlement_file": ("custom.csv", csv_bytes, "text/csv")},
        data={"seller_tier": "bronze", "reference_date": "2026-12-17"},
    )
    assert up_resp.status_code == 201
    audit_id = up_resp.json()["audit"]["audit_id"]
    assert up_resp.json()["audit"]["total_recoverable_inr"] == 59.0

    exp_resp = api_client.get(f"/api/v1/audits/{audit_id}/export")
    assert exp_resp.status_code == 200
    assert "text/csv" in exp_resp.headers["content-type"]
    assert "'=OI500" in exp_resp.text
    assert "'=CMD|CALC" in exp_resp.text
