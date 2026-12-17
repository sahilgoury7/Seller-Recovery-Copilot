# 06 — Engineering Rules & Standards

**Project:** Seller Recovery Copilot  
**Version:** 1.0  
**Date:** 2026-12-17  
**Scope:** Mandatory rules checked before every implementation task in Phase 2.

---

## 1. Core Architectural Laws

1. **Deterministic Math Only ("Hisaab Python Karega"):**
   - All rupee amounts, weight conversions, volumetric checks `(L × B × H) / 5000`, 18% GST separation, rate-card slab lookups, and claim deadline dates MUST be computed in deterministic Python/Pandas code.
   - The LLM MUST NEVER compute, estimate, or round financial figures—it receives verified numbers from Python and writes text around them.
2. **FastAPI Bridge Integrity:**
   - The Next.js frontend communicates ONLY with the FastAPI REST API (`/api/v1/*`). Never read SQLite, CSVs, or call Groq directly from Next.js server/client code.
   - Mutations (`PATCH /status`, `POST /draft`) MUST always address records by exact primary key (`discrepancy_id` / `audit_id`), never fuzzy searches like `sku + date`.
3. **Bilingual Clarity Boundary:**
   - Seller Hub Ticket Drafts (`ticket_subject`, `ticket_body_en`) MUST always be formal, polite, evidence-backed **English** suitable for Flipkart Seller Support.
   - Seller explanations (`explanation_hinglish`) MUST be simple, respectful **Hinglish** without changing any rupee/date facts.
4. **Conservative Legal Framing & Missing-Data Honesty:**
   - NEVER guarantee that Flipkart will approve or refund a claim. Always present figures as **"Estimated Potential Recoverable"** and keep submission manual/seller-approved.
   - NEVER fabricate or guess missing SKU weights/dimensions; mark incomplete rows cleanly as `INSUFFICIENT_EVIDENCE` with exact missing fields listed.

---

## 2. Python / FastAPI Coding Standards

- **Typing:** Full Python type hints everywhere (`from __future__ import annotations` where helpful); Pydantic v2 `BaseModel` for all request/response contracts; avoid loose `Any` typing.
- **Dependency Hygiene:** Keep Python packages lightweight and compatible with Python 3.14 (`fastapi`, `uvicorn`, `pandas`, `openpyxl`, `pydantic`, `pydantic-settings`, `python-dotenv`, `python-multipart`, `groq`, `pytest`, `httpx`, `ruff`). No heavy ORMs (SQLAlchemy/Alembic) or PyTorch/Chroma bloat.
- **Error Handling:**
  - All external calls (Groq API) and file I/O / parsing MUST be wrapped in `try/except` with explicit timeouts and clean HTTP error envelopes (`400`/`422` for bad CSVs, `404` for missing IDs, `template_fallback` on Groq failures).
  - Never expose raw stack traces or environment variables in API responses.
- **SQL Safety:** Always use parameterized `?` queries in `sqlite3`—zero string formatting in SQL.
- **Modularity:** Keep functions small (<50 lines), single-purpose, with shallow nesting and clear docstrings.
- **Formatting & Linting:** Run `ruff check` and `pytest` after backend changes.

---

## 3. Frontend / Next.js / TypeScript Standards

- **Folder Discipline:** Strictly follow `src/app/`, `src/components/ui/`, `src/components/features/`, `src/components/layouts/`, `src/hooks/`, `src/services/`, `src/types/`, `src/lib/`. No API calls inside raw presentational UI components.
- **Strict TypeScript:** `strict: true` in `tsconfig.json`. Zero `any`, zero unsafe unvalidated `as` casts, explicit interfaces matching `04_Schema.md`.
- **React Safety & Performance:**
  - Clean up any timers/listeners (`useEffect` cleanup).
  - Unique stable keys on mapped lists (`order_item_id` / `discrepancy_id`, never array index).
  - Keep files `< 300` lines and functions `< 50` lines; avoid prop drilling > 3 levels.
  - Handle Loading, Empty, Success, and Error states explicitly on every async boundary.
