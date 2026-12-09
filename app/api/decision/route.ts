import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getEvidence, getStockoutDetail } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const viewerId =
    req.nextUrl.searchParams.get("viewer") ||
    cookieStore.get("medsurge_viewer")?.value ||
    "analyst";

  const subjectType = req.nextUrl.searchParams.get("type") || "risk";
  const defaultId =
    viewerId === "analyst" ? "ret-hebbal-hosp::itm-insulin-1" : `${viewerId}::itm-insulin-1`;
  const subjectId =
    req.nextUrl.searchParams.get("id") || defaultId;

  const ev = getEvidence(viewerId, subjectType, subjectId);
  if (!ev) {
    return NextResponse.json(
      { error: "Evidence not found or outside viewer scope" },
      { status: 404 }
    );
  }

  const nums = ev.numbers;
  const [nodePart, itemPart] = subjectId.split("::");
  const detail = itemPart ? getStockoutDetail(viewerId, nodePart, itemPart) : null;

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
      { recommendedAction: templateAction, rejectedAlternative: nums.rejectedAlternative },
      templateAction
    ),
  ]);

  return NextResponse.json({
    subjectType,
    subjectId,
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
  });
}
