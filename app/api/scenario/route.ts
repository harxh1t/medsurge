import { NextRequest, NextResponse } from "next/server";
import { parseScenarioSentence, clampScenarioParams, ScenarioInputSchema } from "@/lib/ai/scenario-schema";
import { getDb } from "@/lib/db/client";
import { simulateStockout } from "@/lib/algo/montecarlo";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    sentence?: string;
    demandMultiplier?: number;
    leadTimeDeltaDays?: number;
    affectedAreas?: string[];
  };

  let params;
  let clamped: string[] = [];
  let source: "gemini" | "template" | "manual" = "manual";

  if (body.sentence && body.sentence.trim().length > 0) {
    const parsed = await parseScenarioSentence(body.sentence);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    params = parsed.params;
    clamped = parsed.clamped;
    source = parsed.source;
  } else {
    const raw = ScenarioInputSchema.parse({
      demandMultiplier: body.demandMultiplier ?? 1.0,
      leadTimeDeltaDays: body.leadTimeDeltaDays ?? 0,
      affectedAreas: body.affectedAreas ?? ["All"],
      horizonDays: 14,
    });
    const res = clampScenarioParams(raw);
    params = res.params;
    clamped = res.clamped;
  }

  const db = getDb();
  const risks = db
    .prepare(
      `SELECT r.node_id, r.item_id, r.p_stockout, r.days_of_cover, r.expected_shortfall_units, r.lead_days,
              COALESCE((SELECT SUM(s.on_hand - s.held) FROM stock s JOIN batch b ON s.batch_id = b.id WHERE b.node_id = r.node_id AND b.item_id = r.item_id), 0) as on_hand
       FROM risk r
       ORDER BY r.priority_score DESC
       LIMIT 25`
    )
    .all() as {
    node_id: string;
    item_id: string;
    p_stockout: number;
    days_of_cover: number;
    expected_shortfall_units: number;
    lead_days: number;
    on_hand: number;
  }[];

  const beforeAtRisk = risks.filter((r) => r.days_of_cover <= 7).length;
  const beforeAvgProb =
    risks.reduce((a, r) => a + r.p_stockout, 0) / Math.max(1, risks.length);

  let afterAtRisk = 0;
  let afterProbSum = 0;
  for (const r of risks) {
    const dailyBase = r.on_hand / Math.max(1, r.days_of_cover);
    const sim = simulateStockout(
      r.on_hand,
      dailyBase * params.demandMultiplier,
      [-0.5, 0, 0.5],
      [Math.max(1, r.lead_days + params.leadTimeDeltaDays)],
      300
    );
    if (sim.medianDaysOfCover <= 7) afterAtRisk++;
    afterProbSum += sim.pStockout;
  }

  return NextResponse.json({
    params,
    clamped,
    source,
    before: {
      atRisk7Days: beforeAtRisk,
      avgStockoutProbPct: Number((beforeAvgProb * 100).toFixed(1)),
    },
    after: {
      atRisk7Days: afterAtRisk,
      avgStockoutProbPct: Number(((afterProbSum / Math.max(1, risks.length)) * 100).toFixed(1)),
    },
  });
}
