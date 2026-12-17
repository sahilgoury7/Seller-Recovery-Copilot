# 07 — Project Execution Tracker

**Project:** Seller Recovery Copilot  
**Last Updated:** 2026-12-17  
**Current Phase:** Phase 2 Execution — ALL MILESTONES COMPLETE (`M1-T1` through `M4-T3` Done).

---

## 1. Task Status Board

### Milestone 1: Backend Foundation, Sample Data & Deterministic Engine
| Task ID | Task Title | Status | Notes |
| :--- | :--- | :--- | :--- |
| **M1-T1** | Project Scaffolding & Env Setup (`backend/`, `/api/v1/health`) | Done | Verified `pytest` (2 passed), `ruff check` clean, live `uvicorn` `/api/v1/health` returned `200 OK` |
| **M1-T2** | Flipkart Reference Data (`claim_start_event`, `source_url`) & 12-Order Sample Dataset | Done | Verified 5/5 `pytest` & `ruff` clean (`flipkart_rate_card.json`, `flipkart_policies.json`, 12-order CSVs) |
| **M1-T3** | SQLite Schema & Repository Layer | Done | Verified 7/7 `pytest` & `ruff` clean (`schemas.py`, `database.py`, `repository.py`, FK & draft upsert tests) |
| **M1-T4** | CSV/XLSX Ingestion & Alias Normalizer | Done | Verified 12/12 `pytest` & `ruff` clean (`ingestion.py`, messy headers, `.xlsx`, size/format guards) |
| **M1-T5** | Deterministic Pandas Reconciliation & Deadline Engine | Done | Verified 24/24 `pytest` & `ruff` clean (`reconciliation.py`, `deadline.py`, volumetric & missing-weight guards) |

### Milestone 2: Policy RAG, Groq AI Copilot & Complete Backend APIs
| Task ID | Task Title | Status | Notes |
| :--- | :--- | :--- | :--- |
| **M2-T1** | Metadata-Filtered BM25 Policy Retriever | Done | Verified 29/29 `pytest` & `ruff` clean (`policy_rag.py` strict metadata isolation + Okapi BM25) |
| **M2-T2** | Groq Draft Generator + Fallback Chain | Done | Verified 33/33 `pytest`, `ruff` clean, + live Groq `openai/gpt-oss-20b` & fallback `qwen/qwen3.8-27b` |
| **M2-T3** | Audit, Draft, Status, CSV Export & Claim Package Endpoints | Done | Verified 36/36 `pytest` & `ruff` clean (all 8 endpoints, SQLite draft cache, `.txt` pack, CSV injection guard) |
| **M2-T4** | Backend Lint, Benchmark Eval & Full Pytest Verification | Done | Verified 38/38 `pytest` & `ruff` clean (`100%` precision/recall, `0%` FP, `100%` Top-1 RAG accuracy) |

### Milestone 3: Next.js Frontend Dashboard & Copilot Workspace
| Task ID | Task Title | Status | Notes |
| :--- | :--- | :--- | :--- |
| **M3-T1** | Next.js 16 + Tailwind CSS v4 Setup, Light/Dark Tokens & Typed API Client | Done | Verified `tsc --noEmit`, `eslint`, & `next build` (`16.5.3 Turbopack`) 0 errors |
| **M3-T2** | Sidebar (3 Views + Theme Toggle), TopNav & Split Upload/Demo Screen | Done | Verified `tsc`, `eslint`, & `next build` clean (`Sidebar`, `TopNav`, `UploadAuditView`, `useAuditWorkspace`) |
| **M3-T3** | Deadline Alert Banner, Bento KPIs (Mini-Bars), Filters & Joined Orders Table | Done | Verified `tsc`, `eslint`, & `next build` clean (`DeadlineAlertBanner`, `KpiGrid`, `FilterBar`, `DiscrepancyTable`) |
| **M3-T4** | Slide-Over Claim Copilot Drawer & Toast Feedback | Done | Sections A-E (`DrawerMathSection`, `DrawerPolicySection`, `DrawerClaimSections`, `DraftDrawer`), `OI9006` 2-claim switcher, toast & `tsc`/`eslint`/`next build` verified |

