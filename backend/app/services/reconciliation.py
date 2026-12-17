"""Deterministic Pandas financial and weight reconciliation engine."""

import json
import math
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import TypedDict
from uuid import uuid4

import pandas as pd

from app.models.schemas import (
    AuditDetailResponse,
    AuditSummary,
    AuditVerdict,
    DiscrepancyItem,
    DiscrepancyType,
    MathBreakdown,
    OrderReconciliationItem,
    SellerTier,
    SourceType,
    ZoneType,
)
from app.services.deadline import compute_deadline_metrics

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


class SlabEntry(TypedDict):
    """Typed slab entry inside flipkart_rate_card.json."""

    label: str
    min_g: int
    max_g: int
    rates: dict[str, float]


class RateCard(TypedDict):
    """Typed structure of flipkart_rate_card.json."""

    marketplace: str
    fulfillment_type: str
    gst_rate_pct: float
    volumetric_divisor: int
    rounding_tolerance_inr: float
    tier_multipliers: dict[str, float]
    shipping_slabs_ex_gst: list[SlabEntry]
    additional_500g_rates_ex_gst: dict[str, float]
    category_commissions_pct: dict[str, float]


@lru_cache(maxsize=1)
def load_rate_card() -> RateCard:
    """Load and cache the static Flipkart Non-FBF rate card JSON."""
    raw = (DATA_DIR / "flipkart_rate_card.json").read_text(encoding="utf-8")
    return json.loads(raw)


def calculate_volumetric_weight_g(
    length_cm: float | None,
    breadth_cm: float | None,
    height_cm: float | None,
    divisor: int = 5000,
) -> float:
    """Compute volumetric weight in grams from packed dimensions."""
    if not length_cm or not breadth_cm or not height_cm:
        return 0.0
    if length_cm <= 0 or breadth_cm <= 0 or height_cm <= 0:
        return 0.0
    vol_kg = (length_cm * breadth_cm * height_cm) / float(divisor)
    return round(vol_kg * 1000.0, 2)


def calculate_expected_shipping(
    billable_weight_g: float,
    zone: ZoneType,
    seller_tier: SellerTier,
    rate_card: RateCard,
) -> tuple[str, float]:
    """Return (weight_slab_label, expected_shipping_ex_gst) for billable weight."""
    multiplier = rate_card["tier_multipliers"][seller_tier]
    slabs = rate_card["shipping_slabs_ex_gst"]

    for slab in slabs:
        if billable_weight_g <= slab["max_g"]:
            base_rate = slab["rates"][zone]
            return slab["label"], round(base_rate * multiplier, 2)

    top_slab = slabs[-1]
    extra_weight = billable_weight_g - float(top_slab["max_g"])
    extra_slabs = math.ceil(extra_weight / 500.0)
    slab_low = top_slab["max_g"] + (extra_slabs - 1) * 500 + 1
    slab_high = top_slab["max_g"] + extra_slabs * 500
    extra_rate = rate_card["additional_500g_rates_ex_gst"][zone]
    base_rate = top_slab["rates"][zone] + (extra_slabs * extra_rate)
    return f"{slab_low}-{slab_high}g", round(base_rate * multiplier, 2)


def infer_billed_weight_slab(
    raw_slab: str,
    billed_shipping_ex_gst: float,
    zone: ZoneType,
    seller_tier: SellerTier,
    rate_card: RateCard,
) -> str:
    """Use CSV weight slab if provided, otherwise infer closest matching slab from fee."""
    if raw_slab:
        return raw_slab

    multiplier = rate_card["tier_multipliers"][seller_tier]
    for slab in rate_card["shipping_slabs_ex_gst"]:
        expected = round(slab["rates"][zone] * multiplier, 2)
        if abs(billed_shipping_ex_gst - expected) <= 2.0:
            return slab["label"]
    return f"Inferred (~₹{billed_shipping_ex_gst:.0f} ex-GST)"


def _safe_opt_float(value: object) -> float | None:
    if value is None or pd.isna(value):
        return None
    parsed = float(value)
    return parsed if parsed > 0 else None


