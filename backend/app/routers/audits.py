"""FastAPI routes for audits, reconciliation, drafts, status updates, and exports."""

import csv
import io
from datetime import datetime, timezone

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile

from app.config import get_settings
from app.db.repository import (
    get_audit_detail,
    get_complaint_draft,
    get_discrepancy,
    get_order_reconciliation,
    list_audit_runs,
    save_audit_run,
    save_complaint_draft,
    update_discrepancy_status,
)
from app.models.schemas import (
    AuditDetailResponse,
    AuditListResponse,
    ComplaintDraftItem,
    DiscrepancyItem,
    DiscrepancyStatusPatchRequest,
    DraftGenerationResponse,
    DraftRequest,
    EligibilityStatus,
    OrderReconciliationItem,
    SampleAuditRequest,
    SellerTier,
)
from app.services.deadline import parse_iso_date
from app.services.draft_generator import generate_complaint_draft
from app.services.ingestion import (
    IngestionValidationError,
    load_sample_dataframes,
    parse_and_merge_uploads,
)
from app.services.policy_rag import retrieve_primary_policy_for_discrepancy
from app.services.reconciliation import reconcile_dataframe

router = APIRouter(tags=["audits"])
DEFAULT_DEMO_REFERENCE_DATE = "2026-12-17"


def _validate_reference_date(raw_date: str | None, default_date: str) -> str:
    chosen = (raw_date or "").strip() or default_date
    try:
        return parse_iso_date(chosen).isoformat()
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail="Invalid reference_date format. Expected YYYY-MM-DD.",
        ) from exc


def _sanitize_csv_cell(value: str) -> str:
    if value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{value}"
    return value


def _format_claim_package_text(
    discrepancy: DiscrepancyItem,
    order: OrderReconciliationItem,
    draft: ComplaintDraftItem,
) -> str:
    checked_set = set(discrepancy.checked_evidence)
    checklist_lines = [
        f"  [{'x' if item.id in checked_set else ' '}] {item.label}"
        f"{' (Required)' if item.required else ' (Optional)'}"
        for item in draft.evidence_checklist
    ]
    return "\n".join(
        [
            "========================================================================",
            "SELLER RECOVERY COPILOT - FLIPKART CLAIM DOSSIER",
            "Advisory estimate only. Seller reviews proof & submits manually.",
            "========================================================================",
            "",
            f"Order ID          : {order.order_id}",
            f"Order Item ID     : {order.order_item_id}",
            f"SKU               : {order.sku}",
            f"Product Title     : {order.product_title}",
            f"Zone / Category   : {order.zone.title()} / {order.category}",
            f"Discrepancy Type  : {discrepancy.discrepancy_type}",
            f"Eligibility       : {discrepancy.eligibility_status}",
            f"Workflow Status   : {discrepancy.status}",
            "",
            "--- DETERMINISTIC PYTHON MATH PROOF ---",
            f"Expected Fee (incl. 18% GST)   : INR {discrepancy.expected_amount_inr:.2f}",
            f"Billed Fee (incl. 18% GST)     : INR {discrepancy.billed_amount_inr:.2f}",
            f"Est. Overcharge (incl. 18% GST): INR {discrepancy.overcharge_amount_inr:.2f}",
            f"Dead / Volumetric / Billable   : {order.dead_weight_g:.0f}g / "
            f"{order.volumetric_weight_g:.1f}g / {order.billable_weight_g:.1f}g",
            f"Expected vs Billed Slab        : {order.expected_weight_slab} vs "
            f"{order.billed_weight_slab}",
            "",
            "--- FLIPKART POLICY PROOF & DEADLINE ---",
            f"Policy ID         : {draft.policy_id}",
            f"Policy Title      : {draft.policy_title}",
            f"Claim Start Event : {draft.claim_start_event} ({discrepancy.claim_window_days}d)",
            f"Claim Deadline    : {discrepancy.claim_deadline_date} "
            f"({discrepancy.days_remaining} days remaining)",
            f"Portal Reference  : {draft.policy_source_url}",
            f"Policy Summary    : {draft.policy_excerpt}",
            "",
            "--- FORMAL ENGLISH SELLER HUB TICKET ---",
            f"Subject: {draft.ticket_subject}",
            "",
            draft.ticket_body_en,
            "",
            "--- SELLER EVIDENCE CHECKLIST ---",
            *checklist_lines,
            "",
            f"Generated via: {draft.generation_source} ({draft.model_used})",
        ]
    )


