"""Pydantic domain and API schemas for Seller Recovery Copilot."""

from typing import Literal

from pydantic import BaseModel, Field

SourceType = Literal["sample", "upload"]
SellerTier = Literal["bronze", "silver", "gold", "platinum"]
FulfillmentType = Literal["non_fbf", "fbf"]
ZoneType = Literal["local", "zonal", "national"]
AuditVerdict = Literal[
    "OVERCHARGED",
    "CLEAN",
    "VOLUMETRIC_VERIFIED",
    "INSUFFICIENT_EVIDENCE",
]
DiscrepancyType = Literal["WEIGHT_OVERCHARGE", "COMMISSION_OVERCHARGE"]
UrgencyLevel = Literal["CRITICAL", "WARNING", "SAFE", "EXPIRED"]
EligibilityStatus = Literal[
    "VERIFIED_ELIGIBLE",
    "POTENTIALLY_RECOVERABLE",
    "INSUFFICIENT_EVIDENCE",
    "EXPIRED",
]
ClaimStatus = Literal["OPEN", "READY_TO_FILE", "FILED", "DISMISSED"]
GenerationSource = Literal["groq_llm", "template_fallback"]

MathBreakdown = dict[str, str | float | int | bool]


class EvidenceChecklistItem(BaseModel):
    """Single evidence requirement item shown in the Claim Copilot drawer."""

    id: str = Field(min_length=1)
    label: str = Field(min_length=1)
    required: bool = True


class AuditSummary(BaseModel):
    """Top-level audit summary persisted in audit_runs."""

    audit_id: str = Field(min_length=1)
    source_type: SourceType
    filename: str = Field(min_length=1, max_length=200)
    seller_tier: SellerTier
    reference_date: str
    total_orders: int = Field(ge=0)
    overcharged_orders: int = Field(ge=0)
    volumetric_verified_orders: int = Field(ge=0)
    urgent_claims_count: int = Field(ge=0)
    total_recoverable_inr: float = Field(ge=0.0)
    created_at: str


class OrderReconciliationItem(BaseModel):
    """Per-order deterministic reconciliation row."""

    id: str = Field(min_length=1)
    audit_id: str = Field(min_length=1)
    order_id: str = Field(min_length=1)
    order_item_id: str = Field(min_length=1)
    sku: str = Field(min_length=1)
    product_title: str = Field(default="", max_length=200)
    category: str = Field(default="general_merchandise")
    fulfillment_type: FulfillmentType = "non_fbf"
    zone: ZoneType
    order_date: str
    settlement_date: str
    selling_price_inr: float = Field(gt=0.0)
    dead_weight_g: float = Field(ge=0.0)
    volumetric_weight_g: float = Field(ge=0.0)
    billable_weight_g: float = Field(ge=0.0)
    expected_weight_slab: str
    billed_weight_slab: str
    expected_shipping_ex_gst: float = Field(ge=0.0)
    billed_shipping_ex_gst: float = Field(ge=0.0)
    expected_commission_pct: float = Field(ge=0.0, le=50.0)
    billed_commission_pct: float = Field(ge=0.0, le=100.0)
    expected_commission_ex_gst: float = Field(ge=0.0)
    billed_commission_ex_gst: float = Field(ge=0.0)
    gst_rate_pct: float = Field(default=18.0, ge=0.0)
    total_expected_inc_gst: float = Field(ge=0.0)
    total_billed_inc_gst: float = Field(ge=0.0)
    total_overcharge_inr: float = Field(ge=0.0)
    audit_verdict: AuditVerdict
    missing_fields: list[str] = Field(default_factory=list)
    verdict_reason: str


class DiscrepancyItem(BaseModel):
    """Individual claimable discrepancy generated from an overcharged order."""

    discrepancy_id: str = Field(min_length=1)
    audit_id: str = Field(min_length=1)
    reconciliation_id: str = Field(min_length=1)
    order_item_id: str = Field(min_length=1)
    sku: str = Field(min_length=1)
    discrepancy_type: DiscrepancyType
    expected_amount_inr: float = Field(ge=0.0)
    billed_amount_inr: float = Field(ge=0.0)
    overcharge_amount_inr: float = Field(gt=1.0)
    claim_window_days: int = Field(gt=0)
    claim_start_event: str = Field(min_length=1)
    claim_deadline_date: str
    days_remaining: int
    urgency_level: UrgencyLevel
    eligibility_status: EligibilityStatus
    status: ClaimStatus = "OPEN"
    checked_evidence: list[str] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)
    policy_id: str = Field(min_length=1)
    math_breakdown: MathBreakdown = Field(default_factory=dict)


class ComplaintDraftItem(BaseModel):
    """Policy proof, bilingual summaries, and formal ticket draft."""

    draft_id: str = Field(min_length=1)
    discrepancy_id: str = Field(min_length=1)
    policy_id: str = Field(min_length=1)
    policy_title: str = Field(min_length=1)
    policy_source_url: str = Field(min_length=1)
    claim_start_event: str = Field(min_length=1)
    policy_excerpt: str = Field(min_length=1)
    ticket_subject: str = Field(min_length=1)
    ticket_body_en: str = Field(min_length=1)
    explanation_hinglish: str = Field(min_length=1)
    explanation_en: str = Field(min_length=1)
    evidence_checklist: list[EvidenceChecklistItem] = Field(default_factory=list)
    generation_source: GenerationSource
    model_used: str = Field(min_length=1)
    created_at: str


class AuditDetailResponse(BaseModel):
    """Full audit detail payload returned to the dashboard."""

    audit: AuditSummary
    orders: list[OrderReconciliationItem]
    discrepancies: list[DiscrepancyItem]


class AuditListResponse(BaseModel):
    """Recent audits list response."""

    audits: list[AuditSummary]


class SampleAuditRequest(BaseModel):
    """Optional overrides when triggering the built-in Flipkart demo store."""

    seller_tier: SellerTier = "bronze"
    reference_date: str | None = None


class DraftRequest(BaseModel):
    """Optional flag to force fresh Groq regeneration instead of SQLite cache."""

    regenerate: bool = False


class DraftGenerationResponse(BaseModel):
    """Response from POST /api/v1/discrepancies/{discrepancy_id}/draft."""

    draft: ComplaintDraftItem
    discrepancy: DiscrepancyItem
    cached: bool


class DiscrepancyStatusPatchRequest(BaseModel):
    """Request body for updating workflow status or evidence checklist."""

    status: ClaimStatus | None = None
    checked_evidence: list[str] | None = None
