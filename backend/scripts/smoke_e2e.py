"""End-to-end live smoke verification against clean-boot FastAPI + Next.js servers."""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path
from typing import Any

import httpx


def _assert(cond: bool, message: str) -> None:
    if not cond:
        raise AssertionError(message)


def _check_frontend_and_clean_db(
    client: httpx.Client,
    backend_url: str,
    frontend_url: str,
) -> dict[str, Any]:
    fe_resp = client.get(f"{frontend_url}/")
    _assert(fe_resp.status_code == 200, f"Frontend GET / failed: {fe_resp.status_code}")
    _assert("Seller Recovery Copilot" in fe_resp.text, "Frontend HTML missing brand title")

    health = client.get(f"{backend_url}/api/v1/health").json()
    _assert(health.get("status") == "ok", f"Unhealthy backend: {health}")
    _assert(health.get("database") == "ok", f"Database check failed: {health}")

    empty_list = client.get(f"{backend_url}/api/v1/audits").json()
    _assert(empty_list.get("audits") == [], f"Expected clean DB, got: {empty_list}")
    return health


def _check_sample_and_draft(client: httpx.Client, backend_url: str) -> tuple[str, dict[str, Any]]:
    sample_res = client.post(
        f"{backend_url}/api/v1/audits/sample",
        json={"seller_tier": "bronze"},
    )
    _assert(sample_res.status_code == 201, f"Sample audit failed: {sample_res.text}")
    detail = sample_res.json()
    audit = detail["audit"]
    discs = detail["discrepancies"]
    _assert(audit["total_orders"] == 12, f"Expected 12 orders, got {audit['total_orders']}")
    _assert(audit["overcharged_orders"] == 7, f"Expected 7 overcharged, got {audit}")
    _assert(audit["volumetric_verified_orders"] == 2, "Expected 2 volumetric safe orders")
    _assert(audit["urgent_claims_count"] == 3, "Expected 3 urgent claims")
    _assert(audit["total_recoverable_inr"] == 526.28, f"Expected 526.28, got {audit}")
    oi9006_claims = [d for d in discs if d["order_item_id"] == "OI9006"]
    _assert(len(oi9006_claims) == 2, "OI9006 should have 2 claims")

    oi9003 = next(d for d in discs if d["order_item_id"] == "OI9003")
    _assert(
        oi9003["urgency_level"] == "CRITICAL" and oi9003["days_remaining"] == 1,
        "OI9003 deadline mismatch",
    )

    disc_id = str(oi9003["discrepancy_id"])
    draft1 = client.post(
        f"{backend_url}/api/v1/discrepancies/{disc_id}/draft",
        json={"regenerate": False},
    )
    _assert(draft1.status_code == 200, f"Draft endpoint failed: {draft1.text}")
    d1_json = draft1.json()
    _assert(d1_json["draft"]["policy_id"] == "FK-WT-01", "Expected FK-WT-01 policy citation")
    _assert(bool(d1_json["draft"]["ticket_body_en"].strip()), "Empty English ticket draft")
    _assert(bool(d1_json["draft"]["explanation_hinglish"].strip()), "Empty Hinglish summary")

    draft2 = client.post(
        f"{backend_url}/api/v1/discrepancies/{disc_id}/draft",
        json={"regenerate": False},
    ).json()
    _assert(draft2["cached"] is True, "Second draft fetch should hit SQLite cache")
    return str(audit["audit_id"]), d1_json


def _check_status_exports_and_upload(
    client: httpx.Client,
    backend_url: str,
    audit_id: str,
    d1_json: dict[str, Any],
    data_dir: Path,
) -> None:
    disc_id = str(d1_json["discrepancy"]["discrepancy_id"])
    req_ids = [item["id"] for item in d1_json["draft"]["evidence_checklist"] if item["required"]]
    patch1 = client.patch(
        f"{backend_url}/api/v1/discrepancies/{disc_id}/status",
        json={"checked_evidence": req_ids},
    ).json()
    _assert(
        patch1["eligibility_status"] == "VERIFIED_ELIGIBLE",
        "Checklist did not upgrade eligibility",
    )

    patch2 = client.patch(
        f"{backend_url}/api/v1/discrepancies/{disc_id}/status",
        json={"status": "FILED"},
    ).json()
    _assert(patch2["status"] == "FILED", "Status patch to FILED failed")

    reloaded = client.get(f"{backend_url}/api/v1/audits/{audit_id}").json()
    reloaded_disc = next(d for d in reloaded["discrepancies"] if d["discrepancy_id"] == disc_id)
    _assert(reloaded_disc["status"] == "FILED", "FILED state did not persist in SQLite")

    csv_res = client.get(f"{backend_url}/api/v1/audits/{audit_id}/export")
    _assert(csv_res.status_code == 200 and "OI9003" in csv_res.text, "CSV export missing OI9003")

    pack_res = client.get(f"{backend_url}/api/v1/discrepancies/{disc_id}/package")
    _assert(pack_res.status_code == 200 and "FK-WT-01" in pack_res.text, "Pack missing FK-WT-01")

    bad_csv = client.post(
        f"{backend_url}/api/v1/audits/upload",
        files={"settlement_file": ("bad.csv", b"foo,bar\n1,2\n", "text/csv")},
    )
    _assert(bad_csv.status_code == 422, f"Bad CSV expected 422, got {bad_csv.status_code}")

    with (
        (data_dir / "sample_settlement.csv").open("rb") as fh,
        (data_dir / "sample_sku_catalog.csv").open("rb") as cat_fh,
    ):
        ok_csv = client.post(
            f"{backend_url}/api/v1/audits/upload",
            files={
                "settlement_file": ("sample_settlement.csv", fh, "text/csv"),
                "sku_catalog_file": ("sample_sku_catalog.csv", cat_fh, "text/csv"),
            },
            data={"seller_tier": "gold", "reference_date": "2026-12-17"},
        )
    _assert(
        ok_csv.status_code == 201 and ok_csv.json()["audit"]["seller_tier"] == "gold",
        f"Valid CSV upload failed: {ok_csv.text}",
    )


def run_smoke(backend_url: str, frontend_url: str, data_dir: Path) -> None:
    """Execute the full 3-minute hackathon demo API + frontend smoke sequence."""
    t0 = time.perf_counter()
    with httpx.Client(timeout=20.0) as client:
        health = _check_frontend_and_clean_db(client, backend_url, frontend_url)
        audit_id, d1_json = _check_sample_and_draft(client, backend_url)
        _check_status_exports_and_upload(client, backend_url, audit_id, d1_json, data_dir)

    elapsed = time.perf_counter() - t0
    print(
        f"SMOKE_OK elapsed={elapsed:.2f}s groq_configured={health.get('groq_configured')} "
        f"draft_source={d1_json['draft']['generation_source']} "
        f"model={d1_json['draft']['model_used']}"
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--backend-url", default="http://127.0.0.1:8000")
    parser.add_argument("--frontend-url", default="http://localhost:3000")
    args = parser.parse_args()
    data_dir = Path(__file__).resolve().parent.parent / "app" / "data" / "sample_dataset"
    run_smoke(args.backend_url, args.frontend_url, data_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
