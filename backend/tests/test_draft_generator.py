"""Unit tests for Groq draft generation, model fallback, and template safety."""

import json
from types import SimpleNamespace

import pytest

from app.config import Settings
from app.models.schemas import DiscrepancyItem, OrderReconciliationItem
from app.services.draft_generator import generate_complaint_draft


def _sample_weight_case() -> tuple[OrderReconciliationItem, DiscrepancyItem]:
    order = OrderReconciliationItem(
        id="rec-9003",
        audit_id="audit-1",
        order_id="OD432100903",
        order_item_id="OI9003",
        sku="PHN-STND-BLK",
        product_title="Aluminum Foldable Phone Stand",
        category="mobile_accessories",
        fulfillment_type="non_fbf",
        zone="national",
        order_date="2026-12-02",
        settlement_date="2026-12-04",
        selling_price_inr=1099.0,
        dead_weight_g=210.0,
        volumetric_weight_g=128.0,
        billable_weight_g=210.0,
        expected_weight_slab="0-500g",
        billed_weight_slab="501-1000g",
        expected_shipping_ex_gst=65.0,
        billed_shipping_ex_gst=115.0,
        expected_commission_pct=12.0,
        billed_commission_pct=12.0,
        expected_commission_ex_gst=131.88,
        billed_commission_ex_gst=131.88,
        gst_rate_pct=18.0,
        total_expected_inc_gst=232.32,
        total_billed_inc_gst=291.32,
        total_overcharge_inr=59.0,
        audit_verdict="OVERCHARGED",
        missing_fields=[],
        verdict_reason="Billed 501-1000g instead of 0-500g.",
    )
    disc = DiscrepancyItem(
        discrepancy_id="disc-9003",
        audit_id="audit-1",
        reconciliation_id="rec-9003",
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
        math_breakdown={"expected_weight_slab": "0-500g", "billed_weight_slab": "501-1000g"},
    )
    return order, disc


def test_template_fallback_when_groq_unconfigured() -> None:
    """Verify deterministic template fallback preserves exact math and policy proof."""
    order, disc = _sample_weight_case()
    settings = Settings(groq_api_key="")
    draft = generate_complaint_draft(disc, order, settings)

    assert draft.generation_source == "template_fallback"
    assert draft.model_used == "deterministic_template"
    assert draft.policy_id == "FK-WT-01"
    assert "OI9003" in draft.ticket_body_en
    assert "59.00" in draft.ticket_body_en
    assert "210" in draft.explanation_hinglish
    assert len(draft.evidence_checklist) >= 3


def test_commission_template_fallback() -> None:
    """Verify Commission discrepancy builds FK-COM-01 formal draft cleanly."""
    order, disc = _sample_weight_case()
    comm_order = order.model_copy(
        update={
            "category": "home_kitchen",
            "expected_commission_pct": 11.0,
            "billed_commission_pct": 16.0,
            "expected_commission_ex_gst": 132.0,
            "billed_commission_ex_gst": 192.0,
        }
    )
    comm_disc = disc.model_copy(
        update={
            "discrepancy_type": "COMMISSION_OVERCHARGE",
            "policy_id": "FK-COM-01",
            "expected_amount_inr": 155.76,
            "billed_amount_inr": 226.56,
            "overcharge_amount_inr": 70.8,
            "claim_window_days": 30,
            "claim_start_event": "Settlement Cycle Date",
        }
    )
    draft = generate_complaint_draft(comm_disc, comm_order, Settings(groq_api_key=""))
    assert draft.policy_id == "FK-COM-01"
    assert "70.80" in draft.ticket_body_en
    assert "11.0%" in draft.explanation_hinglish


def test_groq_primary_fallback_on_429_and_custom_prompt_addon(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify model fallback chain on 429 error and custom hackathon prompt injection."""
    order, disc = _sample_weight_case()
    seen_calls: list[tuple[str, str]] = []

    class FakeCompletions:
        def create(self, **kwargs: object) -> SimpleNamespace:
            model = str(kwargs["model"])
            messages = kwargs["messages"]
            assert isinstance(messages, list)
            seen_calls.append((model, str(messages[0]["content"])))
            if model == "openai/gpt-oss-20b":
                raise RuntimeError("429 Too Many Requests")
            payload = {
                "ticket_subject": "Weight Discrepancy Review - OI9003",
                "ticket_body_en": "Dear Flipkart Seller Support, please review OI9003 (₹59.00).",
                "explanation_hinglish": "OI9003 par ₹59.00 extra kata hai, 1 din bacha hai.",
                "explanation_en": "OI9003 shows an estimated ₹59.00 overcharge with 1 day left.",
            }
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload)))]
            )

    class FakeGroq:
        def __init__(self, api_key: str, timeout: float) -> None:
            self.chat = SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setattr("app.services.draft_generator.Groq", FakeGroq)
    settings = Settings(
        groq_api_key="gsk_fake_test_key",
        groq_primary_model="openai/gpt-oss-20b",
        groq_fallback_model="qwen/qwen3.8-27b",
        groq_custom_prompt_addon="Hackathon Tag: FinTechTrack2026",
    )
    draft = generate_complaint_draft(disc, order, settings)

    assert draft.generation_source == "groq_llm"
    assert draft.model_used == "qwen/qwen3.8-27b"
    assert [c[0] for c in seen_calls] == ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"]
    assert "FinTechTrack2026" in seen_calls[0][1]


def test_malformed_llm_json_falls_back_safely(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify invalid LLM JSON falls back to template without crashing."""
    order, disc = _sample_weight_case()

    class BadCompletions:
        def create(self, **kwargs: object) -> SimpleNamespace:
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content="not json!"))]
            )

    class FakeGroq:
        def __init__(self, api_key: str, timeout: float) -> None:
            self.chat = SimpleNamespace(completions=BadCompletions())

    monkeypatch.setattr("app.services.draft_generator.Groq", FakeGroq)
    settings = Settings(groq_api_key="gsk_fake_test_key")
    draft = generate_complaint_draft(disc, order, settings)

    assert draft.generation_source == "template_fallback"
    assert draft.model_used == "deterministic_template"
