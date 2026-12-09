# MedSurge Build Log

## Phase 0 — Scaffold
- **Built:** Project configuration, `.gitignore`, `.env.local.example`, `PROMPTS.md`, `DECISIONS.md`, `FEATURES.md`, design tokens in `app/globals.css`, UI primitives in `components/ui/*`, `components/TopBar.tsx`, all 8 route shells, and `/api/health`.
- **Verified:** `better-sqlite3` native binding works on Node v24.19.0; `npx tsc --noEmit` passes; Playwright visited all 8 routes at 1440×900 and 390×844 plus `/api/health` (9/9 passed, 0 console errors).
- **Found & Fixed:** TopBar wrapped persona switcher onto a second row at 1440px; tightened nav padding and `whitespace-nowrap` so all items fit cleanly on one row.

## Phase 1 — Schema and Data Generator
- **Built:** `lib/db/schema.sql`, `lib/db/client.ts` (using built-in `node:sqlite`), `lib/db/seed-data.ts`, `scripts/seed.ts` with mulberry32 (seed `20261209`), 33 Bangalore nodes, 30 medicines, 19 salt groups, 93,600 `sales_weekly`, 3,285 `sales_daily`, 13,728 `order_line`, 1,415 `batch`/`stock`, 560 `doctor_pref`, 6 `mr_territory`.
- **Verified:** Seed completed in 683ms. Hebbal insulin stock = 7 units. Facility A/B/C worked example stocks = 5/100/20, 80/10/15, 20/15/120.
- **Found & Fixed:** `better-sqlite3` hit a V8 cleanup assertion on Node v24 Windows; switched to built-in `node:sqlite` (`DatabaseSync`) per plan fallback.

## Phase 2 — Algorithm Pipeline
- **Built:** 13 pure TypeScript files in `lib/algo/*` (censoring, classify, forecast, montecarlo, reorder, expiry, transfer, topsis, emergency, substitute, anomaly, attribute, affected), `lib/algo/pipeline.ts` precompute pass, `tests/algo.test.ts`, and `tests/worked-example.test.ts`.
- **Verified:** Seed + precompute completed in 1,174ms (precompute: 518ms). `npm test` 15/15 passed, including Facility A 4-day prediction and Facility B transfer proposal.

## Phase 3 — Command Center, Stockout Intelligence & Decision Brief
- **Built:** `lib/db/repo.ts` (strictly `viewerNodeId`-scoped), `lib/ai/gemini.ts` (cache -> live Gemini -> template with numeric token validation), `/api/health`, `/api/risk`, `/api/decision`, `/api/simulate-whatif`, `components/EvidenceDrawer.tsx` (all 6 parts), `components/BangaloreMap.tsx` (inline SVG), `/command-center`, and `/stockout`.
- **Verified:** `npx tsc --noEmit` passes; Playwright 9/9 passed at 1440×900 and 390×844 with 0 console errors; `/api/risk` (200, 30 rows) and `/api/decision` (200, 6-part brief) verified.
- **Found & Fixed:** `node:sqlite` null-prototype rows caused RSC serialization 500s -> added `toPlain` / `toPlainList` in `lib/db/repo.ts`. Also fixed React 19 `<title>` multi-child hydration error in `BangaloreMap.tsx` and auto-loaded first cell detail on `/stockout`.

## Phase 4 — Emergency Search, Concurrency-Safe Holds & NL Query
- **Built:** `lib/db/holds.ts` (`BEGIN IMMEDIATE` transactions + 10-second sweeper), `lib/ai/query-schema.ts` (Zod whitelist), `/api/holds`, `/api/emergency-search`, `/api/query`, `/emergency` UI with Normal (TOPSIS) / Emergency (lexicographic) toggle, substitute gate, doctor-must-confirm interlock, and 20-minute countdowns.
- **Verified:** `npx tsc --noEmit` 0 errors; `npm test` 19/19 passed (including concurrent hold race, insufficient stock refusal, viewerNodeId scoping, and NL query Zod validation); Playwright 9/9 passed at 1440×900 and 390×844; `/api/query` and `/api/emergency-search` verified.
- **Found & Fixed:** Deduplicated `mapNodes` by `vendorId` in `EmergencyClient.tsx` to eliminate React duplicate-key console errors on multi-batch vendors.

## Phase 5 — Transfers, Expiry Intelligence & Procurement Planning
- **Built:** `/api/transfers` (GET/PATCH approve/edit/reject with stock & risk update), `/api/expiry` (GET/POST draft action), `/api/procurement` (GET/POST order audit log), `/transfers` (arcs on SVG map + rejected-proposals list), `/expiry` (60-day timeline + saved vs written-off), and `/procurement` (transfer-vs-purchase split + VEN table + order log).
- **Verified:** `npx tsc --noEmit` 0 errors; Playwright 9/9 passed at 1440×900 and 390×844 with 0 console errors; `/api/transfers`, `/api/expiry`, and `/api/procurement` all return 200 with expected payloads.

## Phase 6 — Trends, Suppression & Scenario Simulator
- **Built:** `lib/ai/scenario-schema.ts` (Zod + clamped bounds), `/api/scenario`, `/api/trends` (with ≥5 vendor & ≤40% dominance suppression), `/trends` UI, and `tests/trends.test.ts`.
- **Verified:** `npx tsc --noEmit` 0 errors; `npm test` 23/23 passed; Playwright 9/9 passed at 1440×900 and 390×844; `/api/trends` (alert week `2025-09-01`, 2 suppressed cells) and `/api/scenario` (clamping `10 → 3`) verified.

## Phase 7 — Landing Page, AI Cache, Docs & Final Verification
- **Built:** Structural landing page (`app/page.tsx`), `data/ai-cache.json` (6 cached fact-block entries), `README.md`, `FEATURES.md`, and `DECISIONS.md`.
- **Verified:** Clean-clone flow (`npm run seed` 1161ms, `npm run build` 0 TS/ESLint errors, `npm test` 23/23 passed, `npm run lint` 0 warnings/errors, Playwright 9/9 passed against `npm run start` at 1440×900 and 390×844 with 0 console errors).
