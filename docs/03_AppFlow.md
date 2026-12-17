# 03 — Application Flow & UI States

**Project:** Seller Recovery Copilot  
**Version:** 1.0  
**Date:** 2026-12-17  
**Design Goal:** Zero-friction single-workspace SaaS interface where a small seller (or judge) goes from upload/demo load to a copy-ready complaint draft in under 30 seconds.

---

## 1. Screens & Major UI Regions

The app uses a crisp **Light-first Fintech SaaS Shell** (with a persistent **Light / Dark mode** toggle) organized around a 3-zone desktop layout (`Sidebar` + `Main Workspace` + `Slide-Over Claim Copilot Drawer`):

1. **Compact Left Sidebar (`Sidebar`) & Top Header Bar (`TopNav`)**
   - **Sidebar (3 real views, zero dead links):** `Audit Overview`, `Upload & Demo`, `Filed Claims` (filters Overview to `FILED`), plus bottom `Light / Dark` theme switch.
   - **TopNav:** Dynamic brand title (`NEXT_PUBLIC_APP_NAME` via `lib/branding.ts`), indigo badge (`"Hisaab Python • Proof AI"`), global `Hinglish | English` segmented pill switch, `Recent Audits` dropdown, and live `Backend + Groq Live` status pill.
2. **Dedicated 2-Column Onboarding & Upload Screen (`UploadAuditView`)**
   - Shown automatically on first load when 0 saved audits exist (or anytime via `Upload & Demo`).
   - **Left Card (~60%) — Upload Audit:** Drag-drop `.csv` / `.xlsx` (`Max 5 MB` / `5,000 rows`), optional `SKU Weight & Dimensions` file, `Seller Tier` pill selector (`Bronze`, `Silver`, `Gold`, `Platinum`), `Reference Date` picker, and inline red validation banner on missing columns.
   - **Right Card (~40%) — Highlighted Instant Demo Card:** `"3-Min Hackathon Demo"` badge, 3 verification checkmarks, urgent `OI9003` callout, and prominent **`"Load Flipkart Demo Store"`** CTA.
   - **Bottom Strip:** Clickable `Recent Audits (SQLite)` pills showing filename, order count, recoverable `₹`, and urgent count.
3. **Claim Deadline Alert Banner (`DeadlineAlertBanner`)**
   - Prominent top alert strip displayed automatically on `Audit Overview` whenever any order has `CRITICAL` (`<= 3 days`), `WARNING` (`<= 7 days`), or `EXPIRED` claims.
   - Highlights nearest expiring claim (`Order Item ID`, exact deadline date, days left, and ₹ at risk) with a 1-click **"Filter Urgent"** button and **"Open Nearest Expiring Claim"** CTA.
4. **Recovery Overview Dashboard (`KpiGrid` + `FilterBar`)**
   - **4 Bento KPI Cards:**
     1. `Estimated Potential Recoverable (₹)` — Conservative sum of actionable overcharges (`CRITICAL + WARNING + SAFE`, excluding `EXPIRED` and `INSUFFICIENT_EVIDENCE`), paired with an advisory disclaimer (*"Marketplace approval not guaranteed; seller reviews & submits"*).
     2. `Urgent Claims (≤3 Days)` — Count + ₹ at risk + inline crimson progress bar showing expiring claims.
     3. `Actionable Discrepancies` — Count + inline horizontal stacked bar (`Weight` vs `Commission` split).
     4. `False-Positives Prevented` — Orders audited & verified as legitimate (`VOLUMETRIC_VERIFIED`), proving math accuracy.
   - **Filters & Actions:** Filter pills with live counts (`All`, `Overcharged`, `Urgent ≤3d`, `Volumetric Safe`, `Needs Weight`), Search by Order/SKU ID, and `"Export CSV"` button.
5. **Reconciliation Audit Table (`DiscrepancyTable`)**
   - Iterates `orders[]` joined with `discrepancies[]` so all 12 cases (including compound `OI9006`, `VOLUMETRIC_VERIFIED`, `INSUFFICIENT_EVIDENCE`, `EXPIRED`, `CLEAN`) render accurately.
   - Columns: `ORDER ID / SKU`, `DISCREPANCY` (amount + type / `Vol. Safe` shield / `Missing`), `WEIGHTS` (`dead → billed slab` / `Add data`), `SLA / DEADLINE`, `EVIDENCE` (`X/3 Docs` / `Verified` / `Missing`), and `ACTION` (`Viewing` highlight when open, `Open`, `Inspect`, or `View / Pack` for filed orders).
