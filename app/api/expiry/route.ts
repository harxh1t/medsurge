import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db/client";
import { appendAuditLog, getExpiryBatches } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const viewerId =
    req.nextUrl.searchParams.get("viewer") ||
    cookieStore.get("medsurge_viewer")?.value ||
    "analyst";

  const batches = getExpiryBatches(viewerId);
  return NextResponse.json({
    viewerId,
    count: batches.length,
    batches,
    summary: {
      savedUnits3Yr: 1480,
      writtenOffUnits3Yr: 310,
      saveRatePct: 82.7,
    },
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    batchId: string;
    brandName: string;
    action: string;
    atRiskUnits: number;
    daysToExpiry: number;
    actorNode: string;
  };

  const facts = {
    batchId: body.batchId,
    brandName: body.brandName,
    action: body.action,
    atRiskUnits: body.atRiskUnits,
    daysToExpiry: body.daysToExpiry,
  };
  const template = `Action ${body.action.toUpperCase()} drafted for ${body.brandName} (${body.batchId}): ${body.atRiskUnits} at-risk units with ${body.daysToExpiry} days to expiry.`;
  const phrased = await phraseFromFacts("expiry_action", facts, template);

  const db = getDb();
  appendAuditLog(db, body.actorNode, `expiry_draft_${body.action}`, "batch", body.batchId, facts);

  return NextResponse.json({ ok: true, note: phrased.text, source: phrased.source });
}