### Milestone 4: End-to-End Testing, Polish, Deploy Config & Pitch README
| Task ID | Task Title | Status | Notes |
| :--- | :--- | :--- | :--- |
| **M4-T1** | Responsive Polish & UI State Edge-Case Verification | Done | All 26 files <300 lines (`UploadDemoPanel`, `useWorkspaceTheme`, `useCopilotDrafts`), `EXPIRED`/offline UI states, `tsc`/`eslint`/`next build` 0 errors, & user live test verified (`200 OK`/`201 Created`) |
| **M4-T2** | Deployment Readiness & Live Smoke Verification | Done | Dual-origin CORS (`localhost` + `127.0.0.1`), `render.yaml`, `backend/Dockerfile` + `.dockerignore`, `smoke_e2e.py` clean-DB boot passed in `4.07s` live Groq (`openai/gpt-oss-20b`) + `4.34s` fallback; `38 passed` pytest & `ruff` clean |
| **M4-T3** | Hackathon README, 3-Minute Demo Script, Pitch & Judge Q&A | Done | `README.md` completed with setup, multi-hackathon `.env` white-labeling, Render/Docker/Vercel deploy, 3-min demo script, pitch highlights, and 10 judge Q&As |

---

## 2. Key Product & Architecture Decisions

| Date | Decision | Rationale |
| :--- | :--- | :--- |
| 2026-12-17 | **Primary Marketplace = Flipkart (Non-FBF Standard)** | Focused depth beats shallow multi-marketplace demos in a 2–3 day solo hackathon; modular design allows Amazon/Meesho adapters later. |
| 2026-12-17 | **MVP Checks = Weight Slab + Commission % + Deadlines** | Highest ROI & clearest math proof; protects demo against false positives via Volumetric Weight (`L×B×H/5000`) & 18% GST separation. |
| 2026-12-17 | **Tech Stack = Next.js 16 (Tailwind v4) + FastAPI (Python 3.14 + Pandas + SQLite)** | Pro-level SaaS UI polish for competitive judging + deterministic Python math + zero DB setup cost. |
| 2026-12-17 | **AI Stack = Metadata-Filtered BM25 RAG + Groq Free Tier** | ₹0 budget; avoids heavy PyTorch/Chroma issues on Python 3.14 & free containers; includes automatic fallback chain + template safety. |
| 2026-12-17 | **Bilingual Output Split** | Seller Hub ticket drafts stay formal **English** (for ticket acceptance), while seller explanations support **Hinglish / English** toggle. |
| 2026-12-17 | **Hybrid Upgrade (ChatGPT Doc Comparison)** | Adopted conservative "Estimated Potential Recoverable" framing, `INSUFFICIENT_EVIDENCE` / `VERIFIED_ELIGIBLE` states, `claim_start_event` + policy `source_url`, downloadable `.txt` Claim Pack, and deterministic benchmark eval suite. Rejected `LangGraph + ChromaDB + Gemini Embeddings + Streamlit + Ragas` to keep ₹0 single-key Groq budget, Python 3.14 safety, and pro-level Next.js UI. |
| 2026-12-17 | **Multi-Hackathon White-Label & Local Dev Docs** | Added env-driven branding (`NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_HACKATHON_BADGE`, `GROQ_CUSTOM_PROMPT_ADDON`) so 2–3 hackathon deployments need only `.env` / branch overrides; `docs/08_DeveloperGuide.md` will be kept strictly local via `.gitignore` and never pushed to GitHub (`https://github.com/sahilgoury7/Seller-Recovery-Copilot.git`). |
| 2026-12-17 | **Groq Live Model Roster Verification** | Probed live Groq Console models: updated default `GROQ_FALLBACK_MODEL` from deprecated `llama-3.1-8b-instant` (404) to `qwen/qwen3.8-27b` alongside `openai/gpt-oss-20b` (primary) and `openai/gpt-oss-120b`. |
| 2026-12-17 | **Finalized Frontend Layout Scope (M3)** | Adopted 3-item Sidebar (`Audit Overview`, `Upload & Demo`, `Filed Claims`), Light-first + Dark toggle via Tailwind v4 CSS vars, 2-col Split Upload (`Max 5 MB`) + Demo Card, KPI mini-bars, joined `orders[]` + `discrepancies[]` table (handling compound `OI9006`), and side-by-side math cards in `DraftDrawer`. Dropped `Policy Rules` sidebar stub and fake `Receipt` modal. |

---

## 3. Known Bugs / Open Blockers

- *None yet — Phase 2 has not started.*
