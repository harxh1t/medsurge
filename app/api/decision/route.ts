import { NextRequest, NextResponse } from "next/server";
import { getEvidence, getStockoutDetail } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";
import { resolveViewerSession } from "@/lib/security/session";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { AI_RATE_LIMIT_MAX, AI_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

const SAFE_SUBJECT_REGEX = /^[a-zA-Z0-9_:-]{2,120}$/;

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "decision", session.viewerId),
    AI_RATE_LIMIT_MAX,
    AI_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const viewerId = session.viewerId;
  const subjectType = req.nextUrl.searchParams.get("type") || "risk";
  if (subjectType !== "risk") {
    return NextResponse.json({ error: "Unsupported subject type" }, { status: 400 });
  }

  const defaultId =
    viewerId === "analyst" ? "ret-hebbal-hosp::itm-insulin-1" : `${viewerId}::itm-insulin-1`;
  const subjectId = req.nextUrl.searchParams.get("id") || defaultId;
  if (!SAFE_SUBJECT_REGEX.test(subjectId)) {
    return NextResponse.json({ error: "Invalid subject identifier" }, { status: 400 });
  }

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
