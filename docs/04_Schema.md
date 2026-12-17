# 04 — Data Schema, Validation & Sample Data

**Project:** Seller Recovery Copilot  
**Version:** 1.0  
**Date:** 2026-12-17  
**Storage:** SQLite (`sqlite3`) + Static JSON Knowledge Bases

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    AUDIT_RUNS ||--o{ ORDER_RECONCILIATIONS : "contains"
    ORDER_RECONCILIATIONS ||--o{ DISCREPANCIES : "flags"
    DISCREPANCIES ||--o| COMPLAINT_DRAFTS : "has_draft"

    AUDIT_RUNS {
        string audit_id PK
        string source_type
        string filename
        string seller_tier
        string reference_date
        integer total_orders
        integer overcharged_orders
        integer volumetric_verified_orders
        integer urgent_claims_count
        float total_recoverable_inr
        string created_at
    }

    ORDER_RECONCILIATIONS {
        string id PK
        string audit_id FK
        string order_id
        string order_item_id
        string sku
        string product_title
        string category
        string fulfillment_type
        string zone
        string order_date
        string settlement_date
        float selling_price_inr
        float dead_weight_g
        float volumetric_weight_g
        float billable_weight_g
        string expected_weight_slab
        string billed_weight_slab
        float expected_shipping_ex_gst
        float billed_shipping_ex_gst
        float expected_commission_pct
        float billed_commission_pct
        float expected_commission_ex_gst
        float billed_commission_ex_gst
        float gst_rate_pct
        float total_expected_inc_gst
        float total_billed_inc_gst
        float total_overcharge_inr
        string audit_verdict
        string missing_fields_json
        string verdict_reason
    }

    DISCREPANCIES {
        string discrepancy_id PK
        string audit_id FK
        string reconciliation_id FK
        string order_item_id
        string sku
        string discrepancy_type
        float expected_amount_inr
        float billed_amount_inr
        float overcharge_amount_inr
        integer claim_window_days
        string claim_start_event
        string claim_deadline_date
        integer days_remaining
        string urgency_level
        string eligibility_status
        string status
        string checked_evidence_json
        string missing_fields_json
        string policy_id
        string math_breakdown_json
    }

    COMPLAINT_DRAFTS {
        string draft_id PK
        string discrepancy_id FK
        string policy_id
        string policy_title
        string policy_source_url
        string claim_start_event
        string policy_excerpt
        string ticket_subject
        string ticket_body_en
        string explanation_hinglish
        string explanation_en
        string evidence_checklist_json
        string generation_source
        string model_used
        string created_at
    }
```

---

## 2. Core Data Models & Field Specifications

### 2.1 `AuditRun` (Table: `audit_runs`)
| Field | Type | Constraints / Validation | Description |
| :--- | :--- | :--- | :--- |
| `audit_id` | `string (UUID)` | Primary Key, non-empty | Unique ID for the audit session |
| `source_type` | `enum` | `"sample"` \| `"upload"` | Whether triggered by demo dataset or user upload |
| `filename` | `string` | Max 200 chars | Uploaded CSV/XLSX filename or `"flipkart_demo_store.csv"` |
| `seller_tier` | `enum` | `"bronze"` \| `"silver"` \| `"gold"` \| `"platinum"` | Flipkart seller tier used for rate card lookup |
| `reference_date` | `string (YYYY-MM-DD)` | Valid ISO date | Anchor date used for deadline countdown calculation |
| `total_orders` | `integer` | `>= 0` | Total order items processed |
| `overcharged_orders` | `integer` | `>= 0` | Unique orders with at least one actionable/expired discrepancy |
| `volumetric_verified_orders` | `integer` | `>= 0` | Orders where volumetric weight > dead weight & Flipkart billed correctly (false-positive guard) |
| `urgent_claims_count` | `integer` | `>= 0` | Discrepancies with `urgency_level == "CRITICAL"` (`0 <= days_remaining <= 3`) |
| `total_recoverable_inr` | `float` | `>= 0.0`, rounded 2 decimals | Sum of `overcharge_amount_inr` across non-expired discrepancies |
| `created_at` | `string (ISO-8601)` | UTC timestamp | Audit creation timestamp |

### 2.2 `OrderReconciliation` (Table: `order_reconciliations`)
| Field | Type | Constraints / Validation | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string (UUID)` | Primary Key | Row ID |
| `audit_id` | `string` | FK → `audit_runs.audit_id` | Parent audit |
| `order_id` | `string` | Non-empty | Flipkart Order ID (e.g., `OD432100001`) |
| `order_item_id` | `string` | Non-empty | Unique Flipkart Order Item ID (e.g., `OI990101`) |
| `sku` | `string` | Non-empty | Seller SKU code |
| `product_title` | `string` | Max 200 chars | Product name for UI readability |
| `category` | `string` | Must exist in rate card or map to `"general_merchandise"` | Product category for commission lookup |
| `fulfillment_type` | `enum` | `"non_fbf"` \| `"fbf"` (default `"non_fbf"`) | Fulfillment mode |
| `zone` | `enum` | `"local"` \| `"zonal"` \| `"national"` | Delivery distance zone |
| `order_date` | `string (YYYY-MM-DD)` | Valid ISO date | Order dispatch/billing date |
| `settlement_date` | `string (YYYY-MM-DD)` | Valid ISO date `>= order_date` | Settlement payout cycle date |
| `selling_price_inr` | `float` | `> 0` | Item selling price |
| `dead_weight_g` | `float` | `> 0` | Physical dead weight in grams |
| `volumetric_weight_g` | `float` | `>= 0` | `(length_cm * breadth_cm * height_cm / 5000) * 1000` |
| `billable_weight_g` | `float` | `max(dead_weight_g, volumetric_weight_g)` | Authoritative chargeable weight |
| `expected_weight_slab` | `string` | e.g., `"0-500g"`, `"501-1000g"` | Computed slab from `billable_weight_g` |
| `billed_weight_slab` | `string` | e.g., `"501-1000g"` | Inferred/reported slab from Flipkart settlement |
| `expected_shipping_ex_gst` | `float` | `>= 0` | Rate card fee before 18% GST |
| `billed_shipping_ex_gst` | `float` | `>= 0` | Actual shipping fee deducted before GST |
| `expected_commission_pct` | `float` | `0..50` | Rate card commission % for category |
| `billed_commission_pct` | `float` | `0..100` | Effective `(billed_commission_ex_gst / selling_price_inr) * 100` |
| `expected_commission_ex_gst` | `float` | `>= 0` | `selling_price_inr * expected_commission_pct / 100` |
| `billed_commission_ex_gst` | `float` | `>= 0` | Actual commission fee deducted before GST |
| `gst_rate_pct` | `float` | Default `18.0` | GST applied on marketplace fees |
| `total_expected_inc_gst` | `float` | `(expected_shipping + expected_commission) * 1.18` | Expected total audited fees incl. 18% GST |
| `total_billed_inc_gst` | `float` | `(billed_shipping + billed_commission) * 1.18` | Actual total audited fees incl. 18% GST |
| `total_overcharge_inr` | `float` | `>= 0` | Positive variance above `₹1.00` tolerance |
| `audit_verdict` | `enum` | `"OVERCHARGED"` \| `"CLEAN"` \| `"VOLUMETRIC_VERIFIED"` \| `"INSUFFICIENT_EVIDENCE"` | High-level verdict per order |
| `missing_fields_json` | `string (JSON array)` | Default `"[]"` | Missing input fields (e.g. `["dead_weight_g"]`) when `INSUFFICIENT_EVIDENCE` |
| `verdict_reason` | `string` | Plain explanation | Explains why order passed, failed, or lacks data |

### 2.3 `Discrepancy` (Table: `discrepancies`)
One `OrderReconciliation` with `OVERCHARGED` verdict generates 1 `Discrepancy` per overcharge category (`WEIGHT_OVERCHARGE` and/or `COMMISSION_OVERCHARGE`). Orders marked `INSUFFICIENT_EVIDENCE` stay on `order_reconciliations` (with `missing_fields_json`) and appear in the UI Audit Table (`Needs Weight Data`) with `₹0.00` recoverable until missing weights are supplied.

| Field | Type | Constraints / Validation | Description |
| :--- | :--- | :--- | :--- |
| `discrepancy_id` | `string (UUID)` | Primary Key | Unique ID for API actions (`/draft`, `/status`) |
| `audit_id` | `string` | FK → `audit_runs.audit_id` | Parent audit |
| `reconciliation_id` | `string` | FK → `order_reconciliations.id` | Parent order row |
| `order_item_id` | `string` | Indexed | Flipkart Order Item ID |
| `sku` | `string` | Non-empty | SKU code |
| `discrepancy_type` | `enum` | `"WEIGHT_OVERCHARGE"` \| `"COMMISSION_OVERCHARGE"` | Issue category |
| `expected_amount_inr` | `float` | `>= 0` | Expected fee **including 18% GST** for this fee component |
| `billed_amount_inr` | `float` | `>= 0` | Billed fee **including 18% GST** for this fee component |
| `overcharge_amount_inr` | `float` | `> 1.00` | `billed_amount_inr - expected_amount_inr` (recoverable claim) |
| `claim_window_days` | `integer` | `14` (Weight) or `30` (Commission) | Flipkart policy window in days |
| `claim_start_event` | `string` | e.g., `"Order Delivery / Billing Date"` \| `"Settlement Cycle Date"` | Policy event that starts the claim clock |
| `claim_deadline_date` | `string (YYYY-MM-DD)` | `anchor_date + claim_window_days` | Last valid date to raise dispute |
| `days_remaining` | `integer` | `(claim_deadline_date - reference_date).days` | Can be negative if expired |
| `urgency_level` | `enum` | `"CRITICAL"` \| `"WARNING"` \| `"SAFE"` \| `"EXPIRED"` | `EXPIRED` (<0), `CRITICAL` (0–3), `WARNING` (4–7), `SAFE` (>7) |
| `eligibility_status` | `enum` | `"VERIFIED_ELIGIBLE"` \| `"POTENTIALLY_RECOVERABLE"` \| `"INSUFFICIENT_EVIDENCE"` \| `"EXPIRED"` | Conservative eligibility classification (never guarantees approval) |
| `status` | `enum` | `"OPEN"` \| `"READY_TO_FILE"` \| `"FILED"` \| `"DISMISSED"` | Default `"OPEN"` |
| `checked_evidence_json` | `string (JSON array)` | Default `"[]"` | Checked proof keys saved by seller |
| `missing_fields_json` | `string (JSON array)` | Default `"[]"` | Missing input/evidence fields if `INSUFFICIENT_EVIDENCE` |
| `policy_id` | `string` | e.g., `"FK-WT-01"`, `"FK-COM-01"` | Primary matched policy ID |
| `math_breakdown_json` | `string (JSON object)` | Structured numbers | Exact pre-GST, GST, weight/slab details for UI & LLM |

### 2.4 `ComplaintDraft` (Table: `complaint_drafts`)
| Field | Type | Constraints / Validation | Description |
| :--- | :--- | :--- | :--- |
| `draft_id` | `string (UUID)` | Primary Key | Draft ID |
| `discrepancy_id` | `string` | Unique FK → `discrepancies.discrepancy_id` | Cached 1-to-1 per discrepancy |
| `policy_id` | `string` | Non-empty | Retrieved Flipkart Policy ID |
| `policy_title` | `string` | Non-empty | Official section/clause title |
| `policy_source_url` | `string` | Valid URL | Official Flipkart Seller Hub / Learning reference link |
| `claim_start_event` | `string` | Non-empty | Event starting the claim deadline clock |
| `policy_excerpt` | `string` | Non-empty | Verbatim/curated policy excerpt shown as proof |
| `ticket_subject` | `string` | Non-empty | Formal English Seller Hub ticket subject |
| `ticket_body_en` | `string` | Non-empty | Formal English complaint draft with exact numbers |
| `explanation_hinglish` | `string` | Non-empty | Clear Hinglish explanation for the small seller |
| `explanation_en` | `string` | Non-empty | Clear English explanation (used when toggle is English) |
| `evidence_checklist_json` | `string (JSON array)` | Non-empty array of `{ id, label, required }` | Proof items needed before submission |
| `generation_source` | `enum` | `"groq_llm"` \| `"template_fallback"` | Transparency badge for judges & users |
| `model_used` | `string` | e.g., `"openai/gpt-oss-20b"` or `"deterministic_template"` | Model identifier used |
| `created_at` | `string (ISO-8601)` | UTC timestamp | Timestamp |

---

## 3. Static Knowledge Bases (`backend/app/data/`)

### 3.1 `flipkart_rate_card.json` Structure
- **Seller Tier Discounts / Base Shipping Slabs (`ex-GST INR`, Non-FBF Standard):**
  - Slabs: `0-500g`, `501-1000g`, `1001-1500g`, `1501-2000g`, plus `+500g` increment rate above 2,000g.
  - Zones: `local`, `zonal`, `national`.
  - Tiers: `bronze` (base), `silver`, `gold`, `platinum`.
- **Category Commission % Table:**
  - `mobile_accessories`: `12.0%`
  - `fashion_apparel`: `14.0%`
  - `home_kitchen`: `11.0%`
  - `beauty_personal_care`: `10.0%`
  - `books_stationery`: `6.0%`
  - `electronics_small`: `9.0%`
  - `general_merchandise`: `12.0%` (fallback)

### 3.2 `flipkart_policies.json` Structure
Each record contains:
- `policy_id`: e.g., `FK-WT-01`, `FK-WT-02`, `FK-COM-01`, `FK-GST-01`
- `marketplace`: `"flipkart"`
- `fulfillment_type`: `"non_fbf"`
- `discrepancy_type`: `"WEIGHT_OVERCHARGE"` | `"COMMISSION_OVERCHARGE"` | `"GENERAL_TAX"`
- `title`: Policy section name
- `claim_window_days`: `14` or `30`
- `claim_start_event`: `"Order Delivery / Billing Date"` or `"Settlement Cycle Date"`
- `source_url`: Official Flipkart Seller Hub / Learning Hub URL
- `navigation_path`: Where in Flipkart Seller Hub to file (`Orders > Settlements / Weight Details` or `Help > Contact Seller Support > Finances / Commission Queries`)
- `rule_text`: Concise official policy summary (covering dead vs. volumetric `(L*B*H)/5000`, 500g slab progression, 18% GST on marketplace fees, and claim window)
- `required_evidence`: Default evidence checklist items (`{ id, label, required }`)

---

## 4. Input Validation Rules

### 4.1 Accepted Upload Columns (Case- & Underscore-Insensitive via Alias Map)
- **Settlement File (`settlement_file`, required, `.csv` or `.xlsx`, ≤5 MB, ≤5,000 rows):**
  - Required canonical fields (with alias support):
    - `order_id` (`Order ID`, `orderId`)
    - `order_item_id` (`Order Item ID`, `OrderItemId`)
    - `sku` (`SKU`, `Seller SKU`)
    - `zone` (`Zone`, `Shipping Zone`, `Delivery Zone` → normalized to `local`/`zonal`/`national`)
    - `order_date` (`Order Date`, `Dispatch Date`)
    - `selling_price_inr` (`Selling Price`, `Sale Amount`, `Item Price`)
    - `billed_shipping_ex_gst` (`Shipping Fee`, `Billed Shipping Fee`, `Logistics Fee`)
    - `billed_commission_ex_gst` (`Commission Fee`, `Referral Fee`, `Marketplace Fee`)
  - Optional columns (used if `sku_catalog_file` is omitted or merged):
    - `settlement_date`, `product_title`, `category`, `dead_weight_g`, `length_cm`, `breadth_cm`, `height_cm`, `billed_weight_slab`, `gst_on_fees_inr`
- **SKU Catalog File (`sku_catalog_file`, optional, `.csv` or `.xlsx`):**
  - Joined by `sku` (trimmed uppercase match): `sku`, `product_title`, `category`, `dead_weight_g`, `length_cm`, `breadth_cm`, `height_cm`.
  - If an order SKU has missing dimensions, `volumetric_weight_g` defaults to `0.0` (uses `dead_weight_g`); if `dead_weight_g` is missing or `<= 0` in both files, that specific row is flagged `audit_verdict = "INSUFFICIENT_EVIDENCE"` (with `missing_fields = ["dead_weight_g"]`) rather than crashing the upload or inventing a fake weight.

### 4.2 Deterministic Calculation Formulas
1. **Volumetric Weight (grams):**
   $$\text{volumetric\_weight\_g} = \frac{\text{length\_cm} \times \text{breadth\_cm} \times \text{height\_cm}}{5000} \times 1000$$
2. **Billable Weight:** `max(dead_weight_g, volumetric_weight_g)`
3. **GST Separation & Tolerance:**
   - All comparisons normalize to **ex-GST** first for slab/rate accuracy, then multiply overcharge by `(1 + 0.18)` to compute **Total Overcharge Including 18% GST** (the actual bank payout loss).
   - **Noise Tolerance (`₹1.00`):** Overcharge `< ₹1.00` is treated as `CLEAN` (avoids false positives from paise rounding).
4. **Volumetric False-Positive Guard:**
   - If `volumetric_weight_g > dead_weight_g` AND `expected_weight_slab == billed_weight_slab` AND `overcharge <= ₹1.00`, `audit_verdict = "VOLUMETRIC_VERIFIED"`.
5. **Deadline Calculation:**
   - `WEIGHT_OVERCHARGE`: `claim_deadline_date = settlement_date + 14 days` (anchor = `settlement_date` if present else `order_date`).
   - `COMMISSION_OVERCHARGE`: `claim_deadline_date = settlement_date + 30 days`.
   - `days_remaining = (claim_deadline_date - reference_date).days`
   - Urgency mapping: `< 0` → `EXPIRED`; `0..3` → `CRITICAL`; `4..7` → `WARNING`; `> 7` → `SAFE`.

---

## 5. Built-In Sample Dataset Scenario (`sample_settlement.csv`, 12 Orders)

Anchored around `reference_date = "2026-12-17"` (defaulting to current demo day so countdowns stay live & crisp):
1. **3 × Weight Slab Overcharges (Urgent / Actionable):**
   - e.g., `OI9001`: Cotton Kurti (`dead: 320g`, `box: 24×18×4 cm` → `vol: 345.6g`, slab `0-500g`, Zonal), billed `501-1000g` slab → `CRITICAL (2 days left)`.
   - `OI9002`: Stainless Bottle (`dead: 440g`, `vol: 420g`, slab `0-500g`, National), billed `1001-1500g` slab → `WARNING (5 days left)`.
   - `OI9003`: Phone Stand (`dead: 210g`, `vol: 250g`, slab `0-500g`, National), billed `501-1000g` slab → `CRITICAL (1 day left)`.
2. **2 × Commission % Overcharges:**
   - e.g., `OI9004`: Kitchen Chopper (`category: home_kitchen` @ `11%`, ₹1,200 price), billed `16%` → `WARNING (6 days left)`.
   - `OI9005`: Cotton Bedsheet (`category: home_kitchen` @ `11%`, ₹1,500 price), billed `15%` → `SAFE (19 days left)`.
3. **1 × Compound Overcharge (Weight + Commission):**
   - `OI9006`: Skincare Serum Set billed on both inflated weight slab & wrong commission %.
4. **2 × Legitimate Volumetric Weight Orders (`VOLUMETRIC_VERIFIED` — False-Positive Guard Demo!):**
   - e.g., `OI9007`: Teddy Cushion (`dead: 350g`, `box: 35×25×20 cm` → `vol: 3,500g` = `3.5kg` slab). Flipkart charged `3001-3500g` slab accurately → flagged `VOLUMETRIC_VERIFIED` (₹0 overcharge).
   - `OI9008`: Plastic Storage Basket (`dead: 480g`, `box: 30×22×15 cm` → `vol: 1,980g`). Charged `1501-2000g` slab → `VOLUMETRIC_VERIFIED`.
5. **1 × Expired Weight Claim (`EXPIRED`):**
   - `OI9009`: Weight overcharge from 24 days ago (`-10 days left`) → marked `EXPIRED`, excluded from `total_recoverable_inr` so recovery numbers stay honest!
6. **1 × Missing Weight Guard (`INSUFFICIENT_EVIDENCE`):**
   - `OI9010`: Handcrafted Table Lamp with blank `dead_weight_g` & dimensions → flagged `INSUFFICIENT_EVIDENCE` (`missing_fields: ["dead_weight_g"]`) with ₹0.00 added to recoverable total.
7. **2 × Clean Orders (`CLEAN`):**
   - `OI9011`, `OI9012`: Exact matching shipping & commission within ₹0.50 rounding.