@router.post("/audits/sample", response_model=AuditDetailResponse, status_code=201)
def run_sample_audit(payload: SampleAuditRequest | None = None) -> AuditDetailResponse:
    """Run deterministic audit on the built-in 12-order Flipkart demo store."""
    settings = get_settings()
    tier: SellerTier = payload.seller_tier if payload else "bronze"
    ref_date = _validate_reference_date(
        payload.reference_date if payload else None,
        default_date=DEFAULT_DEMO_REFERENCE_DATE,
    )

    df = load_sample_dataframes()
    result = reconcile_dataframe(
        df=df,
        source_type="sample",
        filename="flipkart_demo_store.csv",
        seller_tier=tier,
        reference_date=ref_date,
    )
    save_audit_run(
        settings.resolved_database_path,
        result.audit,
        result.orders,
        result.discrepancies,
    )
    return result


@router.post("/audits/upload", response_model=AuditDetailResponse, status_code=201)
async def upload_and_audit(
    settlement_file: UploadFile = File(...),
    sku_catalog_file: UploadFile | None = File(default=None),
    seller_tier: SellerTier = Form(default="bronze"),
    reference_date: str | None = Form(default=None),
) -> AuditDetailResponse:
    """Audit uploaded Flipkart settlement CSV/XLSX and optional SKU catalog."""
    settings = get_settings()
    today_str = datetime.now(timezone.utc).date().isoformat()
    ref_date = _validate_reference_date(reference_date, default_date=today_str)

    settlement_bytes = await settlement_file.read()
    catalog_bytes = await sku_catalog_file.read() if sku_catalog_file is not None else None
    catalog_name = sku_catalog_file.filename if sku_catalog_file is not None else None

    df = parse_and_merge_uploads(
        settlement_bytes=settlement_bytes,
        settlement_filename=settlement_file.filename or "settlement.csv",
        catalog_bytes=catalog_bytes,
        catalog_filename=catalog_name,
        max_upload_mb=settings.max_upload_mb,
    )
    result = reconcile_dataframe(
        df=df,
        source_type="upload",
        filename=settlement_file.filename or "settlement.csv",
        seller_tier=seller_tier,
        reference_date=ref_date,
    )
    save_audit_run(
        settings.resolved_database_path,
        result.audit,
        result.orders,
        result.discrepancies,
    )
    return result


@router.get("/audits", response_model=AuditListResponse)
def get_recent_audits() -> AuditListResponse:
    """List recent saved audits ordered newest first."""
    settings = get_settings()
    return AuditListResponse(audits=list_audit_runs(settings.resolved_database_path, limit=20))


