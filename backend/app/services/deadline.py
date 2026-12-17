"""Deterministic claim deadline calculation and urgency classification."""

from dataclasses import dataclass
from datetime import date, datetime, timedelta

from app.models.schemas import DiscrepancyType, EligibilityStatus, UrgencyLevel

POLICY_WINDOWS: dict[DiscrepancyType, tuple[int, str]] = {
    "WEIGHT_OVERCHARGE": (14, "Order Delivery / Billing Date"),
    "COMMISSION_OVERCHARGE": (30, "Settlement Cycle Date"),
}


@dataclass(frozen=True)
class DeadlineMetrics:
    """Computed Flipkart policy deadline window and urgency metrics."""

    claim_window_days: int
    claim_start_event: str
    claim_deadline_date: str
    days_remaining: int
    urgency_level: UrgencyLevel
    eligibility_status: EligibilityStatus


def parse_iso_date(value: str) -> date:
    """Parse YYYY-MM-DD string strictly into a date object."""
    return datetime.strptime(value.strip(), "%Y-%m-%d").date()


def compute_deadline_metrics(
    anchor_date_str: str,
    reference_date_str: str,
    discrepancy_type: DiscrepancyType,
) -> DeadlineMetrics:
    """Compute deadline date, remaining days, urgency level, and eligibility status."""
    window_days, start_event = POLICY_WINDOWS[discrepancy_type]
    anchor_dt = parse_iso_date(anchor_date_str)
    ref_dt = parse_iso_date(reference_date_str)

    deadline_dt = anchor_dt + timedelta(days=window_days)
    days_remaining = (deadline_dt - ref_dt).days

    if days_remaining < 0:
        urgency: UrgencyLevel = "EXPIRED"
        eligibility: EligibilityStatus = "EXPIRED"
    elif days_remaining <= 3:
        urgency = "CRITICAL"
        eligibility = "POTENTIALLY_RECOVERABLE"
    elif days_remaining <= 7:
        urgency = "WARNING"
        eligibility = "POTENTIALLY_RECOVERABLE"
    else:
        urgency = "SAFE"
        eligibility = "POTENTIALLY_RECOVERABLE"

    return DeadlineMetrics(
        claim_window_days=window_days,
        claim_start_event=start_event,
        claim_deadline_date=deadline_dt.isoformat(),
        days_remaining=days_remaining,
        urgency_level=urgency,
        eligibility_status=eligibility,
    )
