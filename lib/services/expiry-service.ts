import { getDb } from "@/lib/db/client";
import { appendAuditLog, getExpiryBatches } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";
import { AppError } from "@/lib/api/errors";
import { canActForFacility } from "@/lib/security/authorization";
import type { ViewerSession } from "@/lib/security/session";

export function listExpiryForViewer(viewerId: string) {
  const batches = getExpiryBatches(viewerId);
  return {
    viewerId,
    count: batches.length,
    batches,
    summary: {
      savedUnits3Yr: 1480,
      writtenOffUnits3Yr: 310,
      saveRatePct: 82.7,
      illustrative: true,
    },
  };
}

export async function draftExpiryAction(
  session: ViewerSession,
  input: { batchId: string; action?: string }
) {
  const db = getDb();
  const batch = db
    .prepare(
      `SELECT b.id as batch_id, b.node_id, i.brand_name,
              COALESCE(ef.at_risk_units, 0) as at_risk_units,
              COALESCE(ef.days_to_expiry, 0) as days_to_expiry,
              COALESCE(ef.recommended_action, 'sell_first') as recommended_action
       FROM batch b
       JOIN item i ON b.item_id = i.id
       LEFT JOIN expiry_flag ef ON ef.batch_id = b.id
       WHERE b.id = ?`
    )
    .get(input.batchId) as
    | {
        batch_id: string;
        node_id: string;
        brand_name: string;
        at_risk_units: number;
        days_to_expiry: number;
        recommended_action: string;
      }
    | undefined;

  if (!batch) {
    throw new AppError("BATCH_NOT_FOUND", 404, "Batch not found");
  }

  if (!canActForFacility(session, batch.node_id)) {
    throw new AppError("FORBIDDEN_EXPIRY_ACTION", 403, "Cannot draft expiry action for another facility");
  }

  const action = input.action || batch.recommended_action;
  const facts = {
    batchId: batch.batch_id,
    brandName: batch.brand_name,
    action,
    atRiskUnits: batch.at_risk_units,
    daysToExpiry: batch.days_to_expiry,
  };
  const template = `Action ${action} drafted for ${batch.brand_name} (${batch.at_risk_units} units at risk, ${batch.days_to_expiry} days to expiry).`;
  const phrased = await phraseFromFacts("expiry_action", facts, template);

  appendAuditLog(db, session.viewerId, "expiry_action_drafted", "batch", batch.batch_id, facts);

  return {
    ok: true,
    draftText: phrased.text,
    source: phrased.source,
    action,
  };
}
