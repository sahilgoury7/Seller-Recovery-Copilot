"""Round-trip persistence and constraint tests for SQLite schema and repository."""

import sqlite3
from pathlib import Path

import pytest

from app.db.database import get_connection, init_db
from app.db.repository import (
    get_audit_detail,
    get_complaint_draft,
    get_discrepancy,
    list_audit_runs,
    save_audit_run,
    save_complaint_draft,
    update_discrepancy_status,
)
from app.models.schemas import (
    AuditSummary,
    ComplaintDraftItem,
    DiscrepancyItem,
    EvidenceChecklistItem,
    OrderReconciliationItem,
)


def _sample_records() -> tuple[AuditSummary, list[OrderReconciliationItem], list[DiscrepancyItem]]:
    audit = AuditSummary(
        audit_id="audit-001",
        source_type="sample",
        filename="sample_settlement.csv",
        seller_tier="bronze",
        reference_date="2026-12-17",
        total_orders=1,
        overcharged_orders=1,
        volumetric_verified_orders=0,
        urgent_claims_count=1,
        total_recoverable_inr=59.0,
        created_at="2026-12-17T12:00:00Z",
    )
    order = OrderReconciliationItem(
        id="rec-001",
        audit_id="audit-001",
        order_id="OD432100903",
        order_item_id="OI9003",
        sku="PHN-STND-BLK",
        product_title="Aluminum Foldable Phone Stand",
        category="mobile_accessories",
        fulfillment_type="non_fbf",
        zone="national",
        order_date="2026-12-02",
        settlement_date="2026-12-04",
        selling_price_inr=1099.0,
        dead_weight_g=210.0,
        volumetric_weight_g=128.0,
        billable_weight_g=210.0,
        expected_weight_slab="0-500g",
        billed_weight_slab="501-1000g",
        expected_shipping_ex_gst=65.0,
        billed_shipping_ex_gst=115.0,
        expected_commission_pct=12.0,
        billed_commission_pct=12.0,
        expected_commission_ex_gst=131.88,
        billed_commission_ex_gst=131.88,
        gst_rate_pct=18.0,
        total_expected_inc_gst=232.32,
        total_billed_inc_gst=291.32,
        total_overcharge_inr=59.0,
        audit_verdict="OVERCHARGED",
        missing_fields=[],
        verdict_reason="Billed 501-1000g National instead of 0-500g.",
    )
    disc = DiscrepancyItem(
        discrepancy_id="disc-001",
        audit_id="audit-001",
        reconciliation_id="rec-001",
        order_item_id="OI9003",
        sku="PHN-STND-BLK",
        discrepancy_type="WEIGHT_OVERCHARGE",
        expected_amount_inr=76.7,
        billed_amount_inr=135.7,
        overcharge_amount_inr=59.0,
        claim_window_days=14,
        claim_start_event="Order Delivery / Billing Date",
        claim_deadline_date="2026-12-18",
        days_remaining=1,
        urgency_level="CRITICAL",
        eligibility_status="POTENTIALLY_RECOVERABLE",
        status="OPEN",
        checked_evidence=[],
        missing_fields=[],
        policy_id="FK-WT-01",
        math_breakdown={"expected_shipping_ex_gst": 65.0, "billed_shipping_ex_gst": 115.0},
    )
    return audit, [order], [disc]


def test_sqlite_roundtrip_audit_and_status(tmp_path: Path) -> None:
    """Verify atomic save, list, detail fetch, and status/checklist updates."""
    db_path = tmp_path / "test_copilot.db"
    init_db(db_path)

    audit, orders, discrepancies = _sample_records()
    save_audit_run(db_path, audit, orders, discrepancies)

    summaries = list_audit_runs(db_path)
    assert len(summaries) == 1
    assert summaries[0].audit_id == "audit-001"

    detail = get_audit_detail(db_path, "audit-001")
    assert detail is not None
    assert len(detail.orders) == 1
    assert len(detail.discrepancies) == 1
    assert detail.discrepancies[0].overcharge_amount_inr == 59.0

    updated = update_discrepancy_status(
        db_path,
        "disc-001",
        status="READY_TO_FILE",
        checked_evidence=["weighing_scale_photo", "shipping_label_photo"],
        eligibility_status="VERIFIED_ELIGIBLE",
    )
    assert updated is not None
    assert updated.status == "READY_TO_FILE"
    assert updated.eligibility_status == "VERIFIED_ELIGIBLE"
    assert updated.checked_evidence == ["weighing_scale_photo", "shipping_label_photo"]

    fetched = get_discrepancy(db_path, "disc-001")
    assert fetched is not None
    assert fetched.status == "READY_TO_FILE"


def test_sqlite_draft_upsert_and_foreign_key_enforcement(tmp_path: Path) -> None:
    """Verify draft caching/regeneration upsert and FK integrity."""
    db_path = tmp_path / "test_fk.db"
    init_db(db_path)

    audit, orders, discrepancies = _sample_records()
    save_audit_run(db_path, audit, orders, discrepancies)

    draft_v1 = ComplaintDraftItem(
        draft_id="draft-1",
        discrepancy_id="disc-001",
        policy_id="FK-WT-01",
        policy_title="Weight Discrepancy Policy",
        policy_source_url="https://seller.flipkart.com/helpcentre",
        claim_start_event="Order Delivery / Billing Date",
        policy_excerpt="14-day dispute window.",
        ticket_subject="Weight Dispute OI9003",
        ticket_body_en="Draft body v1",
        explanation_hinglish="Hinglish v1",
        explanation_en="English v1",
        evidence_checklist=[EvidenceChecklistItem(id="scale", label="Scale photo", required=True)],
        generation_source="template_fallback",
        model_used="deterministic_template",
        created_at="2026-12-17T12:01:00Z",
    )
    save_complaint_draft(db_path, draft_v1)

    loaded = get_complaint_draft(db_path, "disc-001")
    assert loaded is not None
    assert loaded.ticket_body_en == "Draft body v1"

    draft_v2 = draft_v1.model_copy(
        update={
            "draft_id": "draft-2",
            "ticket_body_en": "Draft body v2",
            "generation_source": "groq_llm",
            "model_used": "openai/gpt-oss-20b",
        }
    )
    save_complaint_draft(db_path, draft_v2)
    reloaded = get_complaint_draft(db_path, "disc-001")
    assert reloaded is not None
    assert reloaded.draft_id == "draft-2"
    assert reloaded.ticket_body_en == "Draft body v2"

    with pytest.raises(sqlite3.IntegrityError):
        with get_connection(db_path) as conn:
            conn.execute(
                """
                INSERT INTO discrepancies (
                    discrepancy_id, audit_id, reconciliation_id, order_item_id, sku,
                    discrepancy_type, expected_amount_inr, billed_amount_inr,
                    overcharge_amount_inr, claim_window_days, claim_start_event,
                    claim_deadline_date, days_remaining, urgency_level, eligibility_status,
                    status, checked_evidence_json, missing_fields_json, policy_id,
                    math_breakdown_json
                ) VALUES (
                    'bad', 'missing-audit', 'missing-rec', 'OI', 'SKU',
                    'WEIGHT_OVERCHARGE', 10, 20, 10, 14, 'Delivery', '2026-12-18',
                    1, 'CRITICAL', 'POTENTIALLY_RECOVERABLE', 'OPEN', '[]', '[]', 'FK-WT-01', '{}'
                )
                """
            )
