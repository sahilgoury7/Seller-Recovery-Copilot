# 02 — Technical Specification (TechSpec)

**Project:** Seller Recovery Copilot  
**Version:** 1.0  
**Date:** 2026-12-17  
**Architecture Principle:** Deterministic Python Financial Engine + Metadata-Filtered RAG + Groq LLM Drafting + Next.js SaaS UI

---

## 1. Tech Stack & Rationale

| Layer | Choice | Version / Tooling | Why Chosen (Solo 2–3 Day Pro Hackathon + ₹0 Budget) |
| :--- | :--- | :--- | :--- |
| **Frontend** | **Next.js (App Router) + TypeScript** | Next.js 16, React 19, TypeScript strict | Looks like a real SaaS product (stronger than Streamlit for a pro-level hackathon); free deployment on Vercel; fast Turbopack builds. |
| **Styling & Icons** | **Tailwind CSS v4 + Lucide React** | `@tailwindcss/postcss`, `lucide-react` | Zero-JS CSS-first theming (`@theme`), rapid clean responsive UI, accessible shadcn-inspired component patterns. |
| **Backend API** | **FastAPI + Uvicorn (Python)** | Python 3.14.2, FastAPI, Pydantic v2 | Clean typed REST API boundary (Frontend never reads raw files/DB directly), native OpenAPI docs (`/docs`), pre-built Python 3.14 wheels. |
| **Calculation Engine** | **Pandas + OpenPyXL** | `pandas`, `openpyxl` | 100% deterministic math for Flipkart slab lookup, volumetric weight, commission %, and 18% GST separation; zero LLM math errors. |
| **Database** | **SQLite (`sqlite3` stdlib)** | Built-in Python `sqlite3` | Zero-cost, zero-setup persistent storage for audit runs, discrepancies, AI drafts, and evidence checklists; avoids heavy ORMs (SQLAlchemy/Alembic) for fast MVP iteration. |
| **Policy RAG Retriever** | **Metadata Filter + Pure-Python BM25** | Curated JSON corpus + `math` BM25 scorer | Zero external vector DB fees, <50 MB RAM (safe on free Render/HF containers and Python 3.14 without PyTorch/Chroma wheel issues), 100% deterministic clause retrieval. |
| **LLM Inference** | **Groq API (Free Tier)** | `groq` Python SDK | Ultra-fast LPU inference at ₹0 cost; supports configurable primary + fallback model chain + deterministic template fallback on `429`. |
| **Testing & Quality** | **Pytest + Ruff + ESLint + TypeScript** | `pytest`, `httpx`, `ruff`, `tsc` | Deterministic financial & deadline unit tests plus a controlled benchmark evaluation suite (precision/recall & policy citation hit-rate at zero Groq token burn, replacing heavy Ragas loops). |

### Architecture Decision Note (Why This Stack Over LangGraph + ChromaDB + Streamlit)
- **Zero Python 3.14 Dependency Risk & <120 MB RAM:** Avoids `chromadb`, `pymupdf`, `langchain`, `langgraph`, and `ragas`—which add heavy C++/Rust wheels, blow past 512 MB free-tier container RAM, and introduce unnecessary orchestration overhead for a clean 4-stage pipeline.
- **Single ₹0 AI Provider:** Uses **Groq Free Tier only** without needing an extra Gemini Embeddings API key.
- **Pro-Level Hackathon UI:** **Next.js 16 + Tailwind v4** provides a modern SaaS experience (slide-over Copilot drawer, live checklists, bilingual toggle) instead of a generic Streamlit layout, while keeping all business math cleanly isolated in **FastAPI + Pandas**.

---

## 2. System Architecture Diagram

```mermaid
flowchart TD
    User["Small Seller / Judge Browser"] --> NextUI["Next.js 16 Dashboard (TypeScript + Tailwind v4)"]
    NextUI -->|"REST JSON / Multipart CSV"| FastAPI["FastAPI Backend (/api/v1)"]

    subgraph BackendCore["Deterministic & Storage Core (Python)"]
        FastAPI --> Ingestion["CSV/XLSX Parser & Alias Normalizer"]
        Ingestion --> PandasEngine["Pandas Reconciliation Engine (Weight Slab, Volumetric, Commission, 18% GST)"]
        PandasEngine --> DeadlineEngine["Claim Deadline Calculator (14d Weight / 30d Commission)"]
        DeadlineEngine --> SQLiteDB[("SQLite DB (audits, orders, discrepancies, drafts)")]
        PandasEngine --> RateCard[("flipkart_rate_card.json")]
    end

    subgraph AIRAG["Policy Proof & Drafting Layer"]
        FastAPI --> PolicyRAG["Metadata-Filtered BM25 Retriever"]
        PolicyRAG --> PolicyKB[("flipkart_policies.json")]
        PolicyRAG --> DraftGen["Groq Draft Generator + Template Fallback"]
        DraftGen -->|"HTTPS API (Free Tier)"| GroqAPI["Groq Cloud API"]
    end

    SQLiteDB --> FastAPI
    DraftGen --> SQLiteDB
```

