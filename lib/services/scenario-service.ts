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

export function runLocalizedScenario(params: ScenarioParams, viewerId = "analyst") {
  const db = getDb();
  const allRisks = db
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
       WHERE (? = 'analyst' OR r.node_id = ?)
       ORDER BY r.priority_score DESC`
    )
    .all(viewerId, viewerId) as {
    node_id: string;
    area: string;
    item_id: string;
    p_stockout: number;
    days_of_cover: number;
    lead_days: number;
    on_hand: number;
  }[];

  const isGlobal =
    params.affectedAreas.length === 0 ||
    params.affectedAreas.some((a) => a.trim().toLowerCase() === "all");

  const risks = isGlobal
    ? allRisks.slice(0, 40)
    : allRisks.filter((r) => isAreaAffected(r.area, params.affectedAreas)).slice(0, 40);

  const evalPool = risks.length > 0 ? risks : allRisks.slice(0, 40);
  const beforeAtRisk = evalPool.filter((r) => r.days_of_cover <= 7).length;
  const beforeAvgProb =
    evalPool.reduce((a, r) => a + r.p_stockout, 0) / Math.max(1, evalPool.length);

  const isIdentity =
    params.demandMultiplier === 1 &&
    params.leadTimeDeltaDays === 0 &&
    params.horizonDays === 14;

  if (isIdentity) {
    return {
      affectedFacilitiesCount: new Set(risks.map((r) => r.node_id)).size,
      affectedItemsCount: risks.length,
      totalEvaluated: evalPool.length,
      horizonDays: params.horizonDays,
      before: {
        atRisk7Days: beforeAtRisk,
        avgStockoutProbPct: Number((beforeAvgProb * 100).toFixed(1)),
      },
      after: {
        atRisk7Days: beforeAtRisk,
        avgStockoutProbPct: Number((beforeAvgProb * 100).toFixed(1)),
      },
    };
  }

  let afterAtRisk = 0;
  let afterProbSum = 0;
  let affectedCount = 0;
  const affectedNodes = new Set<string>();

  for (const r of evalPool) {
    const affected = isAreaAffected(r.area, params.affectedAreas);
    if (!affected) {
      if (r.days_of_cover <= 7) afterAtRisk++;
      afterProbSum += r.p_stockout;
      continue;
    }

    affectedCount++;
    affectedNodes.add(r.node_id);
    const dailyBase = r.on_hand / Math.max(1, r.days_of_cover);
    const supplierLead = Math.max(1, r.lead_days + params.leadTimeDeltaDays);
    const evalWindowDays =
      params.horizonDays !== 14 ? Math.max(supplierLead, params.horizonDays) : supplierLead;
    const sim = simulateStockout(
      r.on_hand,
      dailyBase * params.demandMultiplier,
      [-0.5, 0, 0.5],
      [evalWindowDays],
      300
    );
    if (sim.medianDaysOfCover <= 7) afterAtRisk++;
    afterProbSum += sim.pStockout;
  }

  return {
    affectedFacilitiesCount: affectedNodes.size,
    affectedItemsCount: affectedCount,
    totalEvaluated: evalPool.length,
    horizonDays: params.horizonDays,
    before: {
      atRisk7Days: beforeAtRisk,
      avgStockoutProbPct: Number((beforeAvgProb * 100).toFixed(1)),
    },
    after: {
      atRisk7Days: afterAtRisk,
      avgStockoutProbPct: Number(((afterProbSum / Math.max(1, evalPool.length)) * 100).toFixed(1)),
    },
  };
}