@router.get("/audits/{audit_id}", response_model=AuditDetailResponse)
def get_audit_by_id(audit_id: str) -> AuditDetailResponse:
    """Retrieve a persisted audit run, its orders, and discrepancies."""
    settings = get_settings()
    detail = get_audit_detail(settings.resolved_database_path, audit_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Audit '{audit_id}' not found.")
    return detail


@router.post("/discrepancies/{discrepancy_id}/draft", response_model=DraftGenerationResponse)
def create_or_get_draft(
    discrepancy_id: str,
    payload: DraftRequest | None = None,
) -> DraftGenerationResponse:
    """Retrieve policy proof and generate or return cached AI ticket draft."""
    settings = get_settings()
    db_path = settings.resolved_database_path
    discrepancy = get_discrepancy(db_path, discrepancy_id)
    if discrepancy is None:
        raise HTTPException(status_code=404, detail=f"Discrepancy '{discrepancy_id}' not found.")

    regenerate = payload.regenerate if payload else False
    if not regenerate:
        cached = get_complaint_draft(db_path, discrepancy_id)
        if cached is not None:
            return DraftGenerationResponse(draft=cached, discrepancy=discrepancy, cached=True)

    order = get_order_reconciliation(db_path, discrepancy.reconciliation_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Parent order reconciliation record not found.")

    draft = generate_complaint_draft(discrepancy=discrepancy, order=order, settings=settings)
    save_complaint_draft(db_path, draft)
    return DraftGenerationResponse(draft=draft, discrepancy=discrepancy, cached=False)


@router.patch("/discrepancies/{discrepancy_id}/status", response_model=DiscrepancyItem)
def patch_discrepancy_status(
    discrepancy_id: str,
    payload: DiscrepancyStatusPatchRequest,
) -> DiscrepancyItem:
    """Update claim workflow status and checked evidence items by primary key."""
    settings = get_settings()
    db_path = settings.resolved_database_path
    existing = get_discrepancy(db_path, discrepancy_id)
    if existing is None:
        raise HTTPException(status_code=404, detail=f"Discrepancy '{discrepancy_id}' not found.")

    new_eligibility: EligibilityStatus = existing.eligibility_status
    if existing.urgency_level != "EXPIRED" and payload.checked_evidence is not None:
        policy = retrieve_primary_policy_for_discrepancy(existing)
        required_ids = {item.id for item in policy.required_evidence if item.required}
        checked_set = set(payload.checked_evidence)
        new_eligibility = (
            "VERIFIED_ELIGIBLE"
            if required_ids.issubset(checked_set)
            else "POTENTIALLY_RECOVERABLE"
        )

    updated = update_discrepancy_status(
        db_path=db_path,
        discrepancy_id=discrepancy_id,
        status=payload.status,
        checked_evidence=payload.checked_evidence,
        eligibility_status=new_eligibility,
    )
    if updated is None:
        raise HTTPException(status_code=404, detail=f"Discrepancy '{discrepancy_id}' not found.")
    return updated


@router.get("/audits/{audit_id}/export")
def export_audit_claims_csv(audit_id: str) -> Response:
    """Download actionable discrepancies CSV with formula-injection neutralization."""
    settings = get_settings()
    detail = get_audit_detail(settings.resolved_database_path, audit_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Audit '{audit_id}' not found.")

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "order_item_id",
            "sku",
            "discrepancy_type",
            "expected_amount_inr",
            "billed_amount_inr",
            "overcharge_amount_inr",
            "claim_window_days",
            "claim_start_event",
            "claim_deadline_date",
            "days_remaining",
            "urgency_level",
            "eligibility_status",
            "status",
            "policy_id",
        ]
    )
    for d in detail.discrepancies:
        writer.writerow(
            [
                _sanitize_csv_cell(d.order_item_id),
                _sanitize_csv_cell(d.sku),
                _sanitize_csv_cell(d.discrepancy_type),
                f"{d.expected_amount_inr:.2f}",
                f"{d.billed_amount_inr:.2f}",
                f"{d.overcharge_amount_inr:.2f}",
                str(d.claim_window_days),
                _sanitize_csv_cell(d.claim_start_event),
                _sanitize_csv_cell(d.claim_deadline_date),
                str(d.days_remaining),
                _sanitize_csv_cell(d.urgency_level),
                _sanitize_csv_cell(d.eligibility_status),
                _sanitize_csv_cell(d.status),
                _sanitize_csv_cell(d.policy_id),
            ]
        )

    filename = f"recovery_claims_{audit_id}.csv"
    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/discrepancies/{discrepancy_id}/package")
def download_claim_package(discrepancy_id: str) -> Response:
    """Download complete ready-to-submit Claim Dossier (.txt) for one discrepancy."""
    settings = get_settings()
    db_path = settings.resolved_database_path
    discrepancy = get_discrepancy(db_path, discrepancy_id)
    if discrepancy is None:
        raise HTTPException(status_code=404, detail=f"Discrepancy '{discrepancy_id}' not found.")

    order = get_order_reconciliation(db_path, discrepancy.reconciliation_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Parent order reconciliation record not found.")

    draft = get_complaint_draft(db_path, discrepancy_id)
    if draft is None:
        draft = generate_complaint_draft(discrepancy=discrepancy, order=order, settings=settings)
        save_complaint_draft(db_path, draft)

    text_body = _format_claim_package_text(discrepancy, order, draft)
    safe_item = "".join(ch for ch in discrepancy.order_item_id if ch.isalnum() or ch in ("-", "_"))
    filename = f"claim_pack_{safe_item or discrepancy_id}.txt"
    return Response(
        content=text_body,
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def build_validation_error_payload(exc: IngestionValidationError) -> dict[str, object]:
    """Build structured JSON payload for CSV/XLSX validation failures."""
    return {
        "detail": exc.message,
        "code": exc.code,
        "missing_columns": exc.missing_columns,
    }