def _build_discrepancy(
    audit_id: str,
    order: OrderReconciliationItem,
    discrepancy_type: DiscrepancyType,
    expected_inc_gst: float,
    billed_inc_gst: float,
    reference_date: str,
    math_breakdown: MathBreakdown,
) -> DiscrepancyItem:
    overcharge = round(billed_inc_gst - expected_inc_gst, 2)
    anchor_date = order.settlement_date or order.order_date
    deadline = compute_deadline_metrics(anchor_date, reference_date, discrepancy_type)
    policy_id = "FK-WT-01" if discrepancy_type == "WEIGHT_OVERCHARGE" else "FK-COM-01"

    return DiscrepancyItem(
        discrepancy_id=str(uuid4()),
        audit_id=audit_id,
        reconciliation_id=order.id,
        order_item_id=order.order_item_id,
        sku=order.sku,
        discrepancy_type=discrepancy_type,
        expected_amount_inr=expected_inc_gst,
        billed_amount_inr=billed_inc_gst,
        overcharge_amount_inr=overcharge,
        claim_window_days=deadline.claim_window_days,
        claim_start_event=deadline.claim_start_event,
        claim_deadline_date=deadline.claim_deadline_date,
        days_remaining=deadline.days_remaining,
        urgency_level=deadline.urgency_level,
        eligibility_status=deadline.eligibility_status,
        status="OPEN",
        checked_evidence=[],
        missing_fields=[],
        policy_id=policy_id,
        math_breakdown=math_breakdown,
    )


def _build_insufficient_evidence_order(
    row: pd.Series,
    audit_id: str,
    rec_id: str,
    category: str,
    expected_comm_pct: float,
    expected_comm_ex: float,
    billed_comm_pct: float,
    vol_wt: float,
    rate_card: RateCard,
) -> OrderReconciliationItem:
    gst_pct = rate_card["gst_rate_pct"]
    gst_mult = 1.0 + (gst_pct / 100.0)
    selling_price = round(float(row["selling_price_inr"]), 2)
    billed_ship_ex = round(float(row["billed_shipping_ex_gst"]), 2)
    billed_comm_ex = round(float(row["billed_commission_ex_gst"]), 2)

    return OrderReconciliationItem(
        id=rec_id,
        audit_id=audit_id,
        order_id=str(row["order_id"]),
        order_item_id=str(row["order_item_id"]),
        sku=str(row["sku"]),
        product_title=str(row.get("product_title") or row["sku"])[:200],
        category=category,
        fulfillment_type="non_fbf",
        zone=row["zone"],
        order_date=str(row["order_date"]),
        settlement_date=str(row["settlement_date"]),
        selling_price_inr=selling_price,
        dead_weight_g=0.0,
        volumetric_weight_g=vol_wt,
        billable_weight_g=vol_wt,
        expected_weight_slab="UNKNOWN",
        billed_weight_slab=str(row.get("billed_weight_slab") or "Unknown"),
        expected_shipping_ex_gst=0.0,
        billed_shipping_ex_gst=billed_ship_ex,
        expected_commission_pct=expected_comm_pct,
        billed_commission_pct=billed_comm_pct,
        expected_commission_ex_gst=expected_comm_ex,
        billed_commission_ex_gst=billed_comm_ex,
        gst_rate_pct=gst_pct,
        total_expected_inc_gst=round(expected_comm_ex * gst_mult, 2),
        total_billed_inc_gst=round((billed_ship_ex + billed_comm_ex) * gst_mult, 2),
        total_overcharge_inr=0.0,
        audit_verdict="INSUFFICIENT_EVIDENCE",
        missing_fields=["dead_weight_g"],
        verdict_reason="Missing dead_weight_g in CSV and SKU catalog; weight audit skipped.",
    )


def _evaluate_verdict(
    ship_flagged: bool,
    comm_flagged: bool,
    ship_overcharge: float,
    comm_overcharge: float,
    expected_slab: str,
    billed_slab: str,
    expected_comm_pct: float,
    billed_comm_pct: float,
    dead_wt: float,
    vol_wt: float,
) -> tuple[AuditVerdict, str]:
    if ship_flagged or comm_flagged:
        reasons: list[str] = []
        if ship_flagged:
            reasons.append(
                f"Weight slab billed {billed_slab} instead of {expected_slab} (+₹{ship_overcharge})"
            )
        if comm_flagged:
            reasons.append(
                f"Commission billed {billed_comm_pct}% vs "
                f"{expected_comm_pct}% (+₹{comm_overcharge})"
            )
        return "OVERCHARGED", "; ".join(reasons)

    if vol_wt > dead_wt:
        reason = (
            f"Volumetric weight ({vol_wt}g) exceeds dead weight ({dead_wt}g); "
            f"billed slab {billed_slab} matches higher-of rule."
        )
        return "VOLUMETRIC_VERIFIED", reason

    return "CLEAN", "Shipping and commission deductions match Flipkart rate card."


