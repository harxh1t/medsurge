import { getEvidence, getStockoutDetail } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";
import { AppError } from "@/lib/api/errors";

export async function buildDecisionBrief(params: {
  viewerId: string;
  subjectType: string;
  subjectId: string;
}) {
  const [nodePart, itemPart] = params.subjectId.split("::");
  if (
    params.viewerId !== "analyst" &&
    params.subjectId.includes("::") &&
    nodePart !== params.viewerId
  ) {
    throw new AppError(
      "FORBIDDEN_DECISION_ACCESS",
      403,
      "Not authorized to access decision brief for another facility"
    );
  }

  const ev = getEvidence(params.viewerId, params.subjectType, params.subjectId);
  if (!ev) return null;

  const nums = ev.numbers;
  const detail = itemPart
    ? getStockoutDetail(params.viewerId, nodePart, itemPart)
    : null;

  const facts = {
    nodeName: nums.nodeName,
    itemName: nums.itemName,
    daysOfCover: nums.daysOfCover,
    pStockoutPct: Math.round(Number(nums.pStockout ?? 0) * 100),
    expectedShortfall: nums.expectedShortfall,
    causeCode: nums.causeCode,
    onHand: nums.onHand,
    rop: nums.rop,
    leadDays: nums.leadDays,
  };

  const templateWhy = `${nums.itemName} at ${nums.nodeName} has ${facts.daysOfCover} days of cover (${facts.pStockoutPct}% stockout probability) driven primarily by ${String(nums.causeCode).replaceAll("_", " ")}.`;
  const templateAction = String(nums.recommendedAction ?? ev.reason_text);

  const [whyBrief, actionBrief] = await Promise.all([
    phraseFromFacts("decision_why", facts, templateWhy),
    phraseFromFacts(
      "decision_action",
      {
        recommendedAction: templateAction,
        rejectedAlternative: nums.rejectedAlternative,
      },
      templateAction
    ),
  ]);

  return {
    subjectType: params.subjectType,
    subjectId: params.subjectId,
    brief: {
      recommendedAction: actionBrief.text,
      actionSource: actionBrief.source,
      rejectedAlternative: nums.rejectedAlternative,
      conclusion: `${facts.daysOfCover} days of cover · ${facts.pStockoutPct}% stockout probability (${facts.expectedShortfall} units expected shortfall)`,
      whyMayOccur: {
        summary: whyBrief.text,
        source: whyBrief.source,
        causeCode: nums.causeCode,
        reasons: [
          ...((nums.triggers as string[]) ?? []),
          `Available stock (${nums.onHand} units) vs Reorder Point (${Math.round(Number(nums.rop ?? 0))} units)`,
          `Mean daily consumption ${nums.dailyMean} units/day with ${nums.leadDays}d supplier lead time`,
        ].slice(0, 3),
      },
      affectedFacilities: nums.affected,
      proof: {
        method: nums.method,
        demandClass: nums.demandClass,
        backtestMape: nums.backtestMape,
        onHand: nums.onHand,
        rop: nums.rop,
        weeklySeries: detail?.weekly ?? [],
        forecastSeries: detail?.forecast ?? [],
      },
      counterfactual: {
        baseStock: Number(nums.onHand ?? 0),
        baseDailyMean: Number(nums.dailyMean ?? 1),
        residuals: (nums.residuals as number[]) ?? [0],
        leadSamples: (nums.leadSamples as number[]) ?? [Number(nums.leadDays ?? 3)],
        baseProb: Number(nums.pStockout ?? 0),
        baseDaysOfCover: Number(nums.daysOfCover ?? 0),
      },
    },
  };
}
