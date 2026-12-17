"""SQLite connection management and schema initialization."""

import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

SCHEMA_DDL = """
CREATE TABLE IF NOT EXISTS audit_runs (
    audit_id TEXT PRIMARY KEY,
    source_type TEXT NOT NULL,
    filename TEXT NOT NULL,
    seller_tier TEXT NOT NULL,
    reference_date TEXT NOT NULL,
    total_orders INTEGER NOT NULL,
    overcharged_orders INTEGER NOT NULL,
    volumetric_verified_orders INTEGER NOT NULL,
    urgent_claims_count INTEGER NOT NULL,
    total_recoverable_inr REAL NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_reconciliations (
    id TEXT PRIMARY KEY,
    audit_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    order_item_id TEXT NOT NULL,
    sku TEXT NOT NULL,
    product_title TEXT NOT NULL,
    category TEXT NOT NULL,
    fulfillment_type TEXT NOT NULL,
    zone TEXT NOT NULL,
    order_date TEXT NOT NULL,
    settlement_date TEXT NOT NULL,
    selling_price_inr REAL NOT NULL,
    dead_weight_g REAL NOT NULL,
    volumetric_weight_g REAL NOT NULL,
    billable_weight_g REAL NOT NULL,
    expected_weight_slab TEXT NOT NULL,
    billed_weight_slab TEXT NOT NULL,
    expected_shipping_ex_gst REAL NOT NULL,
    billed_shipping_ex_gst REAL NOT NULL,
    expected_commission_pct REAL NOT NULL,
    billed_commission_pct REAL NOT NULL,
    expected_commission_ex_gst REAL NOT NULL,
    billed_commission_ex_gst REAL NOT NULL,
    gst_rate_pct REAL NOT NULL,
    total_expected_inc_gst REAL NOT NULL,
    total_billed_inc_gst REAL NOT NULL,
    total_overcharge_inr REAL NOT NULL,
    audit_verdict TEXT NOT NULL,
    missing_fields_json TEXT NOT NULL DEFAULT '[]',
    verdict_reason TEXT NOT NULL,
    FOREIGN KEY (audit_id) REFERENCES audit_runs(audit_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS discrepancies (
    discrepancy_id TEXT PRIMARY KEY,
    audit_id TEXT NOT NULL,
    reconciliation_id TEXT NOT NULL,
    order_item_id TEXT NOT NULL,
    sku TEXT NOT NULL,
    discrepancy_type TEXT NOT NULL,
    expected_amount_inr REAL NOT NULL,
    billed_amount_inr REAL NOT NULL,
    overcharge_amount_inr REAL NOT NULL,
    claim_window_days INTEGER NOT NULL,
    claim_start_event TEXT NOT NULL,
    claim_deadline_date TEXT NOT NULL,
    days_remaining INTEGER NOT NULL,
    urgency_level TEXT NOT NULL,
    eligibility_status TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    checked_evidence_json TEXT NOT NULL DEFAULT '[]',
    missing_fields_json TEXT NOT NULL DEFAULT '[]',
    policy_id TEXT NOT NULL,
    math_breakdown_json TEXT NOT NULL DEFAULT '{}',
    FOREIGN KEY (audit_id) REFERENCES audit_runs(audit_id) ON DELETE CASCADE,
    FOREIGN KEY (reconciliation_id) REFERENCES order_reconciliations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS complaint_drafts (
    draft_id TEXT PRIMARY KEY,
    discrepancy_id TEXT NOT NULL UNIQUE,
    policy_id TEXT NOT NULL,
    policy_title TEXT NOT NULL,
    policy_source_url TEXT NOT NULL,
    claim_start_event TEXT NOT NULL,
    policy_excerpt TEXT NOT NULL,
    ticket_subject TEXT NOT NULL,
    ticket_body_en TEXT NOT NULL,
    explanation_hinglish TEXT NOT NULL,
    explanation_en TEXT NOT NULL,
    evidence_checklist_json TEXT NOT NULL,
    generation_source TEXT NOT NULL,
    model_used TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (discrepancy_id) REFERENCES discrepancies(discrepancy_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_orders_audit_id ON order_reconciliations(audit_id);
CREATE INDEX IF NOT EXISTS idx_disc_audit_id ON discrepancies(audit_id);
CREATE INDEX IF NOT EXISTS idx_disc_order_item_id ON discrepancies(order_item_id);
"""


@contextmanager
def get_connection(db_path: Path) -> Generator[sqlite3.Connection, None, None]:
    """Yield a SQLite connection with foreign keys enabled and row dict access."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path) -> None:
    """Create all SQLite tables and indexes if they do not exist."""
    with get_connection(db_path) as conn:
        conn.executescript(SCHEMA_DDL)
