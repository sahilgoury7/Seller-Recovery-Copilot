# 05 — Implementation Plan

**Project:** Seller Recovery Copilot  
**Version:** 1.0  
**Date:** 2026-12-17  
**Target Timeline:** 2–3 Days (~14.1 Focused Engineering Hours)  
**Strategy:** Build the vertical core demo flow first (Deterministic Engine + Policy RAG + Groq Draft + Interactive Dashboard), then polish UX, export, and deployment readiness.

---

## Milestone 1: Backend Foundation, Sample Data & Deterministic Engine (~4.5h)

| ID | Task | Est. | Dependencies | "Done When" Check |
| :--- | :--- | :--- | :--- | :--- |
| **M1-T1** | **Project Scaffolding & Env Setup** (`backend/` venv, `requirements.txt`, `pyproject.toml`, `.env.example`, `.gitignore`, FastAPI skeleton + `/api/v1/health`) | 45m | None | `uvicorn app.main:app` boots cleanly; `GET /api/v1/health` returns `200 OK` with `{"status": "ok", ...}` and `pytest` runs with 0 import errors. |
| **M1-T2** | **Flipkart Reference Data & Realistic Sample Dataset** (`flipkart_rate_card.json`, `flipkart_policies.json` with `claim_start_event` & `source_url`, `sample_settlement.csv`, `sample_sku_catalog.csv` with 12 realistic orders including volumetric-safe & expired cases) | 45m | M1-T1 | Valid JSON files load cleanly; 12-row CSV covers Weight Overcharge, Commission Overcharge, Compound Overcharge, Volumetric Verified (Safe), Expired, and Clean orders. |
| **M1-T3** | **SQLite Schema & Repository Layer** (`database.py`, `repository.py`, `schemas.py` implementing `audit_runs`, `order_reconciliations`, `discrepancies`, `complaint_drafts`) | 45m | M1-T1 | Running app initializes SQLite tables with foreign keys; round-trip unit test saves and retrieves an audit run + discrepancies accurately. |
| **M1-T4** | **CSV/XLSX Ingestion & Alias Normalizer** (`ingestion.py` supporting `.csv`/`.xlsx`, case-insensitive column aliases, SKU catalog merge, size/row limits) | 45m | M1-T2 | Valid sample & messy-header CSVs parse into normalized DataFrames; missing required columns raise structured HTTP 422 validation errors (verified by unit tests). |
| **M1-T5** | **Deterministic Pandas Reconciliation & Deadline Engine** (`reconciliation.py`, `deadline.py` with volumetric guard, missing-weight `INSUFFICIENT_EVIDENCE` guard, slab/commission lookup, 18% GST separation, ₹1.00 tolerance, 14d/30d urgency & eligibility status) | 1h 30m | M1-T2, M1-T4 | `pytest tests/test_reconciliation.py tests/test_deadline.py` passes 100%, verifying exact ₹ overcharges, `INSUFFICIENT_EVIDENCE` behavior, and 0 false positives on `VOLUMETRIC_VERIFIED` cases. |

---

## Milestone 2: Policy RAG, Groq AI Copilot & Complete Backend APIs (~3.1h)

| ID | Task | Est. | Dependencies | "Done When" Check |
| :--- | :--- | :--- | :--- | :--- |
| **M2-T1** | **Metadata-Filtered BM25 Policy Retriever** (`policy_rag.py` filtering by `marketplace`, `fulfillment_type`, `discrepancy_type` + pure-Python BM25 ranking) | 45m | M1-T2 | `pytest tests/test_policy_rag.py` confirms Weight queries return `FK-WT-*` rules and Commission queries return `FK-COM-*` rules deterministically. |
| **M2-T2** | **Groq Draft Generator + Fallback Chain** (`draft_generator.py` using `groq` SDK, `GROQ_PRIMARY_MODEL` -> `GROQ_FALLBACK_MODEL` -> `template_fallback`, returning formal English ticket, Hinglish + English summaries, and evidence checklist) | 1h | M2-T1, M1-T3 | Generating a draft produces structured JSON with exact Python numbers; mocking `429` or blank key cleanly falls back to `template_fallback` with 0 crashes. |
| **M2-T3** | **Audit, Draft, Status, CSV Export & Claim Package Endpoints** (`audits.py`: `/audits/sample`, `/audits/upload`, `/audits`, `/audits/{id}`, `/discrepancies/{id}/draft`, `/discrepancies/{id}/status`, `/audits/{id}/export`, `/discrepancies/{id}/package`) | 1h | M1-T3, M1-T5, M2-T2 | `pytest tests/test_api_audits.py` passes all endpoints via FastAPI `TestClient`, including draft caching, `.txt` Claim Package download, and CSV formula-injection guard on export. |
| **M2-T4** | **Backend Lint, Benchmark Evaluation & Full Pytest Verification** (`ruff check`, `pytest`, `tests/test_benchmark_eval.py` measuring Precision, Recall, False-Positive Rate, and RAG Top-1 Citation Accuracy) | 20m | M2-T3 | `ruff check` and full `pytest` suite pass with 0 failures and 100% benchmark precision/citation accuracy. |

