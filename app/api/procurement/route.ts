import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db/client";
import { appendAuditLog, getProcurementPlan } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const viewerId =
    req.nextUrl.searchParams.get("viewer") ||
    cookieStore.get("medsurge_viewer")?.value ||
    "analyst";

  const rows = getProcurementPlan(viewerId) as Record<string, unknown>[];
  const coveredByTransfer = rows.filter((r) => Number(r.covered_by_transfer ?? 0) > 0).length;
  const needsPurchase = rows.length - coveredByTransfer;

  return NextResponse.json({
    viewerId,
    split: {
      totalShortages: rows.length,
      coveredByTransfer,
      needsPurchase,
    },
    rows,
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    nodeId: string;
    itemId: string;
    brandName: string;
    suggestedQty: number;
    orderByDate: string;
    rop: number;
  };

  const facts = {
    brandName: body.brandName,
    suggestedQty: body.suggestedQty,
    orderByDate: body.orderByDate,
    rop: Math.round(body.rop),
  };
  const template = `Purchase order logged for ${body.suggestedQty} units of ${body.brandName} (order by ${body.orderByDate}, ROP ${Math.round(body.rop)} units).`;
  const phrased = await phraseFromFacts("procurement_order", facts, template);

  const db = getDb();
  appendAuditLog(db, body.nodeId, "procurement_order_logged", "item", body.itemId, facts);

  return NextResponse.json({ ok: true, note: phrased.text, source: phrased.source });
}
