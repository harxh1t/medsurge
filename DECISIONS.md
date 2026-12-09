# MedSurge Architecture & Design Decisions

## 1. SQLite Driver
- **Choice:** Built-in `node:sqlite` (`DatabaseSync`) on Node.js v24.19.0.
- **Reason:** `better-sqlite3` hit a V8 `RemoveEnvironmentCleanupHook` assertion failure at process exit on Node v24 Windows. As specified in the plan's Risk table fallback, switching to `node:sqlite` keeps synchronous `BEGIN IMMEDIATE` transactions with zero native addon issues.

## 2. Styling & Design System
- **Choice:** Tailwind CSS v4 + CSS custom properties in `app/globals.css` (`--bg-canvas`, `--bg-surface`, `--risk-critical`, `--risk-warning`, `--risk-healthy`, etc.).
- **Reason:** Dark, clinical, instrument-panel aesthetic with zero hardcoded hex in components, tabular numerals (`tabular-nums`), and WCAG AA contrast.

## 3. Data & Privacy Architecture
- **Choice:** Repository-enforced `viewerNodeId` scoping in `lib/db/repo.ts` instead of Postgres RLS.
- **Reason:** SQLite does not have native row-level security; enforcing `viewerNodeId` in every repository function guarantees no component or API route can leak another vendor's data.
