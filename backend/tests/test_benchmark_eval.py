"""Controlled benchmark evaluation suite for detection precision/recall and RAG citation."""

import pandas as pd

from app.models.schemas import DiscrepancyType
from app.services.ingestion import load_sample_dataframes
from app.services.policy_rag import PolicyCategory, retrieve_policies
from app.services.reconciliation import reconcile_dataframe


def test_benchmark_detection_precision_recall_and_fp_rate() -> None:
    """Measure Precision, Recall, and False-Positive Rate across controlled cases."""
    sample_df = load_sample_dataframes()
    extra_rows = pd.DataFrame(
        [
            {
                "order_id": "OD-BM-01",
                "order_item_id": "BM-01",
                "sku": "MOUSE-500",
                "product_title": "Ergonomic Mouse 500g",
                "category": "electronics_small",
                "zone": "national",
                "order_date": "2026-12-10",
                "settlement_date": "2026-12-12",
                "selling_price_inr": 1000.0,
                "billed_shipping_ex_gst": 65.0,
                "billed_commission_ex_gst": 90.0,
                "dead_weight_g": 500.0,
                "length_cm": 12.0,
                "breadth_cm": 8.0,
                "height_cm": 5.0,
                "billed_weight_slab": "0-500g",
            },
            {
                "order_id": "OD-BM-02",
                "order_item_id": "BM-02",
                "sku": "PILLOW-VOL",
                "product_title": "Memory Foam Travel Pillow",
                "category": "home_kitchen",
                "zone": "zonal",
                "order_date": "2026-12-11",
                "settlement_date": "2026-12-12",
                "selling_price_inr": 1400.0,
                "billed_shipping_ex_gst": 165.0,
                "billed_commission_ex_gst": 154.0,
                "dead_weight_g": 420.0,
                "length_cm": 32.0,
                "breadth_cm": 22.0,
                "height_cm": 14.0,
                "billed_weight_slab": "1501-2000g",
            },
            {
                "order_id": "OD-BM-03",
                "order_item_id": "BM-03",
                "sku": "BOOK-BOUNDARY",
                "product_title": "Hardcover Reference Book 501g",
                "category": "books_stationery",
                "zone": "local",
                "order_date": "2026-12-12",
                "settlement_date": "2026-12-13",
                "selling_price_inr": 1100.0,
                "billed_shipping_ex_gst": 92.0,
                "billed_commission_ex_gst": 66.0,
                "dead_weight_g": 501.0,
                "length_cm": 20.0,
                "breadth_cm": 15.0,
                "height_cm": 4.0,
                "billed_weight_slab": "1001-1500g",
            },
        ]
    )

    benchmark_df = pd.concat([sample_df, extra_rows], ignore_index=True)
    result = reconcile_dataframe(
        df=benchmark_df,
        source_type="upload",
        filename="benchmark_suite.csv",
        seller_tier="bronze",
        reference_date="2026-12-17",
    )

    expected_discrepancies: set[tuple[str, DiscrepancyType]] = {
        ("OI9001", "WEIGHT_OVERCHARGE"),
        ("OI9002", "WEIGHT_OVERCHARGE"),
        ("OI9003", "WEIGHT_OVERCHARGE"),
        ("OI9004", "COMMISSION_OVERCHARGE"),
        ("OI9005", "COMMISSION_OVERCHARGE"),
        ("OI9006", "WEIGHT_OVERCHARGE"),
        ("OI9006", "COMMISSION_OVERCHARGE"),
        ("OI9009", "WEIGHT_OVERCHARGE"),
        ("BM-03", "WEIGHT_OVERCHARGE"),
    }
    predicted_discrepancies = {
        (d.order_item_id, d.discrepancy_type) for d in result.discrepancies
    }

    true_positives = len(expected_discrepancies & predicted_discrepancies)
    false_positives = len(predicted_discrepancies - expected_discrepancies)
    false_negatives = len(expected_discrepancies - predicted_discrepancies)

    precision = true_positives / (true_positives + false_positives)
    recall = true_positives / (true_positives + false_negatives)

    assert precision == 1.0
    assert recall == 1.0
    assert false_positives == 0

    by_id = {o.order_item_id: o for o in result.orders}
    assert by_id["BM-01"].audit_verdict == "CLEAN"
    assert by_id["BM-02"].audit_verdict == "VOLUMETRIC_VERIFIED"
    assert by_id["OI9007"].audit_verdict == "VOLUMETRIC_VERIFIED"
    assert by_id["OI9008"].audit_verdict == "VOLUMETRIC_VERIFIED"
    assert by_id["OI9010"].audit_verdict == "INSUFFICIENT_EVIDENCE"


def test_benchmark_rag_citation_top1_accuracy() -> None:
    """Measure Top-1 Flipkart Policy Citation accuracy across 8 labeled audit queries."""
    labeled_queries: list[tuple[PolicyCategory, str, str]] = [
        ("WEIGHT_OVERCHARGE", "dead weight 500g slab overcharge shipping fee", "FK-WT-01"),
        ("WEIGHT_OVERCHARGE", "1kg slab discrepancy weighing scale photo dispute", "FK-WT-01"),
        ("WEIGHT_OVERCHARGE", "volumetric weight length breadth height 5000 divisor", "FK-WT-02"),
        ("WEIGHT_OVERCHARGE", "oversized box dimensions higher of chargeable weight", "FK-WT-02"),
        ("COMMISSION_OVERCHARGE", "category referral commission rate card percentage", "FK-COM-01"),
        ("COMMISSION_OVERCHARGE", "wrong commission % deducted vs selling price", "FK-COM-01"),
        (
            "COMMISSION_OVERCHARGE",
            "settlement cycle fee query fixed fee finances ticket",
            "FK-COM-02",
        ),
        ("GENERAL_TAX", "18% gst marketplace service fees input tax credit", "FK-GST-01"),
    ]

    hits = 0
    for category, query, expected_policy_id in labeled_queries:
        matches = retrieve_policies(discrepancy_type=category, query=query, top_k=1)
        if matches and matches[0].policy_id == expected_policy_id:
            hits += 1

    top1_accuracy = hits / len(labeled_queries)
    assert top1_accuracy == 1.0