---

## Milestone 3: Next.js Frontend Dashboard & Copilot Workspace (~4.5h)

| ID | Task | Est. | Dependencies | "Done When" Check |
| :--- | :--- | :--- | :--- | :--- |
| **M3-T1** | **Next.js 16 + Tailwind CSS v4 Setup, Theme Tokens & Typed API Client** (`frontend/` init, Light/Dark CSS vars in `globals.css`, `lib/branding.ts`, `types/audit.ts`, `services/apiClient.ts`, `lib/formatters.ts`, `components/ui/*` primitives) | 1h | M2-T3 | `npm run build` and `tsc --noEmit` succeed with 0 errors; health check indicator connects to local FastAPI backend. |
| **M3-T2** | **Sidebar, TopNav & Split 2-Column Upload/Demo Screen** (`Sidebar` with 3 views + Light/Dark switch, `TopNav`, `UploadAuditView` with `Max 5 MB` dropzone, highlighted `Try Instant Demo Store` card, and bottom `Recent Audits` pills) | 1h | M3-T1 | Clicking `"Load Flipkart Demo Store"` or uploading a valid CSV fetches real audit data from FastAPI; invalid CSV shows clear missing-column error banner; Light/Dark toggle persists. |
| **M3-T3** | **Claim Deadline Alert Banner, Bento KPIs (with Mini-Bars), Filters & Joined Orders Table** (`DeadlineAlertBanner`, `KpiGrid` with Urgent & Weight-vs-Comm bars, `FilterBar` with live counts, `DiscrepancyTable` joining `orders[]` + `discrepancies[]` with `WEIGHTS`, `EVIDENCE`, `Viewing`/`View / Pack`, and CSV export) | 1h 15m | M3-T2 | Dashboard highlights urgent expiring claims via `DeadlineAlertBanner`, displays accurate totals & mini-bars, filters work across all 12 cases (`Needs Weight`, `Volumetric Safe`, `Filed Claims`), and CSV export downloads cleanly. |
| **M3-T4** | **Slide-Over Claim Copilot Drawer & Toast Feedback** (`DraftDrawer` with compound-order switcher, Deadline Alert Card, side-by-side `Expected` vs `Billed` + GST delta cards, clickable Policy Proof URL, Hinglish/English toggle, compact `Copy Ticket` + toast + `Pack .txt` + `Regenerate`, interactive Checklist, and `Mark Ready`/`Mark Filed`) | 1h 15m | M3-T3 | Opening any overcharged or compound row loads deadline countdown + side-by-side math + policy URL + Groq draft; copying shows toast; `Pack .txt` downloads; checklist & `Mark Filed` persist across reload. |

---

## Milestone 4: End-to-End Testing, Polish, Deploy Config & Pitch README (~2.0h)

| ID | Task | Est. | Dependencies | "Done When" Check |
| :--- | :--- | :--- | :--- | :--- |
| **M4-T1** | **Responsive Polish & UI State Edge-Case Verification** (Empty states, mobile/tablet layout check, loading skeletons, Groq fallback badge check, `npm run lint` + `npm run build`) | 45m | M3-T4 | All loading/empty/error states verified in live browser session with zero console errors and clean production Next.js build. |
| **M4-T2** | **Deployment Readiness & Live Smoke Verification** (CORS env config, Render/Vercel start configs if needed, fresh clean-DB end-to-end smoke run of the 3-minute demo script) | 35m | M4-T1 | Clean boot of backend + frontend executes full 3-minute demo script end-to-end under 2 minutes with zero manual tweaks. |
| **M4-T3** | **Hackathon README, 3-Minute Demo Script, Pitch Points & Judge Q&A** (`README.md` at repo root) | 40m | M4-T2 | `README.md` includes exact setup commands, `.env` instructions, 3-minute demo walkthrough, pitch talking points, and 8+ judge Q&As. |

---

## Total Estimated Effort: ~14.1 Hours (Fits 2-Day Build + Day-3 Buffer for Video/Deployment/3 Hackathon Submissions)
