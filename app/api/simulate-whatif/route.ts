import { NextRequest, NextResponse } from "next/server";
import { simulateStockout } from "@/lib/algo/montecarlo";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    stock: number;
    dailyMean: number;
    residuals: number[];
    leadSamples: number[];
    demandDeltaPct: number;
    leadDeltaDays: number;
  };

  const adjDaily = Math.max(0.05, body.dailyMean * (1 + (body.demandDeltaPct ?? 0) / 100));
  const adjLeads = (body.leadSamples?.length ? body.leadSamples : [3]).map((l) =>
    Math.max(1, l + (body.leadDeltaDays ?? 0))
  );

  const res = simulateStockout(
    Math.max(0, body.stock ?? 0),
    adjDaily,
    body.residuals ?? [0],
    adjLeads,
    2000
  );

  return NextResponse.json(res);
}