def _collect_row_discrepancies(
    audit_id: str,
    order: OrderReconciliationItem,
    seller_tier: SellerTier,
    reference_date: str,
    ship_flagged: bool,
    comm_flagged: bool,
    exp_ship_inc: float,
    bil_ship_inc: float,
    ship_overcharge: float,
    exp_comm_inc: float,
    bil_comm_inc: float,
    comm_overcharge: float,
) -> list[DiscrepancyItem]:
    discrepancies: list[DiscrepancyItem] = []
    if ship_flagged:
        discrepancies.append(
            _build_discrepancy(
                audit_id=audit_id,
                order=order,
                discrepancy_type="WEIGHT_OVERCHARGE",
                expected_inc_gst=exp_ship_inc,
                billed_inc_gst=bil_ship_inc,
                reference_date=reference_date,
                math_breakdown={
                    "zone": order.zone,
                    "seller_tier": seller_tier,
                    "dead_weight_g": order.dead_weight_g,
                    "volumetric_weight_g": order.volumetric_weight_g,
                    "billable_weight_g": order.billable_weight_g,
                    "expected_weight_slab": order.expected_weight_slab,
                    "billed_weight_slab": order.billed_weight_slab,
                    "expected_ex_gst": order.expected_shipping_ex_gst,
                    "billed_ex_gst": order.billed_shipping_ex_gst,
                    "gst_rate_pct": order.gst_rate_pct,
                    "expected_inc_gst": exp_ship_inc,
                    "billed_inc_gst": bil_ship_inc,
                    "overcharge_inc_gst": ship_overcharge,
                },
            )
        )
    if comm_flagged:
        discrepancies.append(
            _build_discrepancy(
                audit_id=audit_id,
                order=order,
                discrepancy_type="COMMISSION_OVERCHARGE",
                expected_inc_gst=exp_comm_inc,
                billed_inc_gst=bil_comm_inc,
                reference_date=reference_date,
                math_breakdown={
                    "category": order.category,
                    "seller_tier": seller_tier,
                    "selling_price_inr": order.selling_price_inr,
                    "expected_commission_pct": order.expected_commission_pct,
                    "billed_commission_pct": order.billed_commission_pct,
                    "expected_ex_gst": order.expected_commission_ex_gst,
                    "billed_ex_gst": order.billed_commission_ex_gst,
                    "gst_rate_pct": order.gst_rate_pct,
                    "expected_inc_gst": exp_comm_inc,
                    "billed_inc_gst": bil_comm_inc,
                    "overcharge_inc_gst": comm_overcharge,
                },
            )
        )
    return discrepancies


