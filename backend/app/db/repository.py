"""Parameterized SQLite repository operations for Seller Recovery Copilot."""

import json
import sqlite3
from pathlib import Path

from app.db.database import get_connection
from app.models.schemas import (
    AuditDetailResponse,
    AuditSummary,
    ClaimStatus,
    ComplaintDraftItem,
    DiscrepancyItem,
    EligibilityStatus,
    EvidenceChecklistItem,
    OrderReconciliationItem,
)


def _row_to_audit_summary(row: sqlite3.Row) -> AuditSummary:
    return AuditSummary(**dict(row))


def _row_to_order(row: sqlite3.Row) -> OrderReconciliationItem:
    data = dict(row)
    missing_raw = data.pop("missing_fields_json", "[]")
    data["missing_fields"] = json.loads(missing_raw)
    return OrderReconciliationItem(**data)


def _row_to_discrepancy(row: sqlite3.Row) -> DiscrepancyItem:
    data = dict(row)
    data["checked_evidence"] = json.loads(data.pop("checked_evidence_json", "[]"))
    data["missing_fields"] = json.loads(data.pop("missing_fields_json", "[]"))
    data["math_breakdown"] = json.loads(data.pop("math_breakdown_json", "{}"))
    return DiscrepancyItem(**data)


def _row_to_draft(row: sqlite3.Row) -> ComplaintDraftItem:
    data = dict(row)
    checklist_raw = json.loads(data.pop("evidence_checklist_json", "[]"))
    data["evidence_checklist"] = [EvidenceChecklistItem(**item) for item in checklist_raw]
    return ComplaintDraftItem(**data)


def save_audit_run(
    db_path: Path,
    audit: AuditSummary,
    orders: list[OrderReconciliationItem],
    discrepancies: list[DiscrepancyItem],
) -> None:
    """Persist an audit run, its order reconciliations, and flagged discrepancies atomically."""
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO audit_runs (
                audit_id, source_type, filename, seller_tier, reference_date,
                total_orders, overcharged_orders, volumetric_verified_orders,
                urgent_claims_count, total_recoverable_inr, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                audit.audit_id,
                audit.source_type,
                audit.filename,
                audit.seller_tier,
                audit.reference_date,
                audit.total_orders,
                audit.overcharged_orders,
                audit.volumetric_verified_orders,
                audit.urgent_claims_count,
                audit.total_recoverable_inr,
                audit.created_at,
            ),
        )

        if orders:
            conn.executemany(
                """
                INSERT INTO order_reconciliations (
                    id, audit_id, order_id, order_item_id, sku, product_title,
                    category, fulfillment_type, zone, order_date, settlement_date,
                    selling_price_inr, dead_weight_g, volumetric_weight_g, billable_weight_g,
                    expected_weight_slab, billed_weight_slab, expected_shipping_ex_gst,
                    billed_shipping_ex_gst, expected_commission_pct, billed_commission_pct,
                    expected_commission_ex_gst, billed_commission_ex_gst, gst_rate_pct,
                    total_expected_inc_gst, total_billed_inc_gst, total_overcharge_inr,
                    audit_verdict, missing_fields_json, verdict_reason
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                [
                    (
                        o.id,
                        o.audit_id,
                        o.order_id,
                        o.order_item_id,
                        o.sku,
                        o.product_title,
                        o.category,
                        o.fulfillment_type,
                        o.zone,
                        o.order_date,
                        o.settlement_date,
                        o.selling_price_inr,
                        o.dead_weight_g,
                        o.volumetric_weight_g,
                        o.billable_weight_g,
                        o.expected_weight_slab,
                        o.billed_weight_slab,
                        o.expected_shipping_ex_gst,
                        o.billed_shipping_ex_gst,
                        o.expected_commission_pct,
                        o.billed_commission_pct,
                        o.expected_commission_ex_gst,
                        o.billed_commission_ex_gst,
                        o.gst_rate_pct,
                        o.total_expected_inc_gst,
                        o.total_billed_inc_gst,
                        o.total_overcharge_inr,
                        o.audit_verdict,
                        json.dumps(o.missing_fields),
                        o.verdict_reason,
                    )
                    for o in orders
                ],
            )

        if discrepancies:
            conn.executemany(
                """
                INSERT INTO discrepancies (
                    discrepancy_id, audit_id, reconciliation_id, order_item_id, sku,
                    discrepancy_type, expected_amount_inr, billed_amount_inr,
                    overcharge_amount_inr, claim_window_days, claim_start_event,
                    claim_deadline_date, days_remaining, urgency_level, eligibility_status,
                    status, checked_evidence_json, missing_fields_json, policy_id,
                    math_breakdown_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        d.discrepancy_id,
                        d.audit_id,
                        d.reconciliation_id,
                        d.order_item_id,
                        d.sku,
                        d.discrepancy_type,
                        d.expected_amount_inr,
                        d.billed_amount_inr,
                        d.overcharge_amount_inr,
                        d.claim_window_days,
                        d.claim_start_event,
                        d.claim_deadline_date,
                        d.days_remaining,
                        d.urgency_level,
                        d.eligibility_status,
                        d.status,
                        json.dumps(d.checked_evidence),
                        json.dumps(d.missing_fields),
                        d.policy_id,
                        json.dumps(d.math_breakdown),
                    )
                    for d in discrepancies
                ],
            )


