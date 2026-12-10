import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { appendAuditLog, getExpiryBatches } from "@/lib/db/repo";
import { phraseFromFacts } from "@/lib/ai/gemini";
import { parseJsonBody } from "@/lib/api/request";
import { resolveViewerSession } from "@/lib/security/session";
import { canActForFacility, forbiddenResponse } from "@/lib/security/authorization";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { AI_RATE_LIMIT_MAX, AI_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

const ExpiryActionBodySchema = z.object({
  batchId: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_:-]+$/),
  action: z.enum(["sell_first", "transfer", "discount", "return", "escalate"]).optional(),
  actorNode: z.string().trim().min(1).max(80).optional(),
});

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const batches = getExpiryBatches(session.viewerId);
  return NextResponse.json({
    viewerId: session.viewerId,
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
  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "expiry", session.viewerId),
    AI_RATE_LIMIT_MAX,
    AI_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const parsed = await parseJsonBody(req, ExpiryActionBodySchema);
  if (!parsed.ok) return parsed.response;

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
    .get(parsed.data.batchId) as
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
    return NextResponse.json({ ok: false, error: "Batch not found" }, { status: 404 });
  }

  if (!canActForFacility(session, batch.node_id)) {
    return forbiddenResponse("Cannot draft expiry action for another facility");
  }

  const action = parsed.data.action || batch.recommended_action;
  const facts = {
    batchId: batch.batch_id,
    brandName: batch.brand_name,
    action,
    atRiskUnits: batch.at_risk_units,
    daysToExpiry: batch.days_to_expiry,
  };
  const template = `Action ${action.toUpperCase()} drafted for ${batch.brand_name} (${batch.batch_id}): ${batch.at_risk_units} at-risk units with ${batch.days_to_expiry} days to expiry.`;
  const phrased = await phraseFromFacts("expiry_action", facts, template);

  appendAuditLog(db, session.viewerId, `expiry_draft_${action}`, "batch", batch.batch_id, facts);

  return NextResponse.json({ ok: true, note: phrased.text, source: phrased.source });
}