def _reconcile_row(
    row: pd.Series,
    audit_id: str,
    seller_tier: SellerTier,
    reference_date: str,
    rate_card: RateCard,
) -> tuple[OrderReconciliationItem, list[DiscrepancyItem]]:
    rec_id = str(uuid4())
    gst_pct = rate_card["gst_rate_pct"]
    gst_mult = 1.0 + (gst_pct / 100.0)
    tolerance = rate_card["rounding_tolerance_inr"]

    zone: ZoneType = row["zone"]
    selling_price = round(float(row["selling_price_inr"]), 2)
    billed_ship_ex = round(float(row["billed_shipping_ex_gst"]), 2)
    billed_comm_ex = round(float(row["billed_commission_ex_gst"]), 2)
    billed_comm_pct = round((billed_comm_ex / selling_price) * 100.0, 2)

    category = str(row.get("category") or "general_merchandise")
    comm_table = rate_card["category_commissions_pct"]
    expected_comm_pct = comm_table.get(category, comm_table["general_merchandise"])
    expected_comm_ex = round(selling_price * (expected_comm_pct / 100.0), 2)

    dead_wt = _safe_opt_float(row.get("dead_weight_g"))
    vol_wt = calculate_volumetric_weight_g(
        _safe_opt_float(row.get("length_cm")),
        _safe_opt_float(row.get("breadth_cm")),
        _safe_opt_float(row.get("height_cm")),
        divisor=rate_card["volumetric_divisor"],
    )

    if dead_wt is None:
        return (
            _build_insufficient_evidence_order(
                row=row,
                audit_id=audit_id,
                rec_id=rec_id,
                category=category,
                expected_comm_pct=expected_comm_pct,
                expected_comm_ex=expected_comm_ex,
                billed_comm_pct=billed_comm_pct,
                vol_wt=vol_wt,
                rate_card=rate_card,
            ),
            [],
        )

    billable_wt = round(max(dead_wt, vol_wt), 2)
    expected_slab, expected_ship_ex = calculate_expected_shipping(
        billable_wt, zone, seller_tier, rate_card
    )
    billed_slab = infer_billed_weight_slab(
        str(row.get("billed_weight_slab") or ""), billed_ship_ex, zone, seller_tier, rate_card
    )

    exp_ship_inc = round(expected_ship_ex * gst_mult, 2)
    bil_ship_inc = round(billed_ship_ex * gst_mult, 2)
    ship_overcharge = round(bil_ship_inc - exp_ship_inc, 2)

    exp_comm_inc = round(expected_comm_ex * gst_mult, 2)
    bil_comm_inc = round(billed_comm_ex * gst_mult, 2)
    comm_overcharge = round(bil_comm_inc - exp_comm_inc, 2)

    ship_flagged = ship_overcharge > tolerance
    comm_flagged = comm_overcharge > tolerance
    verdict, verdict_reason = _evaluate_verdict(
        ship_flagged, comm_flagged, ship_overcharge, comm_overcharge,
        expected_slab, billed_slab, expected_comm_pct, billed_comm_pct, dead_wt, vol_wt,
    )

    order = OrderReconciliationItem(
        id=rec_id,
        audit_id=audit_id,
        order_id=str(row["order_id"]),
        order_item_id=str(row["order_item_id"]),
        sku=str(row["sku"]),
        product_title=str(row.get("product_title") or row["sku"])[:200],
        category=category,
        fulfillment_type="non_fbf",
        zone=zone,
        order_date=str(row["order_date"]),
        settlement_date=str(row["settlement_date"]),
        selling_price_inr=selling_price,
        dead_weight_g=dead_wt,
        volumetric_weight_g=vol_wt,
        billable_weight_g=billable_wt,
        expected_weight_slab=expected_slab,
        billed_weight_slab=billed_slab,
        expected_shipping_ex_gst=expected_ship_ex,
        billed_shipping_ex_gst=billed_ship_ex,
        expected_commission_pct=expected_comm_pct,
        billed_commission_pct=billed_comm_pct,
        expected_commission_ex_gst=expected_comm_ex,
        billed_commission_ex_gst=billed_comm_ex,
        gst_rate_pct=gst_pct,
        total_expected_inc_gst=round((expected_ship_ex + expected_comm_ex) * gst_mult, 2),
        total_billed_inc_gst=round((billed_ship_ex + billed_comm_ex) * gst_mult, 2),
        total_overcharge_inr=round(
            (ship_overcharge if ship_flagged else 0.0) + (comm_overcharge if comm_flagged else 0.0),
            2,
        ),
        audit_verdict=verdict,
        missing_fields=[],
        verdict_reason=verdict_reason,
    )

    discrepancies = _collect_row_discrepancies(
        audit_id=audit_id,
        order=order,
        seller_tier=seller_tier,
        reference_date=reference_date,
        ship_flagged=ship_flagged,
        comm_flagged=comm_flagged,
        exp_ship_inc=exp_ship_inc,
        bil_ship_inc=bil_ship_inc,
        ship_overcharge=ship_overcharge,
        exp_comm_inc=exp_comm_inc,
        bil_comm_inc=bil_comm_inc,
        comm_overcharge=comm_overcharge,
    )
    return order, discrepancies


def reconcile_dataframe(
    df: pd.DataFrame,
    source_type: SourceType,
    filename: str,
    seller_tier: SellerTier = "bronze",
    reference_date: str | None = None,
) -> AuditDetailResponse:
    """Run full deterministic Flipkart reconciliation across all normalized rows."""
    rate_card = load_rate_card()
    audit_id = str(uuid4())
    ref_date = reference_date or datetime.now(timezone.utc).date().isoformat()
    created_at = datetime.now(timezone.utc).isoformat()

    orders: list[OrderReconciliationItem] = []
    discrepancies: list[DiscrepancyItem] = []

    for _, row in df.iterrows():
        order, row_discrepancies = _reconcile_row(
            row=row,
            audit_id=audit_id,
            seller_tier=seller_tier,
            reference_date=ref_date,
            rate_card=rate_card,
        )
        orders.append(order)
        discrepancies.extend(row_discrepancies)

    discrepancies.sort(key=lambda d: d.days_remaining)

    summary = AuditSummary(
        audit_id=audit_id,
        source_type=source_type,
        filename=filename[:200],
        seller_tier=seller_tier,
        reference_date=ref_date,
        total_orders=len(orders),
        overcharged_orders=sum(1 for o in orders if o.audit_verdict == "OVERCHARGED"),
        volumetric_verified_orders=sum(
            1 for o in orders if o.audit_verdict == "VOLUMETRIC_VERIFIED"
        ),
        urgent_claims_count=sum(1 for d in discrepancies if d.urgency_level == "CRITICAL"),
        total_recoverable_inr=round(
            sum(d.overcharge_amount_inr for d in discrepancies if d.urgency_level != "EXPIRED"),
            2,
        ),
        created_at=created_at,
    )

    return AuditDetailResponse(audit=summary, orders=orders, discrepancies=discrepancies)
