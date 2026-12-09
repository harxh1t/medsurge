# MedSurge — Core Features Mapping

| Problem Statement Core Feature | Route | API Endpoint | Algorithm File | Test |
|---|---|---|---|---|
| Predictive Stockout Intelligence | `/stockout` | `/api/risk` | `lib/algo/forecast.ts`, `lib/algo/montecarlo.ts` | `tests/algo.test.ts` |
| Medicine Expiry Intelligence | `/expiry` | `/api/expiry` | `lib/algo/expiry.ts` | `tests/algo.test.ts` |
| Smart Resource Redistribution | `/transfers` | `/api/transfers` | `lib/algo/transfer.ts` | `tests/algo.test.ts`, `tests/integration.test.ts` |
| Intelligent Procurement Planning | `/procurement` | `/api/procurement` | `lib/algo/reorder.ts` | `tests/algo.test.ts` |
| AI Decision Intelligence | Decision Brief drawer (every screen) | `/api/decision` | `lib/algo/attribute.ts`, `lib/algo/affected.ts` | `tests/integration.test.ts` |
| Emergency Search & Holds | `/emergency` | `/api/holds` | `lib/algo/topsis.ts`, `lib/algo/emergency.ts`, `lib/algo/substitute.ts` | `tests/holds.test.ts`, `tests/e2e.spec.ts` |
| Trends & Outbreak Detection | `/trends` | `/api/trends`, `/api/scenario` | `lib/algo/anomaly.ts` | `tests/algo.test.ts`, `tests/integration.test.ts` |
| Natural-Language Query | Top bar / Command Center | `/api/query` | `lib/ai/query-schema.ts` | `tests/integration.test.ts` |
