"""Deterministic unit tests for Flipkart 14d/30d claim deadlines and urgency."""

import pytest

from app.services.deadline import compute_deadline_metrics


@pytest.mark.parametrize(
    ("anchor_date", "ref_date", "expected_days", "expected_urgency", "expected_eligibility"),
    [
        ("2026-11-23", "2026-12-17", -10, "EXPIRED", "EXPIRED"),
        ("2026-12-02", "2026-12-17", -1, "EXPIRED", "EXPIRED"),
        ("2026-12-03", "2026-12-17", 0, "CRITICAL", "POTENTIALLY_RECOVERABLE"),
        ("2026-12-04", "2026-12-17", 1, "CRITICAL", "POTENTIALLY_RECOVERABLE"),
        ("2026-12-06", "2026-12-17", 3, "CRITICAL", "POTENTIALLY_RECOVERABLE"),
        ("2026-12-07", "2026-12-17", 4, "WARNING", "POTENTIALLY_RECOVERABLE"),
        ("2026-12-10", "2026-12-17", 7, "WARNING", "POTENTIALLY_RECOVERABLE"),
        ("2026-12-11", "2026-12-17", 8, "SAFE", "POTENTIALLY_RECOVERABLE"),
    ],
)
def test_weight_dispute_14_day_boundary_cases(
    anchor_date: str,
    ref_date: str,
    expected_days: int,
    expected_urgency: str,
    expected_eligibility: str,
) -> None:
    """Verify exact -1, 0, 3, 4, 7, 8 day boundaries for 14-day Weight Disputes."""
    metrics = compute_deadline_metrics(anchor_date, ref_date, "WEIGHT_OVERCHARGE")
    assert metrics.claim_window_days == 14
    assert metrics.claim_start_event == "Order Delivery / Billing Date"
    assert metrics.days_remaining == expected_days
    assert metrics.urgency_level == expected_urgency
    assert metrics.eligibility_status == expected_eligibility


def test_commission_dispute_30_day_window() -> None:
    """Verify 30-day window and Settlement Cycle Date start event for Commission Disputes."""
    metrics = compute_deadline_metrics("2026-11-23", "2026-12-17", "COMMISSION_OVERCHARGE")
    assert metrics.claim_window_days == 30
    assert metrics.claim_start_event == "Settlement Cycle Date"
    assert metrics.claim_deadline_date == "2026-12-23"
    assert metrics.days_remaining == 6
    assert metrics.urgency_level == "WARNING"