6. **Slide-Over Claim Copilot Drawer (`DraftDrawer`)**
   - **Compound-Order Switcher:** When an order has 2 discrepancies (`OI9006`), renders a 2-pill selector (`Weight Overcharge` | `Commission Overcharge`).
   - **Deadline Alert Header Card:** Shows exact `Claim Deadline Date`, `Days Remaining` countdown, `Claim Start Event`, and urgent alert state (`CRITICAL` / `WARNING` / `SAFE` / `EXPIRED`) right at the top of the drawer.
   - **Section A — Deterministic Math Proof (Python):** Side-by-side `Expected` vs `Billed` comparison cards (`Dead vs Volumetric Weight`, `Slab`, `ex-GST`) above a highlighted `Diff + 18% GST` summary bar (or missing-fields alert when `INSUFFICIENT_EVIDENCE`).
   - **Section B — Official Flipkart Policy Citation (RAG):** Policy ID, Clause Title, Claim Start Event (`Order Delivery / Billing` or `Settlement Cycle`), Claim Window (`14 Days` / `30 Days`), exact rule summary, and clickable full Seller Hub reference URL (`target="_blank"`).
   - **Section C — Seller Explanation (Hinglish / English toggle):** Plain-language breakdown of *why* the deduction looks wrong and what to check before raising a ticket.
   - **Section D — 1-Click Formal English Ticket Draft & Claim Pack:** Editable Subject + Body populated with exact `Order Item ID`, math proof, and policy citation, plus compact `"Copy Ticket"` (triggers dark-slate toast), `"Pack .txt"`, and `"Regenerate"` buttons.
   - **Section E — Interactive Evidence Checklist & Claim Status:** Checkboxes persisted via `PATCH /status` (auto-computing `VERIFIED_ELIGIBLE` when required items are checked), plus `"Mark Ready"` and `"Mark Filed"` buttons.

---

## 2. Navigation & User Journey Diagram

```mermaid
flowchart LR
    Landing["Workspace Home (UploadPanel + Demo CTA)"] -->|"Click Load Demo Store"| LoadingAudit["Running Pandas Reconciliation..."]
    Landing -->|"Upload CSV/XLSX + Run Audit"| LoadingAudit
    LoadingAudit -->|"200 OK (Discrepancies Found)"| Dashboard["Audit Dashboard (KPIs + Orders Table)"]
    LoadingAudit -->|"200 OK (0 Overcharges)"| AllClean["All Clean State (₹0 Overcharge + Math Verified)"]
    LoadingAudit -->|"400/422 Bad CSV"| UploadError["Inline Error Banner (Missing Columns Guide)"]

    Dashboard -->|"Click Filter / Search"| Dashboard
    Dashboard -->|"Click Export Claims CSV"| CsvDownload["Download recovery_claims.csv"]
    Dashboard -->|"Click Order Row / Open Copilot"| Drawer["Slide-Over Claim Copilot Drawer"]

    Drawer -->|"Auto-trigger POST /draft"| DraftLoading["Retrieving Policy + Drafting via Groq..."]
    DraftLoading -->|"200 OK (LLM or Template Fallback)"| DraftReady["Policy Proof + Hinglish Summary + Formal English Ticket"]
    DraftReady -->|"Click Copy Ticket"| CopiedState["Copied Toast + Ready to Paste in Seller Hub"]
    DraftReady -->|"Click Download Claim Pack"| PackDownload["Download claim_pack.txt"]
    DraftReady -->|"Toggle Evidence / Update Status"| PersistedState["PATCH /status Saved to SQLite"]
    PersistedState -->|"Close Drawer"| Dashboard
```

---

## 3. Core User Journeys

