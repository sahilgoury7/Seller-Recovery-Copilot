# 01 — Product Requirements Document (PRD)

**Project:** Seller Recovery Copilot  
**Version:** 1.0 (Hackathon MVP)  
**Date:** 2026-12-17  
**Primary Marketplace:** Flipkart (Seller Hub — Non-FBF Standard Tier Focus)  
**Timeline:** 2–3 Days (Solo Build)

---

## 1. Problem Statement

Small and medium Indian online sellers operating on **Flipkart** process hundreds to thousands of orders per month across multiple product categories and shipping zones (Local, Zonal, National). In every settlement cycle, Flipkart deducts multiple fees per `Order Item ID`:
- **Shipping Fee** (based on the higher of Dead Weight vs. Volumetric Weight `(L × B × H) / 5000` across 500g weight slabs and Local/Zonal/National zones)
- **Commission (Referral) Fee** (% of selling price by product sub-category)
- **Fixed Fee**, **Collection Fee**, and **18% GST** on all marketplace fees

### Where Sellers Lose Money
1. **Silent Weight Slab Overcharges:** A 380g packed item (even after volumetric check) is billed at the 1kg or 1.5kg slab instead of the ≤500g slab, inflating shipping deductions by ₹25–₹110 per order.
2. **Commission % Mismatches:** Orders are occasionally billed under a higher-rate sub-category (e.g., 16% instead of 11%) or promo waivers are missed.
3. **Zero Time & Excel Friction:** Small sellers lack the time or technical fluency to reconcile multi-column settlement CSVs against SKU dimensions, category rate cards, and 18% GST separation—leading to **false alarms** or **unclaimed revenue leaks**.
4. **Missed Dispute Deadlines:** Flipkart enforces strict claim windows (e.g., **14 days** from delivery/billing for Weight Disputes; **30 days** for Settlement/Commission queries). By the time a seller notices an error at month-end, the window has expired.
5. **No Policy Proof or Ready Ticket:** Even when a seller spots a mismatch, they do not know which exact Flipkart Seller Policy clause backs their claim, what evidence is mandatory (e.g., parcel on weighing scale + visible shipping label + dimensions), or how to write a crisp formal ticket that Flipkart Seller Support will accept.

---

## 2. Target Users

| Persona | Profile | Pain Point | Needs |
| :--- | :--- | :--- | :--- |
| **Primary: Small Indian Marketplace Seller ("Ramesh / Priya")** | 100–1,500 orders/month on Flipkart; manages inventory & packing solo or with 1–2 staff; comfortable in Hindi/Hinglish and basic spreadsheets. | Loses ₹5,000–₹25,000/month in unnoticed shipping/commission overcharges; intimidated by dense English policy pages and complex CSVs. | Simple Hindi/Hinglish clarity on *why* money was cut, urgent deadline warnings, and a ready-to-paste formal English ticket with an evidence checklist. |
| **Secondary: E-Commerce Ops Accountant / Aggregator** | Manages 3–10 seller accounts; reconciles settlement CSVs monthly. | Manual VLOOKUPs break on volumetric weight and 18% GST calculations; drafting repetitive tickets takes hours. | Deterministic audit accuracy, zero false positives, and downloadable claim-ready CSV exports. |

---

## 3. Solution Overview

**Seller Recovery Copilot** is an AI-assisted financial reconciliation and claim-drafting web app built on one strict engineering rule:

> **"Hisaab Python karega; AI sirf rule dhoondhega aur complaint likhega."**

1. **Deterministic Audit Engine (Python + Pandas):** Reconciles Flipkart Settlement CSV/XLSX data against SKU dead/volumetric weights and Flipkart's Seller Tier rate card (separating 18% GST cleanly). Computes exact overcharges in INR with zero AI math hallucination.
2. **Claim Deadline Alert Engine:** Checks each discrepancy against Flipkart's policy window (14 days for Weight Disputes; 30 days for Commission Disputes) and flags `CRITICAL` (≤3 days left), `WARNING` (≤7 days left), `SAFE`, or `EXPIRED`.
3. **Metadata-Filtered Policy Proof (RAG):** Retrieves the exact Flipkart policy clause ID, section name, and official rule summary matching the marketplace, fulfillment type, and discrepancy type.
4. **1-Click Copilot Draft & Evidence Checklist (Groq LLM):** Generates a **formal English Seller Support ticket draft** (ready to copy into Flipkart Seller Hub), a **simple Hinglish explanation** so the seller understands every rupee, and an interactive **evidence checklist**. Final review and submission remain strictly with the seller.

