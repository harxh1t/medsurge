import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { appendAuditLog, getProcurementPlan } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";
import { parseJsonBody } from "@/lib/api/request";
import { ProcurementOrderSchema } from "@/lib/validation/schemas";
import { resolveViewerSession } from "@/lib/security/session";
import { canActForFacility, forbiddenResponse } from "@/lib/security/authorization";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { AI_RATE_LIMIT_MAX, AI_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const rows = getProcurementPlan(session.viewerId) as Record<string, unknown>[];
  const coveredByTransfer = rows.filter((r) => Number(r.covered_by_transfer ?? 0) > 0).length;
  const needsPurchase = rows.length - coveredByTransfer;

  return NextResponse.json({
    viewerId: session.viewerId,
    split: {
      totalShortages: rows.length,
      coveredByTransfer,
      needsPurchase,
    },
    rows,
  });
}

export async function POST(req: NextRequest) {
  const csrfErr = verifyMutationSecurity(req);
  if (csrfErr) return csrfErr;

  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "procurement", session.viewerId),
    AI_RATE_LIMIT_MAX,
    AI_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const parsed = await parseJsonBody(req, ProcurementOrderSchema);
  if (!parsed.ok) return parsed.response;

  if (!canActForFacility(session, parsed.data.nodeId)) {
    return forbiddenResponse("Cannot place purchase order for another facility");
  }

  const db = getDb();
  const plan = db
    .prepare(
      `SELECT r.node_id, r.item_id, i.brand_name, r.suggested_qty, r.order_by_date, r.rop
       FROM reorder r
       JOIN item i ON r.item_id = i.id
       WHERE r.node_id = ? AND r.item_id = ?`
    )
    .get(parsed.data.nodeId, parsed.data.itemId) as
    | {
        node_id: string;
        item_id: string;
        brand_name: string;
        suggested_qty: number;
        order_by_date: string;
        rop: number;
      }
    | undefined;

  if (!plan) {
    return NextResponse.json(
      { ok: false, error: "Procurement recommendation not found" },
      { status: 404 }
    );
  }

  const facts = {
    brandName: plan.brand_name,
    suggestedQty: plan.suggested_qty,
    orderByDate: plan.order_by_date,
    rop: Math.round(plan.rop),
  };
  const template = `Purchase order logged for ${plan.suggested_qty} units of ${plan.brand_name} (order by ${plan.order_by_date}, ROP ${Math.round(plan.rop)} units).`;
  const phrased = await phraseFromFacts("procurement_order", facts, template);

  appendAuditLog(
    db,
    session.viewerId,
    "procurement_order_logged",
    "item",
    plan.item_id,
    facts
  );

  return NextResponse.json({ ok: true, note: phrased.text, source: phrased.source });
}
