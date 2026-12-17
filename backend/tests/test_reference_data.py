"""Validation tests for static Flipkart reference data and sample CSV fixtures."""

import csv
import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "app" / "data"


def test_flipkart_rate_card_schema_and_values() -> None:
    """Ensure rate card JSON has all tiers, slabs, zones, and category commissions."""
    rate_card = json.loads((DATA_DIR / "flipkart_rate_card.json").read_text(encoding="utf-8"))

    assert rate_card["marketplace"] == "flipkart"
    assert rate_card["gst_rate_pct"] == 18.0
    assert rate_card["volumetric_divisor"] == 5000
    assert set(rate_card["tier_multipliers"].keys()) == {"bronze", "silver", "gold", "platinum"}
    assert len(rate_card["shipping_slabs_ex_gst"]) == 4

    for slab in rate_card["shipping_slabs_ex_gst"]:
        assert set(slab["rates"].keys()) == {"local", "zonal", "national"}
        assert slab["min_g"] <= slab["max_g"]

    assert "general_merchandise" in rate_card["category_commissions_pct"]
    assert "home_kitchen" in rate_card["category_commissions_pct"]


def test_flipkart_policies_metadata_and_urls() -> None:
    """Ensure all policy entries contain required metadata, claim events, and URLs."""
    policies = json.loads((DATA_DIR / "flipkart_policies.json").read_text(encoding="utf-8"))

    assert len(policies) >= 5
    seen_ids: set[str] = set()
    for policy in policies:
        assert policy["policy_id"] not in seen_ids
        seen_ids.add(policy["policy_id"])
        assert policy["marketplace"] == "flipkart"
        assert policy["fulfillment_type"] == "non_fbf"
        assert policy["claim_window_days"] in {14, 30}
        assert policy["claim_start_event"]
        assert policy["source_url"].startswith("https://seller.flipkart.com")
        assert len(policy["required_evidence"]) >= 1

    assert {"FK-WT-01", "FK-WT-02", "FK-COM-01"}.issubset(seen_ids)


def test_sample_dataset_12_orders_and_catalog_match() -> None:
    """Verify the 12-order Flipkart sample dataset and SKU catalog integrity."""
    with (DATA_DIR / "sample_dataset" / "sample_sku_catalog.csv").open(
        encoding="utf-8", newline=""
    ) as f:
        catalog_rows = list(csv.DictReader(f))

    with (DATA_DIR / "sample_dataset" / "sample_settlement.csv").open(
        encoding="utf-8", newline=""
    ) as f:
        settlement_rows = list(csv.DictReader(f))

    assert len(catalog_rows) == 12
    assert len(settlement_rows) == 12

    catalog_by_sku = {row["sku"]: row for row in catalog_rows}
    assert catalog_by_sku["DEC-LMP-04"]["dead_weight_g"] == ""

    for row in settlement_rows:
        assert row["sku"] in catalog_by_sku
        assert row["zone"] in {"local", "zonal", "national"}
        assert float(row["selling_price_inr"]) > 0
