import { getDb } from "@/lib/db/client";
import { appendAuditLog, getProcurementPlan } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";
import { AppError } from "@/lib/api/errors";
import { canActForFacility } from "@/lib/security/authorization";
import type { ViewerSession } from "@/lib/security/session";

export function listProcurementForViewer(viewerId: string) {
  const rows = getProcurementPlan(viewerId);
  const coveredByTransfer = rows.filter((r) => r.covered_by_transfer > 0).length;
  const needsPurchase = rows.length - coveredByTransfer;

  return {
    viewerId,
    split: {
      totalShortages: rows.length,
      coveredByTransfer,
      needsPurchase,
    },
    rows,
  };
}

export async function logProcurementOrder(
  session: ViewerSession,
  input: { nodeId: string; itemId: string }
) {
  if (!canActForFacility(session, input.nodeId)) {
    throw new AppError("FORBIDDEN_PROCUREMENT_ORDER", 403, "Cannot place purchase order for another facility");
  }

  const db = getDb();
  const plan = db
    .prepare(
      `SELECT r.node_id, r.item_id, i.brand_name, r.suggested_qty, r.order_by_date, r.rop
       FROM reorder r
       JOIN item i ON r.item_id = i.id
       WHERE r.node_id = ? AND r.item_id = ?`
    )
    .get(input.nodeId, input.itemId) as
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
    throw new AppError("PROCUREMENT_PLAN_NOT_FOUND", 404, "Procurement recommendation not found");
  }

  const facts = {
    brandName: plan.brand_name,
    suggestedQty: plan.suggested_qty,
    orderByDate: plan.order_by_date,
    rop: Math.round(plan.rop),
  };
  const template = `Purchase order logged for ${plan.suggested_qty} units of ${plan.brand_name} (order by ${plan.order_by_date}, ROP ${Math.round(plan.rop)} units).`;
  const phrased = await phraseFromFacts("procurement_order", facts, template);

  appendAuditLog(db, session.viewerId, "procurement_order_logged", "item", plan.item_id, facts);

  return {
    ok: true,
    note: phrased.text,
    source: phrased.source,
    plan,
  };
}
