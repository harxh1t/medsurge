import { NextRequest, NextResponse } from "next/server";
import { simulateStockout } from "@/lib/algo/montecarlo";
import { withMutation } from "@/lib/api/route-handler";
import { WhatIfSimSchema } from "@/lib/validation/schemas";
import {
  AI_RATE_LIMIT_MAX,
  AI_RATE_LIMIT_WINDOW_MS,
  MONTE_CARLO_TRIALS,
} from "@/lib/config/constants";

export async function POST(req: NextRequest) {
  return withMutation(
    req,
    WhatIfSimSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "simulate-whatif",
        max: AI_RATE_LIMIT_MAX,
        windowMs: AI_RATE_LIMIT_WINDOW_MS,
      },
    },
    ({ body }) => {
      const { stock, dailyMean, residuals, leadSamples, demandDeltaPct, leadDeltaDays } = body;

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
  );
}
