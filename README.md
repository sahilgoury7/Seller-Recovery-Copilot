# Seller Recovery Copilot

> **Hisaab Python karega; AI sirf rule dhoondhega aur complaint likhega.**  
> *An AI-assisted financial audit & dispute-drafting copilot that helps small Indian e-commerce sellers catch Flipkart shipping/weight and commission overcharges, prevent false positives via deterministic Volumetric & 18% GST math, track 14d/30d claim deadlines, verify official policy clauses, and copy evidence-backed Seller Hub complaint drafts in seconds.*

---

## Key Highlights

- **100% Deterministic Financial Math (Zero LLM Hallucination):** Python/Pandas computes Dead vs. Volumetric Weight `(L × B × H) / 5000`, Flipkart 500g slab lookups (`Local` / `Zonal` / `National`), Seller Tier rates (`Bronze`–`Platinum`), Category Commissions, and 18% GST separation.
- **False-Positive Protection:** Orders legitimately billed on Volumetric Weight (`OI9007`, `OI9008`) are verified safe (`VOLUMETRIC_VERIFIED`) so sellers never damage Seller Hub account health with invalid claims.
- **Missing-Data Honesty Guard:** Rows lacking SKU dimensions/weights across both settlement and catalog files are flagged `INSUFFICIENT_EVIDENCE` (`OI9010`) — never guessed.
- **Urgent Claim Deadline Engine:** Automatically tracks **14-day** Weight Dispute windows and **30-day** Commission Dispute windows, sorting `CRITICAL` (`<= 3 days`), `WARNING` (`<= 7 days`), `SAFE`, and historical `EXPIRED` rows.
- **Metadata-Filtered Policy RAG + Groq AI Copilot:** Strictly isolates Weight vs. Commission Flipkart rules via BM25 retrieval, citing exact Policy IDs (`FK-WT-01`, `FK-COM-01`, `FK-GST-01`) and clickable Seller Hub help links, then drafts:
  - Formal **English** Seller Support tickets (`Subject` + `Body`)
  - Simple **Hinglish / English** seller explanations
  - Interactive **Evidence Checklist** + downloadable **Claim Pack (`.txt`)** + **Claims CSV Export**
  - Automatic `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` → deterministic `template_fallback` safety chain (verified offline and on `429` limits) + SQLite draft caching.
- **White-Label Multi-Hackathon Config:** Rebrand app name, tagline, hackathon badge, and LLM system prompt add-ons purely via `.env` variables without editing source code.

---

## System Architecture

```mermaid
flowchart TD
    Seller["Seller / Hackathon Judge Browser"] --> UI["Next.js 16 Dashboard (TypeScript + Tailwind v4)"]
    UI -->|"REST JSON / Multipart Upload"| API["FastAPI Backend (/api/v1)"]

    subgraph Core["Deterministic Audit & Storage Core (Python 3.14)"]
        API --> Ingest["CSV/XLSX Parser & Header Alias Normalizer"]
        Ingest --> Recon["Pandas Reconciliation (Volumetric, Slab, Commission, 18% GST)"]
        Recon --> SLA["Claim Deadline Engine (14d Weight / 30d Commission)"]
        SLA --> DB[("SQLite DB (Audits, Orders, Discrepancies, Drafts)")]
    end

    subgraph Copilot["Policy Proof & Drafting Layer"]
        API --> RAG["Metadata-Filtered BM25 Retriever"]
        RAG --> KB[("flipkart_policies.json")]
        RAG --> GroqGen["Groq SDK + Template Fallback"]
        GroqGen -->|"Free-Tier LPU Inference"| Groq["Groq Cloud API"]
    end

    DB --> API
    GroqGen --> DB
```

---

## Tech Stack