### Journey 1: 3-Minute Demo / New Seller Discovery
1. User opens `/` → sees concise hero + **"Load Flipkart Demo Store"** CTA and upload card.
2. Clicks **"Load Flipkart Demo Store"** → `POST /api/v1/audits/sample` returns in <1.5s.
3. Dashboard renders the prominent **Claim Deadline Alert Banner**, 4 KPI cards, and 12 audited Flipkart orders sorted with `CRITICAL` urgent claims on top.
4. User toggles `"Volumetric Verified (Safe)"` filter to inspect how `OI9007` (350g dead weight and large box dimensions `35 × 25 × 20 cm` = 3,500g volumetric) was **correctly** NOT flagged.
5. User switches back to `"Overcharged Only"` and clicks `"Open Copilot"` on `OI9003` (`CRITICAL • 1d left`) or `OI9001` (`CRITICAL • 2d left`).
6. Drawer slides open → displays Python math breakdown + Flipkart Policy `FK-WT-01` + Hinglish explanation + formal English ticket draft.
7. User ticks evidence items, clicks **"Copy Ticket"**, and clicks **"Mark Filed"** → table row updates immediately and persists in SQLite.

### Journey 2: Custom Seller Settlement Upload
1. Seller selects their Flipkart tier (`Bronze` / `Silver` / `Gold` / `Platinum`).
2. Drops `settlement_report.csv` (and optionally `sku_catalog.csv`) into the upload card.
3. Clicks **"Run Audit"** → `POST /api/v1/audits/upload` validates headers, executes deterministic reconciliation, saves audit to SQLite, and displays dashboard.

---

## 4. UI State Matrix (Loading, Empty, Success, Error)

| Area | Loading State | Empty State | Success State | Error State |
| :--- | :--- | :--- | :--- | :--- |
| **Workspace Initial / History** | Subtle skeleton bar while checking `GET /api/v1/audits` & `/health`. | Clean onboarding hero: *"Upload your Flipkart settlement CSV or launch our realistic demo store in 1 click."* | Restores latest audit or lets user start a new audit cleanly. | Non-blocking banner if backend offline: *"Backend API unreachable on port 8000 — start FastAPI server and retry."* |
| **Audit Execution (Sample / Upload)** | Button spinner + status steps: *"Parsing CSV → Checking Volumetric & GST → Computing Deadlines..."* + disabled double-submit. | **0 Overcharges Found:** Green celebratory summary card (*"Great news! All X orders match Flipkart's rate card within tolerance"*) while still allowing inspection of verified orders. | KPI cards animate in + discrepancy table sorted by `urgency_rank` (`CRITICAL` → `WARNING` → `SAFE` → `EXPIRED` → `CLEAN`). | Clear actionable inline alert: e.g. *"Missing required columns: `Shipping Fee`, `Order Item ID`. Download template or try Demo Store."* (HTTP 400/422). |
| **Table Filtering / Search** | Instant client-side filtering (no network lag). | *"No orders match filter X. Clear filters to view all Y audited orders."* with 1-click **"Reset Filters"** button. | Filtered count badge updates live (`Showing 5 of 12 orders`). | N/A (client-side filter over validated payload). |
| **Claim Copilot Drawer (`POST /draft`)** | Math & Policy proof render immediately from order/RAG data while Ticket Draft area shows 3-line skeleton + *"Drafting formal ticket with Groq..."* | If order is `CLEAN` or `EXPIRED`: Drawer shows Math Proof + informational status (*"No ticket needed — charge verified"* or *"Claim window expired — shown for historical visibility"*). | Renders formal English Subject/Body, Hinglish summary, Policy citation pill, and interactive checklist. If `generation_source === "template_fallback"`, displays subtle badge: *"Generated via Offline Safe Template (Groq limit/offline)"*. | If draft endpoint fails unexpectedly: preserves deterministic Math Proof & Policy Citation, displays retry button + local client fallback message so user is never stuck on a blank screen. |
| **Checklist / Status Save (`PATCH /status`)** | Optimistic checkbox toggle with subtle saving indicator. | Unchecked items show `0/4 proof items ready`. | Persists across page refresh; badge updates to `FILED` / `READY_TO_FILE`. | Reverts optimistic toggle and displays concise toast: *"Could not save status. Retry."* |
| **CSV Export** | Brief button loading state (`Exporting...`). | Disabled with tooltip if `0` actionable discrepancies exist. | Browser downloads `recovery_claims_<audit_id>.csv`. | Error toast if export call fails. |
