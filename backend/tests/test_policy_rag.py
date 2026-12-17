"""Unit tests for metadata-filtered BM25 Flipkart policy retrieval."""

from app.models.schemas import DiscrepancyItem
from app.services.policy_rag import (
    get_gst_context_policy,
    retrieve_policies,
    retrieve_primary_policy_for_discrepancy,
)


def test_weight_query_returns_only_weight_policies() -> None:
    """Verify strict metadata filtering prevents Commission rules on Weight queries."""
    results = retrieve_policies(
        discrepancy_type="WEIGHT_OVERCHARGE",
        query="weight slab 500g shipping fee overcharge dead weight",
        top_k=2,
    )
    assert len(results) == 2
    assert all(p.discrepancy_type == "WEIGHT_OVERCHARGE" for p in results)
    assert results[0].policy_id == "FK-WT-01"


def test_volumetric_query_ranks_volumetric_rule_first() -> None:
    """Verify BM25 ranks FK-WT-02 top-1 for volumetric dimension queries."""
    results = retrieve_policies(
        discrepancy_type="WEIGHT_OVERCHARGE",
        query="volumetric dimensions length breadth height 5000 chargeable weight",
        top_k=2,
    )
    assert len(results) >= 1
    assert results[0].policy_id == "FK-WT-02"


def test_commission_query_returns_only_commission_policies() -> None:
    """Verify strict metadata filtering isolates Commission policies."""
    results = retrieve_policies(
        discrepancy_type="COMMISSION_OVERCHARGE",
        query="category referral commission rate card percentage overcharge",
        top_k=2,
    )
    assert len(results) == 2
    assert all(p.discrepancy_type == "COMMISSION_OVERCHARGE" for p in results)
    assert results[0].policy_id == "FK-COM-01"


def test_retrieve_primary_policy_for_discrepancy_item() -> None:
    """Verify DiscrepancyItem maps cleanly to its authoritative policy proof."""
    disc = DiscrepancyItem(
        discrepancy_id="d-1",
        audit_id="a-1",
        reconciliation_id="r-1",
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
        policy_id="FK-WT-01",
        math_breakdown={"expected_weight_slab": "0-500g"},
    )
    clause = retrieve_primary_policy_for_discrepancy(disc)
    assert clause.policy_id == "FK-WT-01"
    assert clause.claim_window_days == 14
    assert clause.source_url.startswith("https://seller.flipkart.com")


def test_gst_context_and_empty_marketplace_guard() -> None:
    """Verify 18% GST context lookup and unknown marketplace returns empty list."""
    gst_policy = get_gst_context_policy()
    assert gst_policy is not None
    assert gst_policy.policy_id == "FK-GST-01"

    unknown = retrieve_policies(
        discrepancy_type="WEIGHT_OVERCHARGE",
        query="weight slab",
        marketplace="unknown_market",
    )
    assert unknown == []