- **Styling:** Tailwind CSS v4 CSS-first variables in `globals.css`, responsive mobile-first layouts (`>= 44x44px` touch targets for primary buttons), no `!important` abuse, readable typography.
- **No Debug Junk:** Remove `console.log` statements and unused imports before committing.

---

## 4. Naming Conventions

| Context | Convention | Examples |
| :--- | :--- | :--- |
| Python files & modules | `snake_case` | `policy_rag.py`, `draft_generator.py` |
| Python classes / Pydantic models | `PascalCase` | `AuditDetailResponse`, `DiscrepancyItem` |
| Python functions & variables | `snake_case` | `calculate_billable_weight_g` |
| TypeScript component files | `PascalCase.tsx` | `DraftDrawer.tsx`, `KpiGrid.tsx` |
| TypeScript utilities / hooks | `camelCase.ts` | `apiClient.ts`, `useAuditWorkspace.ts` |
| API JSON fields | `snake_case` (matching Pydantic & `04_Schema.md`) | `overcharge_amount_inr`, `days_remaining` |
| Environment variables | `UPPER_SNAKE_CASE` | `GROQ_API_KEY`, `NEXT_PUBLIC_API_BASE_URL` |

---

## 5. Testing Standards

- **Backend Tests (`pytest`):**
  - Every reconciliation formula (dead weight vs. volumetric guard, slab boundary `500g` vs `501g`, 18% GST separation, ₹1.00 tolerance, commission % mismatch) MUST have unit tests.
  - Deadline calculations (`-1`, `0`, `3`, `4`, `7`, `8` days remaining) MUST have deterministic unit tests.
  - Policy RAG filtering MUST be tested to guarantee Weight issues never return Commission policies.
  - Groq generator MUST be tested with mocked `429` / timeout errors to prove `template_fallback` works cleanly.
  - FastAPI endpoints MUST be tested via `TestClient` with an isolated temporary SQLite database.
- **Frontend Verification:**
  - `npx tsc --noEmit` and `npm run lint` and `npm run build` MUST pass cleanly before marking frontend tasks Done.

---

## 6. Git Commit Standards

- Commit after **each completed task** (using Conventional Commits format):
  - `chore(m1-t1): scaffold backend fastapi app and health endpoint`
  - `feat(m1-t5): implement deterministic pandas reconciliation and deadline engine`
  - `feat(m2-t2): add groq draft generator with template fallback`
  - `feat(m3-t4): build claim copilot drawer with hinglish toggle and checklist`
- Never commit `.env`, `*.db` SQLite runtime files, `node_modules/`, `.venv/`, `__pycache__/`, or local-only `docs/08_DeveloperGuide.md`.
- Keep all repository commits clean on `main`; use per-hackathon branches (`hack/<event-name>`) or deployment `.env` overrides for hackathon-specific branding/prompts.

---

## 7. Things You MUST NEVER Do

1. **NEVER** put `GROQ_API_KEY` or any secret in code, frontend env vars (`NEXT_PUBLIC_*`), docs, or git commits.
2. **NEVER** let the LLM calculate or alter rupee charges, weights, GST, or deadline dates.
3. **NEVER** invent Flipkart Seller Hub APIs, fake SDKs, or claim auto-submission into Flipkart Seller Portal.
4. **NEVER** mutate or delete existing code/docs silently if requirements shift—update `/docs` first, then code.
5. **NEVER** mark a task `Done` in `07_Tracker.md` without actually running and verifying its "Done When" test/check.
6. **NEVER** proceed past a Milestone without waiting for user confirmation, and NEVER start Phase 2 before the user replies `APPROVED`.
7. **NEVER** push `docs/08_DeveloperGuide.md` (or `.env` secrets) to GitHub — keep it listed in `.gitignore`.
8. **NEVER** hardcode hackathon-specific brand names/badges directly in UI components; always read from `lib/branding.ts` + `.env` so multi-hackathon deployments require zero code duplication.
