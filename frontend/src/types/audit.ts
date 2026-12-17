export type SourceType = "sample" | "upload";
export type SellerTier = "bronze" | "silver" | "gold" | "platinum";
export type FulfillmentType = "non_fbf" | "fbf";
export type ZoneType = "local" | "zonal" | "national";
export type AuditVerdict =
  | "OVERCHARGED"
  | "CLEAN"
  | "VOLUMETRIC_VERIFIED"
  | "INSUFFICIENT_EVIDENCE";
export type DiscrepancyType = "WEIGHT_OVERCHARGE" | "COMMISSION_OVERCHARGE";
export type UrgencyLevel = "CRITICAL" | "WARNING" | "SAFE" | "EXPIRED";
export type EligibilityStatus =
  | "VERIFIED_ELIGIBLE"
  | "POTENTIALLY_RECOVERABLE"
  | "INSUFFICIENT_EVIDENCE"
  | "EXPIRED";
export type ClaimStatus = "OPEN" | "READY_TO_FILE" | "FILED" | "DISMISSED";
export type GenerationSource = "groq_llm" | "template_fallback";

export type MathBreakdown = Record<string, string | number | boolean>;

export interface HealthResponse {
  status: string;
  database: string;
  groq_configured: boolean;
  primary_model: string;
  brand_name: string;
}

export interface EvidenceChecklistItem {
  id: string;
  label: string;
  required: boolean;
}

export interface AuditSummary {
  audit_id: string;
  source_type: SourceType;
  filename: string;
  seller_tier: SellerTier;
  reference_date: string;
  total_orders: number;
  overcharged_orders: number;
  volumetric_verified_orders: number;
  urgent_claims_count: number;
  total_recoverable_inr: number;
  created_at: string;
}

export interface OrderReconciliationItem {
  id: string;
  audit_id: string;
  order_id: string;
  order_item_id: string;
  sku: string;
  product_title: string;
  category: string;
  fulfillment_type: FulfillmentType;
  zone: ZoneType;
  order_date: string;
  settlement_date: string;
  selling_price_inr: number;
  dead_weight_g: number;
  volumetric_weight_g: number;
  billable_weight_g: number;
  expected_weight_slab: string;
  billed_weight_slab: string;
  expected_shipping_ex_gst: number;
  billed_shipping_ex_gst: number;
  expected_commission_pct: number;
  billed_commission_pct: number;
  expected_commission_ex_gst: number;
  billed_commission_ex_gst: number;
  gst_rate_pct: number;
  total_expected_inc_gst: number;
  total_billed_inc_gst: number;
  total_overcharge_inr: number;
  audit_verdict: AuditVerdict;
  missing_fields: string[];
  verdict_reason: string;
}

export interface DiscrepancyItem {
  discrepancy_id: string;
  audit_id: string;
  reconciliation_id: string;
  order_item_id: string;
  sku: string;
  discrepancy_type: DiscrepancyType;
  expected_amount_inr: number;
  billed_amount_inr: number;
  overcharge_amount_inr: number;
  claim_window_days: number;
  claim_start_event: string;
  claim_deadline_date: string;
  days_remaining: number;
  urgency_level: UrgencyLevel;
  eligibility_status: EligibilityStatus;
  status: ClaimStatus;
  checked_evidence: string[];
  missing_fields: string[];
  policy_id: string;
  math_breakdown: MathBreakdown;
}

export interface ComplaintDraftItem {
  draft_id: string;
  discrepancy_id: string;
  policy_id: string;
  policy_title: string;
  policy_source_url: string;
  claim_start_event: string;
  policy_excerpt: string;
  ticket_subject: string;
  ticket_body_en: string;
  explanation_hinglish: string;
  explanation_en: string;
  evidence_checklist: EvidenceChecklistItem[];
  generation_source: GenerationSource;
  model_used: string;
  created_at: string;
}

export interface AuditDetailResponse {
  audit: AuditSummary;
  orders: OrderReconciliationItem[];
  discrepancies: DiscrepancyItem[];
}

export interface AuditListResponse {
  audits: AuditSummary[];
}

export interface DraftGenerationResponse {
  draft: ComplaintDraftItem;
  discrepancy: DiscrepancyItem;
  cached: boolean;
}

export interface DiscrepancyStatusPatchRequest {
  status?: ClaimStatus;
  checked_evidence?: string[];
}

export interface OrderWithDiscrepancies {
  order: OrderReconciliationItem;
  discrepancies: DiscrepancyItem[];
}
