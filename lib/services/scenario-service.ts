import { getDb } from "@/lib/db/client";
import { simulateStockout } from "@/lib/algo/montecarlo";
import type { ScenarioParams } from "@/lib/ai/scenario-schema";

const EAST_BANGALORE_AREAS = new Set([
  "whitefield",
  "marathahalli",
  "kr puram",
  "bellandur",
  "sarjapur",
  "indiranagar",
]);
const NORTH_BANGALORE_AREAS = new Set(["hebbal", "yelahanka", "devanahalli", "hennur"]);
const SOUTH_BANGALORE_AREAS = new Set([
  "koramangala",
  "jayanagar",
  "jp nagar",
  "basavanagudi",
  "banashankari",
  "hsr layout",
  "electronic city",
]);

export function isAreaAffected(nodeArea: string, affectedAreas: string[]): boolean {
  if (affectedAreas.length === 0) return true;
  const areaLower = nodeArea.toLowerCase();
  for (const target of affectedAreas) {
    const t = target.trim().toLowerCase();
    if (!t || t === "all") return true;
    if (areaLower.includes(t) || t.includes(areaLower)) return true;
    if (t.includes("east") && EAST_BANGALORE_AREAS.has(areaLower)) return true;
    if (t.includes("north") && NORTH_BANGALORE_AREAS.has(areaLower)) return true;
    if (t.includes("south") && SOUTH_BANGALORE_AREAS.has(areaLower)) return true;
  }
  return false;
}

export function runLocalizedScenario(params: ScenarioParams) {
  const db = getDb();
  const risks = db
    .prepare(
      `SELECT r.node_id, n.area, r.item_id, r.p_stockout, r.days_of_cover, r.lead_days,
              COALESCE(
                (SELECT SUM(s.on_hand - s.held)
                 FROM stock s JOIN batch b ON s.batch_id = b.id
                 WHERE s.node_id = r.node_id AND b.item_id = r.item_id),
                0
              ) as on_hand
       FROM risk r
       JOIN node n ON n.id = r.node_id
       ORDER BY r.priority_score DESC
       LIMIT 40`
    )
    .all() as {
    node_id: string;
    area: string;
    item_id: string;
    p_stockout: number;
    days_of_cover: number;
    lead_days: number;
    on_hand: number;
  }[];

  const beforeAtRisk = risks.filter((r) => r.days_of_cover <= 7).length;
  const beforeAvgProb =
    risks.reduce((a, r) => a + r.p_stockout, 0) / Math.max(1, risks.length);

  let afterAtRisk = 0;
  let afterProbSum = 0;
  let affectedCount = 0;
  const affectedNodes = new Set<string>();
  const horizonFactor = Math.max(0.5, params.horizonDays / 14);

  for (const r of risks) {
    const affected = isAreaAffected(r.area, params.affectedAreas);
    if (!affected) {
      if (r.days_of_cover <= 7) afterAtRisk++;
      afterProbSum += r.p_stockout;
      continue;
    }

    affectedCount++;
    affectedNodes.add(r.node_id);
    const dailyBase = r.on_hand / Math.max(1, r.days_of_cover);
    const effectiveLead = Math.max(
      1,
      (r.lead_days + params.leadTimeDeltaDays) * horizonFactor
    );
    const sim = simulateStockout(
      r.on_hand,
      dailyBase * params.demandMultiplier,
      [-0.5, 0, 0.5],
      [effectiveLead],
      300
    );
    if (sim.medianDaysOfCover <= 7) afterAtRisk++;
    afterProbSum += sim.pStockout;
  }

  return {
    affectedFacilitiesCount: affectedNodes.size,
    affectedItemsCount: affectedCount,
    totalEvaluated: risks.length,
    before: {
      atRisk7Days: beforeAtRisk,
      avgStockoutProbPct: Number((beforeAvgProb * 100).toFixed(1)),
    },
    after: {
      atRisk7Days: afterAtRisk,
      avgStockoutProbPct: Number(((afterProbSum / Math.max(1, risks.length)) * 100).toFixed(1)),
    },
  };
}
