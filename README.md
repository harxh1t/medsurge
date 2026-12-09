# MedSurge

**MedSurge** is a predictive decision layer for Indian medicine supply chains that forecasts stockouts before shelves empty and redistributes existing surplus to stop them — with a deterministic cause, a Monte Carlo probability, and a human in the loop.

## Setup (Zero API Key Required)

```bash
npm install
npm run seed
npm run dev
```

To reset the database to the deterministic seeded state (`seed = 20261209`):

```bash
npm run demo:reset
```

To run the production build and full test suite:

```bash
npm run build
npm test
```

## Core Features & API Surface

| Core Feature | Route | Endpoint |
|---|---|---|
| Predictive Stockout Intelligence | `/stockout` | `GET /api/risk` |
| Medicine Expiry Intelligence | `/expiry` | `GET /api/expiry`, `POST /api/expiry` |
| Smart Resource Redistribution | `/transfers` | `GET /api/transfers`, `PATCH /api/transfers` |
| Intelligent Procurement Planning | `/procurement` | `GET /api/procurement`, `POST /api/procurement` |
| AI Decision Intelligence | Decision Brief drawer (every screen) | `GET /api/decision` |
| Emergency Search & Holds | `/emergency` | `GET /api/emergency-search`, `GET/POST/PATCH /api/holds` |
| Natural-Language Query | Command Center bar | `POST /api/query` |
| Trends & Scenario Simulator | `/trends` | `GET /api/trends`, `POST /api/scenario` |
| Health Check | — | `GET /api/health` |

## Algorithms (`lib/algo/*`)

1. `censoring.ts` — Imputes stockout-censored zero-sales weeks from uncensored neighbours.
2. `classify.ts` — Syntetos-Boylan-Croston ADI / CV² demand quadrant classification.
3. `forecast.ts` — Classical multiplicative decomposition + Holt linear trend (`holtSeasonal`) and Croston-SBA (`crostonSBA`).
4. `montecarlo.ts` — Residual bootstrap Monte Carlo simulation over empirical vendor lead times.
5. `reorder.ts` — VEN service-level base-stock policy capped at batch expiry consumption.
6. `expiry.ts` — Batch sell-through probability and FEFO action ladder (`sell_first`, `transfer`, `discount`, `return`, `escalate`).
7. `transfer.ts` — Constrained greedy redistribution matcher with donor ROP, 40 km, cold-chain, shelf-life, and benefit-vs-cost gates.
8. `topsis.ts` — TOPSIS multi-criteria vendor ranking for normal procurement mode.
9. `emergency.ts` — Commercially blind lexicographic ranking (ETA → units → substitute match → doctor preference).
10. `substitute.ts` — Hard rule gate on salt composition, strength, dosage form, and release type.
11. `anomaly.ts` — EWMA + CUSUM outbreak detector over seasonal residuals.
12. `attribute.ts` & `affected.ts` — Deterministic cause attribution tree and affected-facility exposure computation.

## What Is Synthetic or Mocked

- **Dataset:** 33 synthetic Bangalore nodes (2 factories, 2 CNFs, 4 stockists, 5 wholesalers, 20 retailers including Facilities A, B, C) and 30 medicines across 156 weeks (`2023-12-11` to `2026-12-08`), generated deterministically with mulberry32 (`20261209`).
- **Verification & Sync:** GSTIN structure/mod-36 checksums are validated in code; government drug-licence / GST portal lookups and MARG ERP sync are mocked.
- **Prescriber Data:** `doctor_pref` contains aggregated, simulated area-level brand shares only; zero prescriber or patient identity exists in the schema.
- **AI Layer:** Gemini (`@google/genai`) phrases precomputed JSON fact blocks at temperature 0 and translates NL queries/scenarios into Zod-validated schemas. Every numeric token is validated against the fact block, and `data/ai-cache.json` + deterministic templates ensure full offline operation with no API key.
