# Security & Demo Architecture — MedSurge

## Session & Mode Separation

- **Interactive Demo Mode (`mode: "demo"`):** Demo personas are self-selectable. There is no real authentication. Production would use OIDC or SSO. Switching personas issues an HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookie (`medsurge_session`) with a 24-hour `exp` claim (`signedDemo: true`, `authenticated: false`). Default demo sessions start on `analyst` (unless `DEMO_ACCESS_CODE` is configured, in which case switching to `analyst` requires a matching access code). Unsigned requests default to `anonymous` with no facility-scoped SSR or API data.
- **Signing Secret:** Configure `MEDSURGE_SESSION_SECRET` (minimum 32 random characters) in production; startup throws if missing or shorter than 32 characters in `NODE_ENV === "production"`. In local dev/test, an ephemeral per-process CSPRNG secret (`crypto.randomBytes(32)`) is generated.
- **Rate Limiting:** Sliding-window rate limits are stored in bounded process memory (`MAX_RATE_LIMIT_BUCKETS = 5000`), which resets on restart and is per-instance. Signed requests are keyed by `viewerId`; anonymous requests share a global `anon` bucket unless `TRUST_PROXY=1` is set behind a trusted reverse proxy (`x-real-ip` / `x-forwarded-for`).
- **Facility Authorization:** Mutations (`POST/PATCH /api/holds`, `PATCH /api/transfers`, `POST /api/expiry`, `POST /api/procurement`) enforce `Content-Type: application/json`, same-origin CSRF verification, and facility ownership (`canActForFacility`, `canModifyHold`, `canApproveTransfer`).

## Inventory & Privacy Guarantees

- **Atomic Reservations:** Emergency holds execute inside SQLite `BEGIN IMMEDIATE` transactions with `CHECK (held <= on_hand)` constraints, expiry enforcement on creation and confirmation, and 20-minute automatic release.
- **No Commercial Leakage:** Normal search mode uses an explicit public DTO whitelist (`availabilityBand` only, omitting raw stock quantities and `availScore`).
- **Guardrailed AI:** Gemini (`@google/genai`) is bounded by `MAX_AI_INPUT_LENGTH` (500 chars), `AbortSignal.timeout(8000)`, `maxOutputTokens: 256`, Zod structured output schemas, and numeric token verification against precomputed fact blocks.

## Secret Hygiene

- Never commit `.env*` files (enforced by `.gitignore`, keeping only `.env.local.example`).
- Rotate `GOOGLE_AI_STUDIO_API_KEY` or `MEDSURGE_SESSION_SECRET` immediately if exposed.
