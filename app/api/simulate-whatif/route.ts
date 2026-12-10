import { NextRequest, NextResponse } from "next/server";
import { simulateStockout } from "@/lib/algo/montecarlo";
import { parseJsonBody } from "@/lib/api/request";
import { WhatIfSimSchema } from "@/lib/validation/schemas";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import {
  AI_RATE_LIMIT_MAX,
  AI_RATE_LIMIT_WINDOW_MS,
  MONTE_CARLO_TRIALS,
} from "@/lib/config/constants";

export async function POST(req: NextRequest) {
  const csrfErr = verifyMutationSecurity(req);
  if (csrfErr) return csrfErr;

  const rl = checkRateLimit(
    getClientKey(req, "simulate-whatif"),
    AI_RATE_LIMIT_MAX,
    AI_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const parsed = await parseJsonBody(req, WhatIfSimSchema);
  if (!parsed.ok) return parsed.response;

  const { stock, dailyMean, residuals, leadSamples, demandDeltaPct, leadDeltaDays } =
    parsed.data;

  const mult = Math.max(0.2, 1 + demandDeltaPct / 100);
  const adjustedLeads = (leadSamples.length > 0 ? leadSamples : [3]).map((l) =>
    Math.max(1, l + leadDeltaDays)
  );

  const res = simulateStockout(
    stock,
    dailyMean * mult,
    residuals.length > 0 ? residuals : [0],
    adjustedLeads,
    MONTE_CARLO_TRIALS
  );

  return NextResponse.json({
    pStockout: res.pStockout,
    medianDaysOfCover: res.medianDaysOfCover,
    expectedShortfall: res.expectedShortfallUnits,
    demandMultiplier: mult,
    leadDeltaDays,
  });
}