---

## 3. Repository & Folder Structure

```text
Seller Recovery Copilot/
├── docs/
│   ├── 01_PRD.md
│   ├── 02_TechSpec.md
│   ├── 03_AppFlow.md
│   ├── 04_Schema.md
│   ├── 05_ImplementationPlan.md
│   ├── 06_Rules.md
│   └── 07_Tracker.md
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                  # FastAPI app, CORS, lifespan DB init, routers
│   │   ├── config.py                # Pydantic settings from .env
│   │   ├── db/
│   │   │   ├── __init__.py
│   │   │   ├── database.py          # SQLite connection helper & schema DDL init
│   │   │   └── repository.py        # Parameterized CRUD queries
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── schemas.py           # Pydantic request/response & domain models
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── ingestion.py         # CSV/XLSX reading & column alias validation
│   │   │   ├── reconciliation.py    # Deterministic Pandas shipping/commission/GST engine
│   │   │   ├── deadline.py          # 14d/30d window & urgency classifier
│   │   │   ├── policy_rag.py        # Metadata-filtered BM25 Flipkart policy retriever
│   │   │   └── draft_generator.py   # Groq LLM caller + fallback chain + template safety
│   │   ├── routers/
│   │   │   ├── __init__.py
│   │   │   ├── health.py            # GET /api/v1/health
│   │   │   └── audits.py            # Audits, discrepancies, draft, status, export endpoints
│   │   └── data/
│   │       ├── flipkart_rate_card.json
│   │       ├── flipkart_policies.json
│   │       └── sample_dataset/
│   │           ├── sample_settlement.csv
│   │           └── sample_sku_catalog.csv
│   ├── tests/
│   │   ├── test_reconciliation.py
│   │   ├── test_deadline.py
│   │   ├── test_policy_rag.py
│   │   ├── test_draft_generator.py
│   │   ├── test_api_audits.py
│   │   └── test_benchmark_eval.py
│   ├── pyproject.toml
│   ├── requirements.txt
│   ├── .env.example
│   ├── .dockerignore
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   └── globals.css
│   │   ├── components/
│   │   │   ├── ui/                  # Button, Card, Badge, Modal/Drawer, Alert, Table primitives
│   │   │   ├── features/            # UploadPanel, KpiGrid, DiscrepancyTable, DraftDrawer, HistoryBar
│   │   │   └── layouts/             # TopNav, MainShell
│   │   ├── hooks/
│   │   │   └── useAuditWorkspace.ts
│   │   ├── services/
│   │   │   └── apiClient.ts         # Typed fetch client wrapping FastAPI /api/v1
│   │   ├── types/
│   │   │   └── audit.ts             # Exact TypeScript equivalents of backend schemas
│   │   └── lib/
│   │       ├── branding.ts          # Env-driven white-label name/badge config for multi-hackathon deploys
│   │       ├── formatters.ts        # INR formatting, date display helpers
│   │       └── cn.ts                # Tailwind class merger
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.ts
│   └── .env.example
├── .gitignore
└── README.md

# Local-only (gitignored, NEVER pushed to GitHub):
# docs/08_DeveloperGuide.md
```

---

## 4. REST API Specification (`/api/v1`)

All endpoints return JSON (`application/json`) except file export (`text/csv`). Standard error envelope:
```json
{
  "detail": "Human-readable error message",
  "code": "VALIDATION_ERROR"
}
```