| Layer | Technology | Why |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Lucide Icons | Responsive Light/Dark Fintech workspace, slide-over Claim Copilot drawer, `tabular-nums` alignment, Vercel-ready |
| **Backend API** | Python 3.14, FastAPI, Pydantic v2, Uvicorn | Strict REST API bridge, typed schemas, automatic OpenAPI docs at `/docs` |
| **Reconciliation** | Pandas, OpenPyXL | Exact CSV/XLSX normalization, volumetric guards, 18% GST math, CSV injection neutralization |
| **Policy RAG** | Metadata-filtered pure-Python Okapi BM25 | Zero vector-DB cost, `<120 MB` container memory footprint, 100% Top-1 policy match |
| **LLM Inference** | Groq SDK (`openai/gpt-oss-20b` primary, `qwen/qwen3.8-27b` fallback) | Free-tier inference + SQLite caching + deterministic offline template fallback |
| **Persistence** | SQLite (`sqlite3` stdlib) | Zero-setup persistent storage for audit history, drafts, checklists, and `FILED` workflow state |

---

## Quick Local Setup (Windows / macOS / Linux)

### 1. Prerequisites
- **Python 3.12+** (tested on Python 3.14.2)
- **Node.js 20+** and **npm**
- A free **Groq API Key** from [Groq Console](https://console.groq.com/) *(optional — if omitted, the app seamlessly uses deterministic `template_fallback`)*

### 2. Backend Setup (`backend/`)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and add your key:

```env
GROQ_API_KEY=your_real_groq_api_key_here
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

Start the FastAPI backend:

```powershell
uvicorn app.main:app --reload --port 8000
```

*(API docs available at `http://127.0.0.1:8000/docs` and health check at `http://127.0.0.1:8000/api/v1/health`.)*

### 3. Frontend Setup (`frontend/`)

Open a second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## Multi-Hackathon White-Labeling & Cloud Deploy

### Rebrand Without Editing Code
Override environment variables in `frontend/.env.local` and `backend/.env` (or in Vercel / Render dashboards):

| Variable | File / Service | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_NAME` | `frontend/.env.local` | Custom project title across Sidebar, browser tab, and headers |
| `NEXT_PUBLIC_TAGLINE` | `frontend/.env.local` | Header badge text (default: `Hisaab Python • Proof AI`) |
| `NEXT_PUBLIC_HACKATHON_BADGE` | `frontend/.env.local` | Optional event/sponsor pill shown in TopNav |
| `APP_BRAND_NAME` | `backend/.env` | Brand returned by `/api/v1/health` and OpenAPI title |
| `GROQ_CUSTOM_PROMPT_ADDON` | `backend/.env` | Inject hackathon-specific tone or rubric instructions into Groq drafts |

### Deployment Options
- **Backend on Render (Blueprint):** Root `render.yaml` deploys `backend/` cleanly on Render's free Python tier (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
- **Backend via Docker (HF Spaces / Railway / Fly.io):** Use `backend/Dockerfile` + `backend/.dockerignore`:
  ```powershell
  cd backend
  docker build -t seller-recovery-api .
  docker run --rm -p 8000:8000 --env-file .env seller-recovery-api
  ```
- **Frontend on Vercel:** Import repo in Vercel, set Root Directory to `frontend`, and configure `NEXT_PUBLIC_API_BASE_URL` pointing to your live backend URL (add that Vercel URL to backend `CORS_ORIGINS`).

---

## Verification & Quality Checks

| Check | Command | Observed Result |
| :--- | :--- | :--- |
| **Backend Tests & Benchmark** | `cd backend; pytest -v` | **38 passed** (Math, Volumetric/GST guards, Deadlines, BM25 RAG, Groq fallbacks, FastAPI endpoints, `100%` precision/recall, `0%` FP, `100%` Top-1 RAG accuracy) |
| **Backend Lint** | `cd backend; ruff check app tests scripts` | **All checks passed!** |
| **Frontend Types, Lint & Build** | `cd frontend; npx tsc --noEmit; npm run lint; npm run build` | **0 TypeScript / ESLint errors**, Next.js 16 Turbopack production build clean |
| **Clean-DB End-to-End Smoke** | `python backend/scripts/smoke_e2e.py` | **Passed in `4.07s`** against live clean boot (`groq_llm` / `openai/gpt-oss-20b`, upload `422` & `201`, checklist persistence, CSV + `.txt` exports) |

---

## 3-Minute Hackathon Demo Script

> **Goal:** Take judges from problem hook → 1-click audit → false-positive proof → live Groq complaint package in under 180 seconds.

- **0:00 – 0:30 | Hook & Problem**
  - *"Meet Ramesh, a small Flipkart seller shipping 500 orders a month. Marketplaces silently charge a 1 kg shipping slab on a 350 g parcel or apply a higher commission %—costing ₹8,000–₹15,000 every month. Excel VLOOKUPs miss volumetric weight and 18% GST, while dense English rules cause sellers to miss Flipkart's strict 14-day dispute window."*
  - *"Our rule: **Hisaab Python karega; AI sirf rule dhoondhega aur complaint likhega.**"*

- **0:30 – 1:10 | 1-Click Demo Store & Deadline Triage**
  - Open **Upload & Demo** (show drag-drop CSV/XLSX + Seller Tier pills), then click **`Load Flipkart Demo Store`**.
  - Point to the crimson **Deadline Alert Banner** (*`OI9003 — Expires in 1 day, ₹59.00 at risk`*) and the 4 Bento KPI cards (**₹526.28** Active Estimated Potential Recoverable across 12 orders, **3 Urgent Claims**, **Weight vs. Commission** breakdown, and **2 False-Positives Prevented**).

- **1:10 – 1:50 | False-Positive & Honesty Guards**
  - Click the **`Volumetric Safe`** filter pill → open **`OI9007`**: show that although dead weight is 350 g, its large box `(35×25×20 / 5000 = 3.5 kg)` makes the 3.5 kg slab *legitimate* — our system protects seller account health by **not** flagging it.
  - Click **`Needs Weight`** (`OI9010`): show **Missing Input Data (Honesty Guard)** — zero silent guesswork.
  - Mention **`OI9006`** (`2 claims` badge) demonstrating Weight + Commission dual-discrepancy tracking on a single order.

- **1:50 – 2:35 | Slide-Over Claim Copilot Drawer (`OI9003`)**
  - Click **`Open OI9003 Now`** in the top banner. Walk through **Sections A–E**:
    1. **A. Math Proof (Python):** Side-by-side `Expected (0-500g)` vs `Billed (501-1000g)` + `Diff ₹50.00 + 18% GST ₹9.00 = ₹59.00`.
    2. **B. Policy Proof (RAG):** `FK-WT-01` clause snippet + clickable Seller Hub URL.
    3. **C. Simple Explanation:** Toggle **`Hinglish | English`** so the seller understands the charge immediately.
    4. **D. Groq Ticket Draft:** Formal English ticket ready to paste — click **`Copy Ticket`** (dark-slate toast confirms) and show **`Pack .txt`** download.
    5. **E. Evidence Checklist:** Tick the required photo/label boxes (auto-upgrades eligibility to `VERIFIED_ELIGIBLE`) and click **`Mark Filed`** → reload page to show SQLite persistence.

- **2:35 – 3:00 | Custom Upload, Export & Close**
  - Briefly show **`Export CSV`** (with Excel formula-injection protection) and **`Upload & Demo`** (`Max 5 MB` CSV/XLSX validation).
  - Close with positioning: *"Existing enterprise suites charge subscriptions just to report leaks. Seller Recovery Copilot gives every small Indian seller Detection → Deadline Alert → Policy Proof → Ready-to-Send Ticket in 30 seconds."*

---

## Pitch Talking Points

1. **Deterministic Trust First:** Zero LLM math — Python handles every slab boundary (`500 g` vs `501 g`), volumetric check, 18% GST split, and `₹1.00` rounding tolerance.
2. **Account-Health Protection:** Actively filters out legitimate volumetric billings (`VOLUMETRIC_VERIFIED`) and missing-dimension rows (`INSUFFICIENT_EVIDENCE`), plus disables filing on closed `EXPIRED` windows.
3. **Last-Mile Bilingual Actionability:** Small Indian sellers get clarity in Hinglish/English, while Flipkart Seller Support receives crisp, policy-cited formal English tickets.
4. **Resilient ₹0 Architecture:** Lightweight FastAPI + SQLite + pure-Python BM25 RAG runs under 120 MB RAM on free cloud containers, with automatic Groq fallback + offline deterministic templates.

---

## Likely Judge Questions & Answers

**Q1. Why not let an LLM analyze the CSV directly?**  
LLMs frequently hallucinate arithmetic, forget `L×B×H/5000` volumetric checks, and miscalculate 18% GST over base shipping fees. One wrong rupee figure gets a seller's dispute rejected. Our strict boundary ensures Python computes 100% of numbers deterministically, while BM25 RAG + Groq only retrieves policy citations and drafts language around verified facts.

**Q2. What happens if Flipkart charges extra because of a bulky box (Volumetric Weight)? Won't this spam Seller Support with false disputes?**  
No. Our engine calculates `billable_weight = max(dead_weight_g, volumetric_weight_g)` first. Orders like `OI9007` (350 g dead weight, 3,500 g volumetric) are classified `VOLUMETRIC_VERIFIED`, excluded from recoverable totals, and shown with a clear explanation so sellers avoid invalid tickets.

**Q3. How do you handle real Flipkart settlement CSVs whose columns vary slightly?**  
`ingestion.py` normalizes headers (stripping whitespace/punctuation/casing) across flexible aliases (e.g., `order_item_id` / `Order Item ID` / `item_id`, `local` / `regional` / `zonal`), supports both `.csv` and `.xlsx`, merges optional SKU Weight/Dimension catalogs cleanly, and returns an actionable `422` listing exact missing columns if a file is malformed.

**Q4. Why didn't you auto-submit tickets straight into Flipkart Seller Central?**  
Auto-submission requires seller portal credentials, brittle browser scraping, and CAPTCHA workarounds—and violates our ethical compliance & human-in-the-loop principle. Instead, sellers always review math, verify physical evidence (weighing scale photo + label), and copy/submit with one click.

**Q5. Why pure-Python BM25 RAG instead of Pinecone/ChromaDB + LangChain?**  
Our policy knowledge base is structured, curated domain clauses (`Weight`, `Commission`, `GST`). Metadata filtering (`discrepancy_type` + `marketplace`) plus Okapi BM25 achieves **100% Top-1 policy accuracy** with **zero cross-category contamination**, sub-millisecond latency, zero external vector DB cost, and `<120 MB` RAM—avoiding heavy C++/PyTorch container bloat on free tiers.

**Q6. What happens during a live demo if Groq's free-tier API hits a `429` rate limit or network outage?**  
First, generated drafts are cached in SQLite so repeat views cost zero API calls. Second, `draft_generator.py` automatically cascades from `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` → a deterministic policy-backed `template_fallback` that produces clean English tickets and Hinglish summaries even offline, clearly badged in the UI.

**Q7. Why is the total recoverable amount (`₹526.28`) smaller than the sum of all raw mismatches (`OI9009`, `OI9010`)?**  
Conservative accounting: `OI9009` (`₹59.00`) is past the 14-day window (`EXPIRED`), and `OI9010` lacks SKU dead weight (`INSUFFICIENT_EVIDENCE`). We never inflate KPI numbers with expired or unverified claims, and always label figures as *Estimated Potential Recoverable* without guaranteeing payout.

**Q8. How would you scale this beyond Flipkart Non-FBF to Amazon India and Meesho?**  
Reconciliation rules, rate cards, and policies are decoupled into JSON adapters (`flipkart_rate_card.json`, `flipkart_policies.json`) and an `OrderIngestionAdapter` + `PolicyRAG` metadata filter (`marketplace="flipkart"`). Adding Amazon Easy Ship or Meesho requires only a column-mapping preset, rate-card JSON, and policy JSON—with zero changes to the UI or workflow engine.

**Q9. Can a seller's Excel export run malicious formulas if a SKU title starts with `=` or `+`?**  
No. Our `/export` endpoint applies CSV formula-injection neutralization, prefixing leading `=`, `+`, `-`, or `@` characters before returning `recovery_claims_<audit_id>.csv`.

**Q10. How did you verify accuracy without manually checking every row?**  
We built a deterministic pytest suite (**38 tests**) covering 500 g vs 501 g slab boundaries, volumetric weight guards, 18% GST math, 14d/30d deadline boundaries (`-1`, `0`, `3`, `4`, `7`, `8` days), RAG cross-category isolation, mocked `429` fallback chains, SQLite roundtrips, and a benchmark evaluation suite verifying **100% detection precision/recall** and **0% false positives**.