---

## 4. Unique Selling Point (USP)

Existing reconciliation tools (such as eVanik or Ecommatrics) either target large enterprises with costly subscriptions or stop at showing a spreadsheet/report of *where* money was deducted.

**Seller Recovery Copilot closes the entire last-mile recovery loop in one place:**
`Deterministic Detection (with Volumetric + GST Guard) → Urgency Countdown → Exact Policy Citation → Formal English Ticket Draft + Hinglish Seller Explanation + Evidence Checklist` — at zero subscription cost for small sellers.

---

## 5. User Stories

1. **Instant Demo Exploration (Judge / New Seller):** As a first-time user or hackathon judge, I want to click **"Load Flipkart Demo Store"** so that within 3 seconds I see realistic settlement errors, volumetric-safe non-overcharges, urgent countdowns, and recoverable INR without preparing files first.
2. **Custom Settlement Upload:** As a Flipkart seller, I want to upload my Settlement CSV/XLSX and optional SKU Catalog CSV (selecting my Seller Tier: Bronze/Silver/Gold/Platinum) so the system audits my actual orders.
3. **Zero False-Positive Transparency:** As a seller or accountant, I want to see the full math breakdown (`Dead vs. Volumetric Weight`, `Expected Base Fee`, `18% GST`, `Billed Fee`, `Overcharge INR`) so I trust that legitimate volumetric upgrades are not falsely flagged.
4. **Deadline Prioritization:** As a busy seller, I want overcharged orders sorted by urgency (`CRITICAL` first) with a clear "Days Left" badge so I file expiring claims before losing eligibility.
5. **Policy Proof & Bilingual Copilot:** As a seller who prefers Hinglish, I want to click **"Generate Claim Draft"** on any disputed order to read *why* it's wrong in simple Hinglish, verify the cited Flipkart policy rule, tick off required photo/invoice proof, and copy a formal English complaint draft in 1 click.
6. **Claim Tracking & Export:** As a seller, I want to mark claims as `Filed` or `Ready to File` and export an actionable recovery CSV for my records.

---

## 6. Feature Prioritization (MoSCoW)

### MUST Have (Core Demo — Built First)
- **M1:** 1-Click built-in Flipkart realistic sample dataset (covering Weight Overcharge, Commission Overcharge, Legitimate Volumetric Weight non-overcharge, Critical ≤3-day deadline, Expired claim, and Clean orders).
- **M2:** CSV / XLSX upload for Flipkart Settlement Report + optional SKU Weight/Dimension Catalog (with validation & helpful error messages).
- **M3:** Deterministic Pandas Reconciliation Engine:
  - Volumetric weight guard: `max(dead_weight_g, (L * B * H / 5000) * 1000)`
  - Missing-data guard: rows lacking weight/dimensions in both Settlement and SKU Catalog are flagged `INSUFFICIENT_EVIDENCE` (never silently guessed)
  - Flipkart slab matching (`<=500g`, `501-1000g`, `1001-1500g`, `1501-2000g`, `+500g` increments) across `Local`, `Zonal`, `National` zones and Seller Tiers (`bronze`, `silver`, `gold`, `platinum`)
  - Commission % verification by category
  - 18% GST separation (comparing base pre-GST fees and computing total payout impact cleanly)
- **M4:** Claim Deadline Countdown Engine (14 days Weight Dispute from delivery/billing event; 30 days Commission Dispute from settlement event) with eligibility & urgency states (`VERIFIED_ELIGIBLE`, `POTENTIALLY_RECOVERABLE`, `INSUFFICIENT_EVIDENCE`, `EXPIRED` + `CRITICAL`/`WARNING`/`SAFE`).
- **M5:** Metadata-filtered Policy Knowledge Base Retriever (exact Policy ID, section title, claim start event, rule excerpt, and official Seller Hub reference URL).
- **M6:** Groq LLM Complaint Copilot generating:
  - Formal English Seller Support Ticket Draft (Subject + Body with exact Order Item ID, math breakdown, and policy citation — never guaranteeing payout)
  - Plain-language Hindi/Hinglish Seller Explanation
  - Interactive Evidence Checklist (persisted in SQLite)
  - Deterministic template fallback if Groq rate limit (`429`) or missing API key occurs.
