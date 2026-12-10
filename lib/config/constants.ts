export const REFERENCE_DATE = "2026-12-09";
export const SEED_VERSION = "20261209";

export function now(): Date {
  const override = process.env.MEDSURGE_DEMO_NOW?.trim();
  if (override) {
    const parsed = new Date(override);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export const MAX_HOLD_UNITS = 50;
export const HOLD_DURATION_MINUTES = 20;
export const MONTE_CARLO_TRIALS = 2000;

export const EMERGENCY_BATCH_SCAN_CAP = 200;
export const EMERGENCY_RESULT_CAP = 80;
export const MAX_QUERY_RESULTS = 25;

export const MAX_AI_INPUT_LENGTH = 500;
export const AI_TIMEOUT_MS = 8000;
export const AI_MAX_OUTPUT_TOKENS = 256;

export const MAX_JSON_BODY_BYTES = 32_768;

export const AI_RATE_LIMIT_MAX = 30;
export const AI_RATE_LIMIT_WINDOW_MS = 60_000;
export const SEARCH_RATE_LIMIT_MAX = 60;
export const SEARCH_RATE_LIMIT_WINDOW_MS = 60_000;
