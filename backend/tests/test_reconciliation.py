"""Unit tests for deterministic Flipkart weight, volumetric, GST, and commission math."""

import pandas as pd

from app.services.ingestion import load_sample_dataframes
from app.services.reconciliation import (
    calculate_expected_shipping,
    calculate_volumetric_weight_g,
    load_rate_card,
    reconcile_dataframe,
)


def test_volumetric_formula_and_500g_vs_501g_slab_boundary() -> None:
    """Verify (L*B*H)/5000 volumetric math and exact 500g vs 501g slab jumps."""
    rate_card = load_rate_card()
    assert calculate_volumetric_weight_g(35, 25, 20) == 3500.0
    assert calculate_volumetric_weight_g(None, 25, 20) == 0.0

    slab_500, rate_500 = calculate_expected_shipping(500.0, "national", "bronze", rate_card)
    slab_501, rate_501 = calculate_expected_shipping(501.0, "national", "bronze", rate_card)
    assert slab_500 == "0-500g"
    assert rate_500 == 65.0
    assert slab_501 == "501-1000g"
    assert rate_501 == 115.0

    slab_3500, rate_3500 = calculate_expected_shipping(3500.0, "national", "bronze", rate_card)
    assert slab_3500 == "3001-3500g"
    assert rate_3500 == 260.0

    _, gold_500 = calculate_expected_shipping(500.0, "national", "gold", rate_card)
    assert gold_500 == 58.5


def test_sample_12_orders_exact_reconciliation_and_guards() -> None:
    """Verify full 12-order Flipkart sample audit numbers, guards, and zero false positives."""
    df = load_sample_dataframes()
    result = reconcile_dataframe(
        df=df,
        source_type="sample",
        filename="sample_settlement.csv",
        seller_tier="bronze",
        reference_date="2026-12-17",
    )

    assert result.audit.total_orders == 12
    assert result.audit.overcharged_orders == 7  # 6 active + 1 expired overcharged order
    assert result.audit.volumetric_verified_orders == 2
    assert result.audit.urgent_claims_count == 3
    # Active recoverable excludes OI9009 (expired ₹59.00) and OI9010 (insufficient evidence)
    assert result.audit.total_recoverable_inr == 526.28

    by_item = {order.order_item_id: order for order in result.orders}
    assert by_item["OI9007"].audit_verdict == "VOLUMETRIC_VERIFIED"
    assert by_item["OI9007"].total_overcharge_inr == 0.0
    assert by_item["OI9008"].audit_verdict == "VOLUMETRIC_VERIFIED"
    assert by_item["OI9010"].audit_verdict == "INSUFFICIENT_EVIDENCE"
    assert by_item["OI9010"].missing_fields == ["dead_weight_g"]
    assert by_item["OI9011"].audit_verdict == "CLEAN"  # ₹0.20 * 1.18 within ₹1 tolerance
    assert by_item["OI9006"].total_overcharge_inr == 151.04

    expired = [d for d in result.discrepancies if d.order_item_id == "OI9009"]
    assert len(expired) == 1
    assert expired[0].urgency_level == "EXPIRED"
    assert expired[0].eligibility_status == "EXPIRED"


def test_500g_mouse_overcharge_with_18_percent_gst() -> None:
    """Verify 500g product billed at 1kg slab catches exact ₹ + 18% GST overcharge."""
    df = pd.DataFrame(
        [
            {
                "order_id": "OD777",
                "order_item_id": "OI777",
                "sku": "MOUSE-500",
                "product_title": "Gaming Mouse 500g",
                "category": "electronics_small",
                "zone": "zonal",
                "order_date": "2026-12-10",
                "settlement_date": "2026-12-12",
                "selling_price_inr": 1000.0,
                "billed_shipping_ex_gst": 113.0,
                "billed_commission_ex_gst": 90.0,
                "dead_weight_g": 490.0,
                "length_cm": 15.0,
                "breadth_cm": 10.0,
                "height_cm": 6.0,
                "billed_weight_slab": "",
            }
        ]
    )
    result = reconcile_dataframe(
        df=df,
        source_type="upload",
        filename="mouse.csv",
        seller_tier="bronze",
        reference_date="2026-12-17",
    )
    assert result.audit.overcharged_orders == 1
    assert result.audit.total_recoverable_inr == 68.44
    disc = result.discrepancies[0]
    assert disc.discrepancy_type == "WEIGHT_OVERCHARGE"
    assert disc.math_breakdown["billed_weight_slab"] == "501-1000g"
    assert disc.expected_amount_inr == 64.9
    assert disc.billed_amount_inr == 133.34