| Method | Path | Purpose | Request | Response (`200` / `201`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Service readiness check | None | `{ "status": "ok", "database": "ok", "groq_configured": true, "primary_model": "..." }` |
| `POST` | `/api/v1/audits/sample` | Run deterministic audit on built-in Flipkart demo store | Optional JSON: `{ "seller_tier": "bronze", "reference_date": "2026-12-17" }` | `AuditDetailResponse` (created audit summary + all orders + discrepancies) |
| `POST` | `/api/v1/audits/upload` | Audit uploaded Flipkart settlement CSV/XLSX (+ optional SKU CSV) | `multipart/form-data`: `settlement_file`, optional `sku_catalog_file`, `seller_tier`, `reference_date` | `AuditDetailResponse` |
| `GET` | `/api/v1/audits` | List recent audits (newest first, limit 20) | None | `{ "audits": AuditSummary[] }` |
| `GET` | `/api/v1/audits/{audit_id}` | Fetch saved audit detail & discrepancies | Path: `audit_id` (UUID string) | `AuditDetailResponse` |
| `POST` | `/api/v1/discrepancies/{discrepancy_id}/draft` | Retrieve policy proof & generate/return cached AI draft + checklist | Optional JSON: `{ "regenerate": false }` | `DraftGenerationResponse` |
| `PATCH` | `/api/v1/discrepancies/{discrepancy_id}/status` | Update claim workflow status and/or evidence checklist state | JSON: `{ "status": "READY_TO_FILE", "checked_evidence": ["weighing_scale_photo"] }` | `DiscrepancyItem` |
| `GET` | `/api/v1/audits/{audit_id}/export` | Download actionable claims CSV for seller records | Path: `audit_id` | `text/csv` attachment (`recovery_claims_<audit_id>.csv`) |
| `GET` | `/api/v1/discrepancies/{discrepancy_id}/package` | Download ready-to-submit Claim Dossier (`.txt`) with math proof, policy citation, ticket draft & checklist | Path: `discrepancy_id` | `text/plain` attachment (`claim_pack_<order_item_id>.txt`) |

---

## 5. External Services & Free-Tier Model Strategy

### Groq Cloud API (`groq` Python SDK)
- **Authentication:** `GROQ_API_KEY` loaded from `backend/.env` via `pydantic-settings` / `python-dotenv`.
- **Model Fallback Chain (Configurable in `.env`):**
  1. `GROQ_PRIMARY_MODEL` (default: `openai/gpt-oss-20b` — fast 1,000 tps open-weight reasoning model on Groq free tier)
  2. `GROQ_FALLBACK_MODEL` (default: `qwen/qwen3.8-27b`, or `openai/gpt-oss-120b` depending on active Groq Console free-tier roster)
  3. **Deterministic Template Fallback:** If `GROQ_API_KEY` is blank, network fails, or Groq returns `429 Too Many Requests` / timeout (>12s), `draft_generator.py` seamlessly constructs a clean structured English ticket + Hinglish explanation + policy checklist using the exact Python math & retrieved policy clause, returning `generation_source: "template_fallback"` so the demo never breaks.
- **Prompt Caching / Token Budget Guard:**
  - Prompts include **only** the single disputed order's verified numbers + top 1–2 retrieved policy snippets (~600 input tokens, max 650 output tokens), staying well under Groq free-tier TPM (~8,000 TPM) and TPD (~200,000 TPD) limits.
  - Generated drafts are cached in SQLite (`complaint_drafts` table) so repeated clicks on the same order cost **0 extra Groq tokens** unless the user explicitly clicks **Regenerate**.

---

## 6. Environment Variables

### `backend/.env.example`
```env
APP_ENV=development
PORT=8000
DATABASE_PATH=./data/recovery_copilot.db
CORS_ORIGINS=http://localhost:3000
GROQ_API_KEY=your_groq_api_key_here
GROQ_PRIMARY_MODEL=openai/gpt-oss-20b
GROQ_FALLBACK_MODEL=qwen/qwen3.8-27b
GROQ_TIMEOUT_SECONDS=12
MAX_UPLOAD_MB=5
APP_BRAND_NAME=Seller Recovery Copilot
GROQ_CUSTOM_PROMPT_ADDON=
```

### `frontend/.env.example`
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_APP_NAME=Seller Recovery Copilot
NEXT_PUBLIC_TAGLINE=Hisaab Python • Proof AI
NEXT_PUBLIC_HACKATHON_BADGE=
```

---

## 7. Security & Input Safety

1. **Secrets Hygiene:** `.env` files are gitignored; `.env.example` ships placeholders only. `GET /api/v1/health` exposes only `groq_configured: bool`, never the key.
2. **Upload Validation:** Only `.csv` and `.xlsx` files up to `MAX_UPLOAD_MB` (default 5 MB) are accepted; max row cap (e.g., 5,000 rows per upload) prevents memory exhaustion.
3. **CSV Formula Injection Guard:** When exporting `recovery_claims_*.csv`, string cells starting with `=`, `+`, `-`, or `@` are safely neutralized (prefixed with `'`) so Excel does not execute formulas.
4. **Parameterized SQLite Queries:** All SQL queries use `?` parameter binding—zero string interpolation in SQL.
5. **Prompt Injection Resistance:** Seller SKU titles / notes passed to Groq are delimited inside structured JSON context and instructed to be treated strictly as untrusted data fields.

---

## 8. Technical Risks & Fallbacks

| Risk | Likelihood | Impact | Mitigation / Fallback |
| :--- | :--- | :--- | :--- |
| Groq free-tier `429` rate limit or deprecated model ID during live judging | Medium | High | Configurable `GROQ_PRIMARY_MODEL` + `GROQ_FALLBACK_MODEL`, SQLite draft caching, and instant deterministic `template_fallback` with clear UI indicator. |
| Real Flipkart CSVs have slightly different header casing/spacing | High | Medium | Header normalizer (`strip().lower().replace("_", " ")`) + explicit column alias dictionary + clear missing-column error message listing expected headers. |
| Render free tier 512MB RAM / cold-start timeout | Medium | Medium | Lightweight deps (no PyTorch/Chroma/LangChain bloat); keeps backend RAM <120MB. Can run locally (`localhost:8000` + `localhost:3000`) or deploy Backend to Render/HF Spaces + Frontend to Vercel. |
| Python 3.14 wheel build failure for obscure packages | Low | High | Strictly stick to verified Python 3.14 binary-wheel packages (`fastapi`, `uvicorn`, `pandas`, `openpyxl`, `pydantic`, `groq`, `pytest`, `httpx`, `ruff`). |
