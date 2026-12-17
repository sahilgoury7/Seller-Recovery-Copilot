<div align="center">

# Seller Recovery Copilot

**Catch Flipkart Shipping & Commission Overcharges in 30 Seconds — With Zero AI Math Hallucination**

> **"Hisaab Python karega; AI sirf rule dhoondhega aur complaint likhega."**

[![Next.js 16](https://img.shields.io/badge/Frontend-Next.js%2016%20%7C%20React%2019-0f172a?style=for-the-badge&logo=nextdotjs)](frontend)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.14-059669?style=for-the-badge&logo=fastapi)](backend)
[![Tailwind CSS v4](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-2563eb?style=for-the-badge&logo=tailwindcss)](frontend/src/app/globals.css)
[![Groq LPU](https://img.shields.io/badge/AI%20Copilot-Groq%20Free%20Tier-6366f1?style=for-the-badge)](backend/app/services/draft_generator.py)
[![Tests](https://img.shields.io/badge/Tests-38%20Pytest%20Passing-10b981?style=for-the-badge)](backend/tests)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](LICENSE)

[**Live Links & Video**](#-live-demo--links) • [**How It Works**](#-why-it-matters--what-it-solves) • [**Worked Math Proof**](#-what-1-audit-catches-real-numbers) • [**Architecture & APIs**](#-system-architecture) • [**Quick Setup**](#-quick-local-setup) • [**3-Min Demo Script**](#-3-minute-hackathon-demo-script) • [**Judge Q&A**](#-likely-judge-questions--answers)

</div>

---

## 📌 Live Demo & Links

| Resource | Link | Status |
| :--- | :--- | :--- |
| **Live Web App (Frontend)** | `Add Vercel Frontend URL here` | Ready for Vercel deploy (`frontend/`) |
| **Live API & Swagger Docs** | `Add Render / Docker Backend URL + /docs here` | Ready via `render.yaml` & `backend/Dockerfile` |
| **3-Minute Demo Video** | `Add YouTube Demo Video Link here` | Recording scheduled |
| **1-Click Try Without Setup** | Built-in **12-order Flipkart Demo Store** inside the app | Verified working (`₹526.28` active recoverable) |

<details>
<summary><b>📸 UI Screenshots Preview (Drop screenshots into <code>docs/screenshots/</code> after deployment)</b></summary>

1. **Onboarding & Instant Demo Screen (`Upload & Demo`)** — 2-column split with `.csv`/`.xlsx` dropzone, Seller Tier selector, and 1-click Demo Store launcher (Light + Dark modes).
2. **Audit Overview Dashboard** — Crimson urgent claim banner, 4 Bento KPI cards with Weight-vs-Commission split bar, filter chips with live counts, and 12-order audit table.
3. **Slide-Over Claim Copilot Drawer (`OI9003`)** — Side-by-side `Expected` vs `Billed` + 18% GST bar, Policy `FK-WT-01` excerpt & Seller Hub link, Hinglish/English toggle, Groq formal ticket draft, and interactive SQLite-persisted evidence checklist.

</details>

---

## 💡 Why It Matters & What It Solves

Small Indian e-commerce sellers on **Flipkart** ship hundreds to thousands of orders every month. In weekly settlement files, tiny billing errors—a **210g phone stand billed at the 1kg slab**, or a **wrong category commission %**—silently drain **₹8,000–₹15,000/month**.

By the time a seller notices inside giant Excel sheets, **Flipkart's strict 14-day Weight Dispute window has already expired**, or the seller gets stuck wondering which policy clause applies and what proof to attach.

| Traditional Manual Auditing / Enterprise Tools | **Seller Recovery Copilot** |
| :--- | :--- |
| Manual Excel VLOOKUPs break on volumetric weight & 18% GST | **Deterministic Python/Pandas Engine** checks Dead vs. Volumetric `(L×B×H)/5000`, slabs, tiers, & 18% GST in `<1.5s` |
| Sends false-positive tickets on bulky-box orders (risks account health) | **Volumetric Guard** verifies legitimate heavy-box charges as `VOLUMETRIC_VERIFIED` (`0%` false positives) |
| Discovers errors after month-end when claim windows are closed | **SLA Deadline Engine** flags `CRITICAL (≤3d)`, `WARNING (≤7d)`, `SAFE`, and `EXPIRED` rows |
| Enterprise tools stop at a spreadsheet showing *"where money was cut"* | **Closes the recovery loop:** Math Proof → Exact Policy Citation → Hinglish Clarity → Copy-Ready English Ticket + `.txt` Claim Pack |
| ₹5,000+/month SaaS fees & heavy LLM token costs | **₹0 Architecture:** SQLite + pure-Python BM25 RAG + Groq Free Tier with offline `template_fallback` |

---

## 🧮 What 1 Audit Catches (Real Numbers from Demo Store)

Instead of letting an LLM guess numbers, every calculation inside the built-in **12-order Flipkart Non-FBF Demo Store** is verified deterministically:

| Case / Order | Scenario Demonstrated | System Verdict | Recoverable (inc. 18% GST) | Why It Matters to Judges |
| :--- | :--- | :--- | :---: | :--- |
| **`OI9003`** (`PHN-STND-BLK`) | 210g dead / 128g vol (National) billed at `501-1000g` (₹115) instead of `0-500g` (₹65) | `OVERCHARGED` • **`CRITICAL (1d left)`** | **₹59.00** | Top urgent banner highlights ₹50 base diff + ₹9 GST before tomorrow's 14-day expiry |
| **`OI9006`** (`BTY-SRM-SET`) | Both shipping weight slab **and** category commission % billed wrong on one order | `OVERCHARGED` • **`2 Claims`** | **₹151.04** | Compound-order pill switcher inside the Copilot Drawer tracks both claims independently |
| **`OI9007`** (`HOM-CSH-XL`) | 350g cushion in a `35 × 25 × 20 cm` box (`3,500g` volumetric weight) | **`VOLUMETRIC_VERIFIED`** | **₹0.00** | Proves **0 false positives** — prevents sellers from raising invalid tickets |
| **`OI9010`** (`DEC-LMP-04`) | Missing dead weight & dimensions in both settlement CSV and catalog | **`INSUFFICIENT_EVIDENCE`** | **₹0.00** | **Honesty Guard** — refuses to fabricate weights; asks seller for SKU data |
| **`OI9009`** (`ELC-SPK-MINI`) | Weight overcharge settled 24+ days ago (14-day window closed) | `OVERCHARGED` • **`EXPIRED`** | *Excluded* | Never inflates KPIs; disables `"Mark Ready"` with clear historical notice |
| **`OI9011`** (`BKS-DSA-01`) | ₹0.20 shipping rounding variance (within ₹1.00 tolerance) | **`CLEAN`** | **₹0.00** | Avoids noisy micro-disputes under ₹1 tolerance |

> **Conservative Accounting Guarantee:** Total Active Estimated Potential Recoverable = **₹526.28** across 12 orders (excluding expired `OI9009` and incomplete `OI9010`). Figures are framed strictly as advisory estimates—the seller always reviews evidence and submits manually.

---

## 🏗 System Architecture

```mermaid
flowchart TD
    Seller["Small Seller / Judge Browser"] --> UI["Next.js 16 Dashboard (TypeScript + Tailwind v4)"]
    UI -->|"REST JSON / Multipart Upload"| API["FastAPI REST Bridge (/api/v1)"]

    subgraph Core["100% Deterministic Audit & Persistence (Python 3.14)"]
        API --> Ingest["ingestion.py: CSV/XLSX Header Alias Normalizer"]
        Ingest --> Recon["reconciliation.py: Volumetric, Slabs, Tier, Commission & 18% GST"]
        Recon --> SLA["deadline.py: 14d Weight / 30d Commission Urgency Engine"]
        SLA --> DB[("SQLite DB: Audits, Orders, Discrepancies, Draft Cache")]
    end

    subgraph Copilot["Policy Proof & Bilingual Drafting Layer"]
        API --> RAG["policy_rag.py: Metadata-Filtered Okapi BM25 Retriever"]
        RAG --> KB[("flipkart_policies.json + Source URLs")]
        RAG --> GroqGen["draft_generator.py: Groq Cascade + Template Fallback"]
        GroqGen -->|"Free-Tier LPU Inference"| Groq["Groq Cloud (openai/gpt-oss-20b → qwen/qwen3.8-27b)"]
    end

    DB --> API
    GroqGen --> DB
```

### Core Engineering Principles
1. **Strict Math Isolation:** Groq receives *pre-computed* Python figures (`expected_amount_inr`, `billed_amount_inr`, `overcharge_amount_inr`, slab strings) and never alters numbers.
2. **Metadata-Filtered Policy RAG:** Weight disputes retrieve *only* Weight policies (`FK-WT-01`, `FK-WT-02`); Commission disputes retrieve *only* Commission rules (`FK-COM-01`, `FK-COM-02`) — eliminating cross-category citations.
3. **Bilingual Clarity Split:** Sellers understand the deduction in plain **Hinglish / English** (`explanation_hinglish` / `explanation_en`), while Flipkart Seller Support receives formal, policy-cited **English** (`ticket_subject` + `ticket_body_en`).
4. **Triple Resilience:** SQLite draft caching (0 tokens on revisit) → `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` → deterministic offline `template_fallback` on `429` / network loss.

---

## 🛠 Tech Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Lucide Icons | Pro SaaS UX, Light/Dark CSS variables, `tabular-nums`, slide-over Copilot Drawer, Vercel-ready |
| **Backend API** | Python 3.14, FastAPI, Pydantic v2, Uvicorn | Typed REST boundary (frontend never touches SQLite/CSVs directly), OpenAPI `/docs` |
| **Audit Math** | Pandas, OpenPyXL | Flexible `.csv`/`.xlsx` parsing, exact GST & volumetric calculations, CSV formula-injection neutralization |
| **Policy RAG** | Metadata Filter + Pure-Python Okapi BM25 | Zero vector-DB cost, `<120 MB` container RAM, `100%` Top-1 citation accuracy |
| **AI Copilot** | `groq` Python SDK (`openai/gpt-oss-20b`, fallback `qwen/qwen3.8-27b`) | Ultra-fast ₹0 LPU inference with deterministic template fallback |
| **Database** | SQLite (`sqlite3` stdlib) | Persistent audit runs, cached drafts, interactive checklists, and `FILED` status across reloads |

---

## 📂 Repository Structure

```text
Seller Recovery Copilot/
├── README.md
├── LICENSE                            # MIT License
├── render.yaml                        # 1-click Render Blueprint for FastAPI backend
├── docs/                              # Architecture, PRD, AppFlow, Schema, Plan, Rules, Tracker
├── backend/
│   ├── Dockerfile                     # Production python:3.13-slim non-root container
│   ├── .dockerignore
│   ├── .env.example
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                    # FastAPI app, CORS, lifespan SQLite init
│   │   ├── config.py                  # Pydantic Settings (Groq, CORS, White-Label brand)
│   │   ├── db/                        # SQLite DDL schema & parameterized CRUD repository
│   │   ├── models/schemas.py          # Strict Pydantic v2 contracts
│   │   ├── routers/                   # /health and /audits + /discrepancies endpoints
│   │   ├── services/                  # ingestion, reconciliation, deadline, policy_rag, draft_generator
│   │   └── data/
│   │       ├── flipkart_rate_card.json
│   │       ├── flipkart_policies.json
│   │       └── sample_dataset/        # Built-in 12-order CSVs (settlement + SKU catalog)
│   ├── scripts/smoke_e2e.py           # Automated clean-DB end-to-end smoke verifier
│   └── tests/                         # 38 deterministic pytest unit, API & benchmark tests
└── frontend/
    ├── .env.example
    ├── package.json
    └── src/
        ├── app/                       # Next.js 16 App Router (page.tsx, layout.tsx, globals.css)
        ├── components/features/       # UploadAuditView, UploadDemoPanel, DeadlineAlertBanner, KpiGrid,
        │                              # FilterBar, DiscrepancyTable, DraftDrawer, Drawer*Sections
        ├── components/layouts/        # Sidebar (3 views + theme switch), TopNav
        ├── hooks/                     # useAuditWorkspace, useCopilotDrafts, useWorkspaceTheme
        ├── services/apiClient.ts      # Typed REST wrapper for all FastAPI endpoints
        ├── types/audit.ts             # Exact TypeScript mirrors of backend Pydantic schemas
        └── lib/branding.ts            # Env-driven multi-hackathon white-label configuration
```

---

## 🔌 REST API Reference (`/api/v1`)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Health check (`status`, `database`, `groq_configured`, `primary_model`, `brand_name`) |
| `POST` | `/api/v1/audits/sample` | Runs deterministic audit on built-in 12-order Flipkart Demo Store |
| `POST` | `/api/v1/audits/upload` | Audits uploaded `.csv`/`.xlsx` Settlement + optional SKU Catalog (`multipart/form-data`) |
| `GET` | `/api/v1/audits` | Lists recent saved audits from SQLite |
| `GET` | `/api/v1/audits/{audit_id}` | Fetches full reconciliation orders + discrepancies for a saved audit |
| `POST` | `/api/v1/discrepancies/{discrepancy_id}/draft` | Returns cached or freshly generated Policy Proof + Groq Ticket + Hinglish summary |
| `PATCH` | `/api/v1/discrepancies/{discrepancy_id}/status` | Persists interactive evidence checkboxes (auto-upgrades `VERIFIED_ELIGIBLE`) & claim status |
| `GET` | `/api/v1/audits/{audit_id}/export` | Downloads formula-injection-safe `recovery_claims_<audit_id>.csv` |
| `GET` | `/api/v1/discrepancies/{discrepancy_id}/package` | Downloads ready-to-submit `.txt` Claim Dossier with math, policy, ticket & checklist |

---

## 🚀 Quick Local Setup

### Prerequisites
- **Python 3.12+** (verified on Python `3.14.2`)
- **Node.js 20+** and **npm**
- Free **Groq API Key** from [Groq Console](https://console.groq.com/) *(optional — if omitted, the app runs seamlessly using `template_fallback`)*

### Option A: Windows PowerShell

```powershell
# 1. Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit backend/.env and set GROQ_API_KEY=...
uvicorn app.main:app --reload --port 8000
```

```powershell
# 2. Frontend (new terminal)
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

### Option B: macOS / Linux

```bash
# 1. Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit backend/.env and set GROQ_API_KEY=...
uvicorn app.main:app --reload --port 8000
```

```bash
# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** (Swagger UI at **[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)**).

---

## 🏷 Multi-Hackathon White-Labeling & Cloud Deploy

### Rebrand for Any Hackathon Track Without Editing Code
Update `.env` / platform environment variables cleanly:

| Variable | Where | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_NAME` | `frontend/.env.local` | Replaces app title across Sidebar, headers, and `<title>` |
| `NEXT_PUBLIC_TAGLINE` | `frontend/.env.local` | Top badge text (default: `Hisaab Python • Proof AI`) |
| `NEXT_PUBLIC_HACKATHON_BADGE` | `frontend/.env.local` | Optional track/event badge rendered in TopNav |
| `APP_BRAND_NAME` | `backend/.env` | FastAPI OpenAPI title & `/api/v1/health` brand |
| `GROQ_CUSTOM_PROMPT_ADDON` | `backend/.env` | Appends custom hackathon/judge tone instructions into Groq drafts |

### Cloud Deployment
- **Backend on Render:** Connect this repo and deploy via root [`render.yaml`](render.yaml) (set `GROQ_API_KEY` and `CORS_ORIGINS=https://your-app.vercel.app`).
- **Backend via Docker (HF Spaces / Railway / Fly.io):**
  ```bash
  cd backend
  docker build -t seller-recovery-api .
  docker run --rm -p 8000:8000 --env-file .env seller-recovery-api
  ```
- **Frontend on Vercel:** Import repo with **Root Directory = `frontend`**, set `NEXT_PUBLIC_API_BASE_URL` to your backend URL, and add your Vercel domain to backend `CORS_ORIGINS`.

---

## ✅ Verification & Quality Benchmarks

| Verification Suite | Command | Observed Result |
| :--- | :--- | :--- |
| **Backend Unit, API & Benchmark Eval** | `cd backend && pytest -v` | **`38 passed`** (`100%` detection precision/recall, **`0%` false positives**, **`100%` Top-1 RAG accuracy**) |
| **Backend Lint** | `cd backend && ruff check app tests scripts` | **`All checks passed!`** |
| **Frontend Types, Lint & Build** | `cd frontend && npx tsc --noEmit && npm run lint && npm run build` | **0 TypeScript / ESLint errors**, Next.js 16.5.3 Turbopack build clean |
| **Clean-DB Live Smoke E2E** | `python backend/scripts/smoke_e2e.py` | **Passed in `4.07s`** (live Groq `openai/gpt-oss-20b`, upload `422` + `201`, SQLite persistence, CSV + `.txt` exports) & **`4.34s`** offline `template_fallback` |

---

## 🎬 3-Minute Hackathon Demo Script

> Follow this exact sequence when recording your YouTube walkthrough or presenting live:

1. **`0:00 – 0:30` | The Hook & Core Rule:**
   - *"Meet Ramesh, a small Flipkart seller shipping 500 orders a month. Quiet weight-slab errors—charging 1kg shipping on a 210g stand—drain ₹8,000–₹15,000 monthly, and strict 14-day dispute windows expire before he finishes checking Excel."*
   - *"Our design rule: **Hisaab Python karega; AI sirf rule dhoondhega aur complaint likhega.**"*
2. **`0:30 – 1:10` | 1-Click Demo Store & Deadline Alert:**
   - Show the **Upload & Demo** screen (`Max 5 MB` CSV/XLSX dropzone + Light/Dark toggle), then click **`Load Flipkart Demo Store`**.
   - Highlight the crimson **Deadline Alert Banner** (*`OI9003 — Expires in 1 day, ₹59.00 at risk`*) and KPI cards (**₹526.28** active recoverable, **3 Urgent Claims**, **Weight vs Commission** bar, **2 False-Positives Prevented**).
3. **`1:10 – 1:50` | Zero False-Positives & Honesty Guard:**
   - Filter **`Volumetric Safe`** → open **`OI9007`** (350g dead weight inside `35×25×20 cm` box = 3.5kg volumetric) → show why our Volumetric Guard refuses to raise an invalid claim.
   - Filter **`Needs Weight`** → open **`OI9010`** → show **Missing Input Data (Honesty Guard)** (zero fabricated weights).
   - Point out **`OI9006` (`2 claims`)** showing dual Weight + Commission audit on one order.
4. **`1:50 – 2:35` | Slide-Over Claim Copilot Drawer (`OI9003`):**
   - Click **`Open OI9003 Now`** → walk through **Sections A–E**:
     - **A. Math Proof:** `Expected 0-500g (₹65)` vs `Billed 501-1000g (₹115)` + `Diff ₹50 + 18% GST ₹9 = ₹59.00`.
     - **B. Policy Proof:** `FK-WT-01` excerpt + clickable Flipkart Seller Hub URL.
     - **C. Seller Explanation:** Switch **`Hinglish | English`** live.
     - **D. Ticket Draft:** Click **`Copy Ticket`** (toast confirms) & show **`Pack .txt`** download.
     - **E. Evidence Checklist:** Check the required docs (auto-upgrades eligibility to `VERIFIED_ELIGIBLE`) and click **`Mark Filed`** → refresh page to prove SQLite persistence.
5. **`2:35 – 3:00` | CSV Export & Close:**
   - Click **`Export CSV`** (formula-injection safe) and close with USP: *"We don't just flag where money was lost—we take a small seller from CSV upload to policy-backed dispute filing in 30 seconds."*

---

## 🎯 Pitch Talking Points

- **Zero AI Arithmetic:** Python calculates every slab, volumetric check, tier rate, and 18% GST rupee figure cleanly.
- **Protects Seller Account Health:** Filters out valid volumetric billings (`VOLUMETRIC_VERIFIED`), skips missing weights (`INSUFFICIENT_EVIDENCE`), and locks expired claim filing (`EXPIRED`).
- **Built for Bharat:** Explains charges in simple **Hinglish/English** for the seller while formatting crisp **formal English** tickets for Seller Support.
- **Free-Tier Resilient:** `<120 MB` RAM footprint + SQLite draft caching + automatic Groq-to-template fallback means zero broken demos.

---

## ❓ Likely Judge Questions & Answers

<details>
<summary><b>Click to expand 10 Judge Q&As (Technical, Business & Safety)</b></summary>

1. **Why not pass the CSV straight to an LLM?**  
   LLMs make arithmetic mistakes on `L×B×H/5000` volumetric checks, tier multipliers, and 18% GST. A single wrong rupee figure leads to claim rejection. Python owns 100% of math; RAG + Groq only handle rule citation and drafting around verified Python numbers.
2. **Won't this spam Seller Support if a light item shipped in a big box?**  
   No. We compute `max(dead_weight_g, volumetric_weight_g)` first. Orders like `OI9007` (`350g` dead / `3,500g` volumetric) are marked `VOLUMETRIC_VERIFIED`, excluded from recoverable totals, and clearly explained.
3. **How do you handle messy real-world Flipkart CSV headers?**  
   `ingestion.py` normalizes headers via flexible alias mapping (`Order Item ID` / `item_id`, `local`/`regional`/`zonal`), reads `.csv` and `.xlsx`, merges optional SKU weight catalogs, and returns structured `422` missing-column feedback.
4. **Why not auto-submit claims directly into Flipkart Seller Central?**  
   Auto-submission requires seller credentials, fragile scraping, and CAPTCHA bypassing—violating platform safety and human-in-the-loop control. Sellers always verify photo evidence and submit manually with 1-click copy / `.txt` pack.
5. **Why pure-Python BM25 instead of ChromaDB / Pinecone / LangChain?**  
   Our curated policy base is small and structured by category/marketplace. Metadata filtering + Okapi BM25 delivers **100% Top-1 accuracy** with **0 cross-category leaks**, zero vector DB cost, sub-millisecond speed, and `<120 MB` RAM on free containers.
6. **What happens if Groq returns `429 Too Many Requests` or goes offline during judging?**  
   Repeated clicks hit SQLite cache (0 tokens). New requests cascade `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` → deterministic `template_fallback`, so drafts still generate cleanly offline with a visible badge.
7. **Why does Active Recoverable (`₹526.28`) exclude `OI9009` and `OI9010`?**  
   `OI9009` (`₹59.00`) exceeded its 14-day window (`EXPIRED`), and `OI9010` lacks weight data (`INSUFFICIENT_EVIDENCE`). Conservative accounting keeps KPI figures honest and non-inflated.
8. **How can this scale to Amazon India and Meesho?**  
   Rate cards, policies, and column aliases are modular JSON/adapter configurations. Supporting Amazon Easy Ship or Meesho requires only a new column mapper, rate-card JSON, and policy JSON with `marketplace="amazon"` metadata isolation.
9. **Are CSV exports safe from Excel formula injection?**  
   Yes. Strings beginning with `=`, `+`, `-`, or `@` are neutralized in `/export` before downloading `recovery_claims_<audit_id>.csv`.
10. **How did you validate accuracy across all edge cases?**  
    Our 38-test pytest suite covers 500g vs 501g slab edges, volumetric checks, 18% GST, 14d/30d SLA boundaries (`-1`, `0`, `3`, `4`, `7`, `8` days), RAG isolation, mocked `429` fallbacks, SQLite roundtrips, and benchmark metrics (`100%` precision/recall, `0%` FP).

</details>

---

## 🗺 Roadmap

- [x] Flipkart Non-FBF Weight Slab + Volumetric + 18% GST + Commission Audit Engine
- [x] 14d / 30d Claim Deadline Engine & Bilingual Hinglish/English Copilot Drawer
- [x] SQLite Persistence, Claim Pack (`.txt`), Safe CSV Export, & Render/Docker/Vercel Configs
- [ ] **Phase 2:** Amazon Easy Ship & Meesho rate-card / column-alias adapters
- [ ] **Phase 3:** Safe-T / SPF damaged-return claim workflow + automated seller deadline email reminders

---

<div align="center">

**Built by [Sahil Goury](https://github.com/sahilgoury7)** • [LinkedIn (`Add LinkedIn profile URL here`)](https://www.linkedin.com/)  
Released under the [MIT License](LICENSE)

</div>
