# Security & Demo Architecture — MedSurge

## Session & Mode Separation

- **Interactive Demo Mode (`mode: "demo"`):** Designed for unauthenticated evaluation over synthetic Bangalore pharmacy data. Switching personas issues an HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookie (`medsurge_session`) with a 24-hour `exp` claim (`signedDemo: true`, `authenticated: false`).
- **Signing Secret:** Configure `MEDSURGE_SESSION_SECRET` (minimum 16 random characters) in production. If unset, the server generates an ephemeral per-process CSPRNG secret (`crypto.randomBytes(32)`) rather than a predictable static value.
- **Facility Authorization:** Mutations (`POST/PATCH /api/holds`, `PATCH /api/transfers`, `POST /api/expiry`, `POST /api/procurement`) enforce `Content-Type: application/json`, same-origin CSRF verification, and facility ownership (`canActForFacility`, `canModifyHold`, `canApproveTransfer`).

## Inventory & Privacy Guarantees

- **Atomic Reservations:** Emergency holds execute inside SQLite `BEGIN IMMEDIATE` transactions with `CHECK (held <= on_hand)` constraints, expiry enforcement on creation and confirmation, and 20-minute automatic release.
- **No Commercial Leakage:** Normal search mode uses an explicit public DTO whitelist (`availabilityBand` only, omitting raw stock quantities and `availScore`).
- **Guardrailed AI:** Gemini (`@google/genai`) is bounded by `MAX_AI_INPUT_LENGTH` (500 chars), `AbortSignal.timeout(8000)`, `maxOutputTokens: 256`, Zod structured output schemas, and numeric token verification against precomputed fact blocks.

## Secret Hygiene

- Never commit `.env*` files (enforced by `.gitignore`, keeping only `.env.local.example`).
- Rotate `GOOGLE_AI_STUDIO_API_KEY` or `MEDSURGE_SESSION_SECRET` immediately if exposed.