def list_audit_runs(db_path: Path, limit: int = 20) -> list[AuditSummary]:
    """Return recent audit runs ordered newest first."""
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM audit_runs ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [_row_to_audit_summary(row) for row in rows]


def get_audit_detail(db_path: Path, audit_id: str) -> AuditDetailResponse | None:
    """Retrieve a persisted audit summary with its orders and discrepancies."""
    with get_connection(db_path) as conn:
        audit_row = conn.execute(
            "SELECT * FROM audit_runs WHERE audit_id = ?",
            (audit_id,),
        ).fetchone()
        if audit_row is None:
            return None

        order_rows = conn.execute(
            "SELECT * FROM order_reconciliations WHERE audit_id = ? ORDER BY order_item_id ASC",
            (audit_id,),
        ).fetchall()
        disc_rows = conn.execute(
            "SELECT * FROM discrepancies WHERE audit_id = ? ORDER BY days_remaining ASC",
            (audit_id,),
        ).fetchall()

    return AuditDetailResponse(
        audit=_row_to_audit_summary(audit_row),
        orders=[_row_to_order(r) for r in order_rows],
        discrepancies=[_row_to_discrepancy(r) for r in disc_rows],
    )


def get_discrepancy(db_path: Path, discrepancy_id: str) -> DiscrepancyItem | None:
    """Fetch a single discrepancy by exact primary key."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM discrepancies WHERE discrepancy_id = ?",
            (discrepancy_id,),
        ).fetchone()
    return _row_to_discrepancy(row) if row is not None else None


def get_order_reconciliation(
    db_path: Path, reconciliation_id: str
) -> OrderReconciliationItem | None:
    """Fetch a single order reconciliation record by exact primary key."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM order_reconciliations WHERE id = ?",
            (reconciliation_id,),
        ).fetchone()
    return _row_to_order(row) if row is not None else None


def update_discrepancy_status(
    db_path: Path,
    discrepancy_id: str,
    status: ClaimStatus | None = None,
    checked_evidence: list[str] | None = None,
    eligibility_status: EligibilityStatus | None = None,
) -> DiscrepancyItem | None:
    """Update claim workflow status, checked evidence items, and eligibility status."""
    existing = get_discrepancy(db_path, discrepancy_id)
    if existing is None:
        return None

    new_status = status if status is not None else existing.status
    new_checked = checked_evidence if checked_evidence is not None else existing.checked_evidence
    new_eligibility = (
        eligibility_status if eligibility_status is not None else existing.eligibility_status
    )

    with get_connection(db_path) as conn:
        conn.execute(
            """
            UPDATE discrepancies
            SET status = ?, checked_evidence_json = ?, eligibility_status = ?
            WHERE discrepancy_id = ?
            """,
            (new_status, json.dumps(new_checked), new_eligibility, discrepancy_id),
        )
    return get_discrepancy(db_path, discrepancy_id)


def get_complaint_draft(db_path: Path, discrepancy_id: str) -> ComplaintDraftItem | None:
    """Fetch cached complaint draft by discrepancy primary key."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM complaint_drafts WHERE discrepancy_id = ?",
            (discrepancy_id,),
        ).fetchone()
    return _row_to_draft(row) if row is not None else None


def save_complaint_draft(db_path: Path, draft: ComplaintDraftItem) -> None:
    """Insert or overwrite a complaint draft for a discrepancy."""
    checklist_json = json.dumps([item.model_dump() for item in draft.evidence_checklist])
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO complaint_drafts (
                draft_id, discrepancy_id, policy_id, policy_title, policy_source_url,
                claim_start_event, policy_excerpt, ticket_subject, ticket_body_en,
                explanation_hinglish, explanation_en, evidence_checklist_json,
                generation_source, model_used, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(discrepancy_id) DO UPDATE SET
                draft_id = excluded.draft_id,
                policy_id = excluded.policy_id,
                policy_title = excluded.policy_title,
                policy_source_url = excluded.policy_source_url,
                claim_start_event = excluded.claim_start_event,
                policy_excerpt = excluded.policy_excerpt,
                ticket_subject = excluded.ticket_subject,
                ticket_body_en = excluded.ticket_body_en,
                explanation_hinglish = excluded.explanation_hinglish,
                explanation_en = excluded.explanation_en,
                evidence_checklist_json = excluded.evidence_checklist_json,
                generation_source = excluded.generation_source,
                model_used = excluded.model_used,
                created_at = excluded.created_at
            """,
            (
                draft.draft_id,
                draft.discrepancy_id,
                draft.policy_id,
                draft.policy_title,
                draft.policy_source_url,
                draft.claim_start_event,
                draft.policy_excerpt,
                draft.ticket_subject,
                draft.ticket_body_en,
                draft.explanation_hinglish,
                draft.explanation_en,
                checklist_json,
                draft.generation_source,
                draft.model_used,
                draft.created_at,
            ),
        )
