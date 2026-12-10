# MedSurge: Predictive Medicine Stockout & Smart Redistribution Decision Layer

[![Next.js 15](https://img.shields.io/badge/Next.js-15%20App%20Router-black.svg)](https://nextjs.org/) [![TypeScript](https://img.shields.io/badge/TypeScript-Strict-blue.svg)](https://www.typescriptlang.org/) [![SQLite](https://img.shields.io/badge/Database-node%3Asqlite-003B57.svg)](https://nodejs.org/api/sqlite.html) [![Vitest: 33 Passed](https://img.shields.io/badge/tests-33%20passed%20(100%25)-brightgreen.svg)]() [![Playwright: 9 Passed](https://img.shields.io/badge/E2E-9%2F9%20routes%20passing-brightgreen.svg)]() [![AI: Gemini](https://img.shields.io/badge/AI-Gemini%20(%40google%2Fgenai)-4285F4.svg)](https://ai.google.dev/)
![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white)![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?logo=tailwindcss&logoColor=white)![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white)![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white)

**MedSurge** is an AI-assisted clinical supply-chain decision layer built to predict medicine stockouts before shelves empty and redistribute existing surplus across pharmacies, wholesalers, stockists, CNFs, and manufacturers to stop them.

It bridges the gap between **raw pharmacy ledger history** and **human-verified clinical action** by unifying censoring-corrected demand forecasting, residual-bootstrapped Monte Carlo risk simulation, constraint-verified lateral redistribution, atomic emergency stock holds, and guardrailed Gemini explanation briefs — all in a single TypeScript process.

<div align="center">

| <b style="font-size:24px; font-family:monospace;">33</b><br/><span style="font-size:10px; letter-spacing:1.5px; font-weight:600;">NETWORK NODES (5 TIERS)</span> | <b style="font-size:24px; font-family:monospace;">30 × 156</b><br/><span style="font-size:10px; letter-spacing:1.5px; font-weight:600;">ITEMS × WEEKS HISTORY</span> | <b style="font-size:24px; font-family:monospace;">12</b><br/><span style="font-size:10px; letter-spacing:1.5px; font-weight:600;">HAND-WRITTEN ALGORITHMS</span> | <b style="font-size:24px; font-family:monospace;">33 + 9</b><br/><span style="font-size:10px; letter-spacing:1.5px; font-weight:600;">UNIT + E2E TESTS PASSING</span> |
| :---: | :---: | :---: | :---: |

</div>

---

## The Problem: Why Stockouts & Expiry Waste Happen Together

1. **Demand Censoring & Intermittent Spikes:** Pharmacy sales drop to zero whenever a shelf empties, causing naive averages to under-forecast future demand. Meanwhile, critical biologics (such as insulin and rabies immunoglobulin) exhibit intermittent burst patterns that require ADI / CV² routing between Holt seasonal decomposition and Croston-SBA.
2. **Overstock-Driven vs. Shortage-Driven Transfers:** Literature shows most facility transfers react to overstock rather than predicted stockouts. Moving inventory blindly without checking donor reorder-point (ROP) headroom, cold-chain parity, 40 km transport caps, and arrival shelf life simply shifts a shortage from one facility to another.
3. **Commercial Bias & Double-Allocation in Emergencies:** Standard vendor rankings prioritize discounts and credit terms over clinical urgency, and concurrent emergency requests against the same batch can double-allocate scarce vials without an atomic database lock.

---

## System Architecture

```mermaid
flowchart TD
    subgraph S1 ["Stage 1: Demand Censoring & Classification"]
        HIST["156-Week Sales & Stockout Ledger"] --> CENS["censoring.ts (Impute Stockout Zeros)"]
        CENS --> CLASS["classify.ts (ADI / CV² Quadrant)"]
        CLASS -->|Smooth / Seasonal| HOLT["forecast.ts (holtSeasonal)"]
        CLASS -->|Intermittent / Lumpy| CROS["forecast.ts (crostonSBA)"]
    end

    subgraph S2 ["Stage 2: Risk & Expiry Simulation"]
        HOLT --> MC["montecarlo.ts (2,000 Lead-Time Trials)"]
        CROS --> MC
        MC --> RISK["P(stockout), Days of Cover & Expected Shortfall"]
        MC --> EXP["expiry.ts (Batch Sell-Through & FEFO Ladder)"]
        RISK --> ATTR["attribute.ts & affected.ts (Cause & Exposure)"]
    end

    subgraph S3 ["Stage 3: Constrained Redistribution & Procurement"]
        RISK --> TRANS["transfer.ts (Donor ROP, 40km, Cold-Chain, B/C Gates)"]
        EXP --> TRANS
        RISK --> PROC["reorder.ts (VEN Base-Stock Capped at Expiry)"]
        HIST --> ANOM["anomaly.ts (EWMA + CUSUM Outbreak Detector)"]
    end

    subgraph S4 ["Stage 4: Emergency Holds & Guardrailed AI"]
        EMERG["emergency.ts (Commercially Blind Lexicographic)"] --> GATE["substitute.ts (Exact Salt + Release-Type Gate)"]
        GATE --> LOCK["holds.ts (SQLite BEGIN IMMEDIATE 20m Freeze)"]
        ATTR --> GEM["gemini.ts (Fact-Block Only · Temp 0 · Numeric Token Check)"]
    end
```

---

## Core Features, Routes & API Surface

| Core Feature | Route | Endpoint(s) |
|---|---|---|
| **Landing & System Overview** | `/` | — |
| **Operational Command Center** | `/command-center` | `GET /api/risk`, `POST /api/query` |
| **Predictive Stockout Intelligence** | `/stockout` | `GET /api/risk` |
| **Medicine Expiry Intelligence** | `/expiry` | `GET /api/expiry`, `POST /api/expiry` |
| **Smart Resource Redistribution** | `/transfers` | `GET /api/transfers`, `PATCH /api/transfers` |
| **Intelligent Procurement Planning** | `/procurement` | `GET /api/procurement`, `POST /api/procurement` |
| **AI Decision Intelligence** | Decision Brief drawer (every screen) | `GET /api/decision`, `POST /api/simulate-whatif` |
| **Emergency Search & Holds** | `/emergency` | `GET /api/emergency-search`, `GET/POST/DELETE /api/holds` |
| **Trends, Outbreaks & Scenarios** | `/trends` | `GET /api/trends`, `POST /api/scenario` |
| **Health Check** | — | `GET /api/health` |

---

## How to Use the Website & How Everything Connects

Every screen in MedSurge reads from the same SQLite state (`medsurge.db`) scoped to the active signed **Persona** (`medsurge_session` `HttpOnly` cookie, defaulting to `analyst` in interactive demo mode), and every risk number connects directly into the **Decision Brief** and **Redistribution / Hold** workflows. Demo personas are self-selectable. There is no real authentication. Production would use OIDC or SSO.

```mermaid
flowchart LR
    TOP["Top Bar: Global Search · Persona Switcher · Emergency"] --> CC["/command-center (KPIs, NL Query, Map, Act Now)"]
    TOP --> EM["/emergency (Commercially Blind Search & 20m Holds)"]
    CC -->|Click any KPI / Row / Map Node| DB["AI Decision Brief Drawer (6 Parts + What-If Slider)"]
    CC -->|Run Worked Example| DB
    SO["/stockout (30x20 Heatmap & Forecast)"] -->|Inspect Cell| DB
    EX["/expiry (60d Batch Timeline)"] -->|Surplus / Near-Expiry| TR["/transfers (Approve B→A Moves & View Refusals)"]
    TR -->|Remaining Shortfall| PR["/procurement (Transfer-vs-Purchase Split & POs)"]
    TR_P["/trends (NL Scenario Simulator, Suppression & Outbreaks)"]
```

### 1. Top Bar & Persona Switching (Every App Screen)
- **Persona Switcher:** Switch between `Platform Analyst` (all 33 nodes aggregated, default in interactive demo mode; gated by `DEMO_ACCESS_CODE` when configured) and individual facilities (`Hebbal Hospital Pharmacy`, `Yelahanka Chemist`, `Facility A`, `Central Belt Wholesaler 1`, `North Bangalore Stockist`). Switching updates the signed `medsurge_session` cookie and scopes every table, KPI, heatmap, and query to that node.
- **Global Search:** Typing a salt or brand name in the top search bar jumps straight to `/emergency?q=...`.
- **Emergency Button:** Red-accented shortcut directly to `/emergency` from any page.

### 2. Command Center (`/command-center`)
- **Natural-Language Query (`POST /api/query`):** Ask questions like *"Which vital medicines run out within 7 days?"*. Gemini (or the deterministic fallback) emits a Zod-validated JSON filter—never raw SQL—and displays both the parsed filter and scoped matching rows.
- **Run the Problem-Statement Example:** Switches context to `Facility A` and opens the `fac-a::med-x` Decision Brief showing the 4.0-day stockout prediction and the `Facility B → Facility A` transfer recommendation.
- **Simulated Clock & Act Now Queue:** Click **Advance +1 Day** to watch days-of-cover erode across the ranked queue; click any row, KPI tile, or Bangalore map pin to open the **Decision Brief Drawer**.

### 3. AI Decision Brief Drawer (Opened from Any Number)
Every number opens a 6-part slide-over drawer (`GET /api/decision` + `POST /api/simulate-whatif`):
1. **Recommended Action** (with `cache` / `gemini` / `template` source badge)
2. **Rejected Alternative** (why waiting or buying was rejected)
3. **Why Shortage May Occur** (deterministic cause tree + fact-checked phrasing)
4. **Affected Facilities** (`affectedNodes`: shared-supplier nodes, nodes unable to cover lateral requests, and served areas)
5. **Statistical Proof** (method, ADI/CV² class, MAPE, ROP, and 26-week actual + 12-week forecast chart)
6. **Interactive What-If Sliders** (adjust `Demand Δ%` and `Lead Time Δ days` to re-run Monte Carlo risk live)

### 4. Predictive Stockout (`/stockout`), Expiry (`/expiry`) & Redistribution (`/transfers`)
- **Predictive Stockout (`/stockout`):** As `Platform Analyst`, inspect the `30 × 20` Medicine × Node days-of-cover heatmap (or a dense `34px`-row table for single-node personas), filter by severity (`≤4d`, `5–7d`, `>7d`), and view the 26w history + 12w confidence cone (`GET /api/risk`).
- **Medicine Expiry (`/expiry`):** View batches expiring within 60 days with `<70%` sell-through probability and click **Draft Action** (`POST /api/expiry`) for FEFO sell-first, transfer, discount, or return guidance.
- **Smart Redistribution (`/transfers`):** Inspect lateral transfer arcs on the Bangalore SVG map, adjust units, and click **Approve** (`PATCH /api/transfers`)—which updates stock and visibly drops receiver risk—or expand **Constraint-Rejected Proposals** to see exact solver refusals (e.g., donor ROP breach, `>40 km`, cold-chain mismatch).

### 5. Procurement (`/procurement`), Emergency Holds (`/emergency`) & Trends (`/trends`)
- **Intelligent Procurement (`/procurement`):** Review the **Transfer-vs-Purchase Split** KPI row (`Covered by Lateral Transfer` vs. `Genuinely Needs New Purchase`) above the VEN base-stock order table and click **Place Order** (`POST /api/procurement`).
- **Emergency Search & Holds (`/emergency`):** Toggle between **Emergency Mode** (commercially blind ETA → Units → Match → Area Preference ranking) and **Normal Mode** (TOPSIS with discount weight slider). Inspect the **Substitute Rule Gate** (showing approved matches and rejected decoys with the exact failed field), expand **Why ranked #N**, and click **Place Hold** (`POST /api/holds`) to lock batch units atomically (`BEGIN IMMEDIATE`) with a live 20-minute countdown timer.
- **Trends & Reports (`/trends`):** Run the **Natural-Language Scenario Simulator** (`POST /api/scenario`) to compare before/after network risk, inspect **District Demand** cards (with `<5 vendors` or `>40% share` cells visibly suppressed), and review the **EWMA + CUSUM Outbreak Detector**, **3-Year Impact Comparison**, and **Seasonality Heatmap**.

---

## Quick Start

```bash
git clone https://github.com/harxh1t/medsurge.git
cd medsurge
npm install
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables & Production Configuration

MedSurge boots and passes all tests with **no API key present** using [data/ai-cache.json](data/ai-cache.json) and deterministic TypeScript templates.

```bash
cp .env.local.example .env.local
```

- `GOOGLE_AI_STUDIO_API_KEY` *(optional)* — enables live Gemini phrasing, NL query parsing, and NL scenario parsing via `@google/genai`.
- `GEMINI_MODEL` *(optional)* — overrides the default Gemini model (`gemini-3.5-flash-lite`).
- `MEDSURGE_SESSION_SECRET` *(required in production, ≥32 chars)* — HMAC-SHA256 signing key for `medsurge_session` `HttpOnly` cookies (in local dev, an ephemeral CSPRNG secret is shared across routes).
- `DEMO_ACCESS_CODE` *(optional)* — when set, switching to the network-wide `analyst` persona requires a matching access code.
- `TRUST_PROXY=1` *(optional)* — enable only behind a trusted reverse proxy (e.g., Render) to read `x-real-ip` / `x-forwarded-for` for rate limiting.

Restart `npm run dev` after updating `.env.local`. Never commit `.env.local`.

### Reset, Build & Test Commands

```bash
# Reset SQLite database to the deterministic seeded state (seed = 20261209)
npm run demo:reset

# Production build (Next.js 15 + TypeScript + ESLint)
npm run build

# Unit & security regression tests (Vitest — 5 suites, 33 tests)
npm test

# End-to-end route, console-error & responsive checks (Playwright — 9 tests)
npx playwright test tests/e2e.spec.ts
```

> **Security & Demo Architecture:** See [SECURITY.md](SECURITY.md) for details on signed `HttpOnly` demo sessions, anonymous SSR isolation, CSRF + exact `application/json` checks, bounded in-memory rate limiting, enforced production CSP, and atomic SQLite transactions (`node:sqlite`, requires Node `>=22.13`).

---

## Problem-Statement Worked Example

Facilities **A, B, and C** are deterministically seeded with Medicines **X, Y, and Z** (`5 / 100 / 20`, `80 / 10 / 15`, `20 / 15 / 120` units):
- **Facility A** is predicted to run out of **Medicine X** in **4.0 days**.
- **Facility B** holds **100 units**, part of which will expire before local consumption.
- **Facility C** is held back because transferring from C would drop it below its own safety threshold.

Click **"Run the problem-statement example"** on `/command-center` (or run `npm test` for `tests/worked-example.test.ts`) to observe the 4-day prediction and the constraint-verified **Facility B → Facility A** transfer proposal.

---

## Hand-Written Algorithms (`lib/algo/*`)

1. **`censoring.ts`** — Imputes stockout-censored zero-sales weeks from uncensored neighbours.
2. **`classify.ts`** — Syntetos-Boylan-Croston ADI / CV² demand quadrant classification.
3. **`forecast.ts`** — Classical multiplicative decomposition + Holt linear trend (`holtSeasonal`) and Croston-SBA (`crostonSBA`).
4. **`montecarlo.ts`** — Residual bootstrap Monte Carlo simulation over empirical vendor lead times.
5. **`reorder.ts`** — VEN service-level base-stock policy capped at batch expiry consumption.
6. **`expiry.ts`** — Batch sell-through probability and FEFO action ladder (`sell_first`, `transfer`, `discount`, `return`, `escalate`).
7. **`transfer.ts`** — Constrained greedy redistribution matcher with donor ROP, 40 km radius, cold-chain parity, arrival shelf-life, and benefit-vs-cost gates.
8. **`topsis.ts`** — TOPSIS multi-criteria vendor ranking for normal procurement mode.
9. **`emergency.ts`** — Commercially blind lexicographic ranking (`ETA → Units → Substitute Match → Area Doctor Preference`).
10. **`substitute.ts`** — Hard rule gate on salt composition, strength, dosage form, and release type (rejects decoys and names the failed field).
11. **`anomaly.ts`** — EWMA + CUSUM outbreak detector over seasonal residuals.
12. **`attribute.ts` & `affected.ts`** — Deterministic cause attribution tree and `affectedNodes` exposure computation.

---

## AI Layer & Safety Guardrails (`lib/ai/*`)

- **Strict Division of Labour:** The model never produces a number, and the code never produces prose when AI/cache is available. All numeric metrics are computed in TypeScript and passed in a JSON fact block at `temperature: 0`.
- **Numeric Token Verification:** Every Gemini response is scanned for numeric tokens; if any number absent from the fact block appears, the response is discarded and replaced by the template.
- **Zod-Validated Structured Outputs:** Natural-language queries (`/api/query`) emit a strict JSON filter object executed under `viewerNodeId` scoping (never SQL). Scenario sentences (`/api/scenario`) parse into clamped simulation parameters with clamped fields shown explicitly.
- **Resolution Order:** `data/ai-cache.json` → live Gemini (when `GOOGLE_AI_STUDIO_API_KEY` is configured) → deterministic template. Every AI-backed output labels its source (`cache` | `gemini` | `template`).

---

## What Is Synthetic or Mocked

- **Dataset:** 33 synthetic Bangalore nodes (2 factories, 2 CNFs, 4 stockists, 5 wholesalers, 20 retailers including Facilities A, B, C) and 30 medicines across 156 weeks (`2023-12-11` to `2026-12-08`), generated deterministically with `mulberry32(20261209)`.
- **Verification & Sync:** GSTIN structure and mod-36 checksums are validated in code; government drug-licence / GST portal lookups and MARG ERP sync are mocked.
- **Prescriber & Financial Privacy:** `doctor_pref` stores simulated area-level brand shares only; zero patient, prescriber, cost, margin, or revenue columns exist in the schema.
- **District Suppression:** Trend cells with fewer than 5 contributing vendors or >40% single-vendor share are visibly suppressed.

---

## Future Roadmap

1. **Live ERP & e-Aushadhi Connectors:** Replace mocked MARG ERP sync with incremental webhook/CSV ingestion adapters for hospital pharmacy and district warehouse ledgers.
2. **Real-Time Traffic & Cold-Chain Telemetry:** Integrate live urban travel-time APIs for dynamic ETA updates and IoT cold-chain excursion logs for biologics transfers.
3. **Automated Drug-Licence & CDSCO Salt Registry Sync:** Connect GSTIN and state drug-control verification hooks alongside periodic CDSCO salt/formulation updates.
4. **Multi-District Federated Aggregation:** Extend the ≥5-vendor / ≤40%-share privacy suppression engine across multiple districts for state-level outbreak early warning.