- **M7:** Clean SaaS Dashboard UI with KPI cards (`Estimated Recoverable ₹`, `Actionable Claims`, `Urgent Expiring Soon`, `False-Positives Prevented`), filterable claims table, order detail/draft drawer, 1-click Copy Draft, CSV Export, and **Downloadable Claim Package (`.txt`/`.md` dossier)**.

### SHOULD Have (Built If Time Remains in Day 2–3)
- **S1:** Claim Status Workflow (`OPEN` → `READY_TO_FILE` → `FILED` → `DISMISSED`) persisted across reloads.
- **S2:** Discrepancy Breakdown Mini-Summary (Weight vs. Commission recovery split).
- **S3:** Recent Audit History switcher (re-open previous SQLite audits without re-uploading).

### WON'T Have (Explicitly Out of Scope for Hackathon MVP)
- **W1:** Automated browser/API submission of tickets into Flipkart Seller Hub (requires partner credentials & CAPTCHA bypass).
- **W2:** Multi-marketplace parsers for Amazon India or Meesho (architecture remains modular for future adapters).
- **W3:** Flipkart SPF (Seller Protection Fund) damaged-return photo vision inspection.
- **W4:** User login/authentication, multi-tenant cloud accounts, or payment gateways.

---

## 7. Success Criteria & Benchmark Evaluation

1. **Mathematical & Detection Accuracy (Controlled Benchmark Suite):** 100% precision and recall on our controlled test fixture—catching exact Weight Slab & Commission % overcharges, achieving **0 false positives** on legitimate volumetric-weight orders, and flagging missing-weight rows accurately as `INSUFFICIENT_EVIDENCE`.
2. **Policy Citation Accuracy:** 100% top-1 policy match rate on our deterministic RAG evaluation suite (no cross-category rule leaks).
3. **End-to-End Speed & Resilience:** Sample audit completes in `< 1.5 seconds`; single-order Groq draft completes in `< 3 seconds` with zero unhandled exceptions on malformed CSVs or Groq `429` limits.
4. **Trust & Safe Framing:** All recovery amounts are clearly labeled **Estimated Potential Recoverable** with zero refund guarantees; final review and submission rest with the seller.
5. **Demo Readiness:** Complete 3-minute live demo flow runs cleanly from a fresh browser session with downloadable Claim Package export.

---

## 8. 3-Minute Demo Script (Hackathon Pitch Alignment)

- **0:00–0:30 (Hook & Problem):** Introduce Ramesh, a small Flipkart seller shipping 500 orders/month who silently loses ₹8,000–₹15,000 to wrong 1kg shipping slabs and commission mismatches—and misses 14-day claim windows because Excel + English policy pages are overwhelming.
- **0:30–1:15 (Live Action — 1-Click Audit, Deadline Alert & Math Guard):** Click **"Load Flipkart Demo Store"**. Immediately point out the red **Claim Deadline Alert Banner** (`OI9003` closes in 1 day!) and KPI cards (`Estimated Potential Recoverable`). Then filter to **Volumetric Verified** to show how `OI9007` (350g dead weight, 3.5 kg box) was **correctly** NOT flagged, and how missing-weight SKU `OI9010` is safely held as `INSUFFICIENT_EVIDENCE`.
- **1:15–2:15 (Deadline Countdown + Policy Proof + Groq Copilot):** Click `OI9003` (`CRITICAL • 1 day left`). Show the Deadline Alert card, deterministic Python math table (`210g dead / 128g volumetric → 0-500g slab`), exact **Flipkart Weight Dispute Policy `FK-WT-01`**, simple **Hinglish summary**, interactive **Evidence Checklist**, and **1-Click Copy** of the formal English Seller Support ticket + **Download Claim Pack (`.txt`)**.
- **2:15–3:00 (Custom Upload + Export & Architecture):** Show custom CSV/XLSX upload, CSV export + `Mark Filed` persistence, summarize the **zero-hallucination architecture** ("Python does the math, RAG + Groq writes the proof & ticket"), and share the roadmap (Amazon/Meesho adapters + SPF return claims).
