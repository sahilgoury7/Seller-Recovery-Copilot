"""Metadata-filtered pure-Python BM25 retriever over Flipkart Seller policies."""

import json
import math
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel

from app.models.schemas import DiscrepancyItem, DiscrepancyType, EvidenceChecklistItem

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
PolicyCategory = Literal["WEIGHT_OVERCHARGE", "COMMISSION_OVERCHARGE", "GENERAL_TAX"]


class PolicyClause(BaseModel):
    """Structured Flipkart Seller policy rule loaded from flipkart_policies.json."""

    policy_id: str
    marketplace: str
    fulfillment_type: str
    discrepancy_type: PolicyCategory
    title: str
    claim_window_days: int
    claim_start_event: str
    source_url: str
    navigation_path: str
    keywords: list[str]
    rule_text: str
    required_evidence: list[EvidenceChecklistItem]


@lru_cache(maxsize=1)
def load_policies() -> list[PolicyClause]:
    """Load and validate static Flipkart policy clauses."""
    raw = json.loads((DATA_DIR / "flipkart_policies.json").read_text(encoding="utf-8"))
    return [PolicyClause(**entry) for entry in raw]


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def _policy_tokens(policy: PolicyClause) -> list[str]:
    combined = " ".join(
        [
            policy.policy_id,
            policy.title,
            policy.title,
            " ".join(policy.keywords),
            policy.rule_text,
        ]
    )
    return _tokenize(combined)


def _compute_bm25_scores(
    query_tokens: list[str],
    docs_tokens: list[list[str]],
    k1: float = 1.5,
    b: float = 0.75,
) -> list[float]:
    """Compute Okapi BM25 scores for candidate policy documents."""
    n_docs = len(docs_tokens)
    if n_docs == 0:
        return []

    avg_dl = sum(len(doc) for doc in docs_tokens) / float(n_docs)
    if avg_dl == 0:
        return [0.0] * n_docs

    doc_freqs: Counter[str] = Counter()
    for doc in docs_tokens:
        for term in set(doc):
            doc_freqs[term] += 1

    scores: list[float] = []
    for doc in docs_tokens:
        tf = Counter(doc)
        doc_len = len(doc)
        score = 0.0
        for q_term in query_tokens:
            freq = tf.get(q_term, 0)
            if freq == 0:
                continue
            df = doc_freqs.get(q_term, 0)
            idf = math.log(1.0 + (n_docs - df + 0.5) / (df + 0.5))
            denom = freq + k1 * (1.0 - b + b * (doc_len / avg_dl))
            score += idf * ((freq * (k1 + 1.0)) / denom)
        scores.append(score)
    return scores


def retrieve_policies(
    discrepancy_type: PolicyCategory,
    query: str,
    marketplace: str = "flipkart",
    fulfillment_type: str = "non_fbf",
    top_k: int = 2,
) -> list[PolicyClause]:
    """Filter policies by strict metadata and rank matches using BM25."""
    candidates = [
        p
        for p in load_policies()
        if p.marketplace == marketplace
        and p.fulfillment_type == fulfillment_type
        and p.discrepancy_type == discrepancy_type
    ]
    if not candidates:
        return []

    query_tokens = _tokenize(query)
    if not query_tokens:
        return candidates[:top_k]

    docs_tokens = [_policy_tokens(p) for p in candidates]
    scores = _compute_bm25_scores(query_tokens, docs_tokens)

    ranked = sorted(
        zip(candidates, scores, strict=True),
        key=lambda item: item[1],
        reverse=True,
    )
    return [policy for policy, _ in ranked[:top_k]]


def retrieve_primary_policy_for_discrepancy(
    discrepancy: DiscrepancyItem,
    extra_context: str = "",
) -> PolicyClause:
    """Retrieve the best-matching Flipkart policy proof for a flagged discrepancy."""
    d_type: DiscrepancyType = discrepancy.discrepancy_type
    if d_type == "WEIGHT_OVERCHARGE":
        query = (
            f"weight slab shipping fee overcharge dead weight discrepancy "
            f"500g {discrepancy.math_breakdown.get('expected_weight_slab', '')} "
            f"{extra_context}"
        )
    else:
        query = (
            f"category referral commission rate card percentage overcharge "
            f"{discrepancy.math_breakdown.get('category', '')} {extra_context}"
        )

    matches = retrieve_policies(discrepancy_type=d_type, query=query, top_k=2)
    for match in matches:
        if match.policy_id == discrepancy.policy_id:
            return match
    if matches:
        return matches[0]
    raise ValueError(f"No policy found for discrepancy_type={d_type}")


def get_gst_context_policy() -> PolicyClause | None:
    """Return the 18% GST marketplace fee rule for explanation context."""
    matches = retrieve_policies(
        discrepancy_type="GENERAL_TAX",
        query="18% gst marketplace service fees",
        top_k=1,
    )
    return matches[0] if matches else None
