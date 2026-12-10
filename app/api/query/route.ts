import { NextRequest, NextResponse } from "next/server";
import { parseNaturalLanguageQuery } from "@/lib/ai/query-schema";
import { parseJsonBody } from "@/lib/api/request";
import { QueryRequestSchema } from "@/lib/validation/schemas";
import { resolveViewerSession } from "@/lib/security/session";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import {
  AI_RATE_LIMIT_MAX,
  AI_RATE_LIMIT_WINDOW_MS,
  MAX_QUERY_RESULTS,
} from "@/lib/config/constants";
import {
  getRiskMatrix,
  getExpiryBatches,
  getTransferProposals,
  getProcurementPlan,
} from "@/lib/db/repo";

export async function POST(req: NextRequest) {
  const csrfErr = verifyMutationSecurity(req);
  if (csrfErr) return csrfErr;

  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "query", session.viewerId),
    AI_RATE_LIMIT_MAX,
    AI_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const parsedBody = await parseJsonBody(req, QueryRequestSchema);
  if (!parsedBody.ok) return parsedBody.response;

  const viewerId = session.isAnalyst
    ? parsedBody.data.viewerId || session.viewerId
    : session.viewerId;

  const parsed = await parseNaturalLanguageQuery(parsedBody.data.query);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const f = parsed.filter;
  let rows: Record<string, unknown>[] = [];

  if (f.metric === "stockout") {
    let list = getRiskMatrix(viewerId);
    if (f.criticality) list = list.filter((r) => r.criticality === f.criticality);
    if (f.area) list = list.filter((r) => r.area.toLowerCase() === f.area!.toLowerCase());
    if (f.itemQuery) {
      const iq = f.itemQuery.toLowerCase();
      list = list.filter(
        (r) =>
          r.brand_name.toLowerCase().includes(iq) ||
          r.salt_composition.toLowerCase().includes(iq)
      );
    }
    if (f.maxDaysCover !== undefined) {
      list = list.filter((r) => r.days_of_cover <= f.maxDaysCover!);
    }
    rows = list as unknown as Record<string, unknown>[];
  } else if (f.metric === "expiry") {
    let list = getExpiryBatches(viewerId) as { area?: string; brand_name?: string }[];
    if (f.area) list = list.filter((b) => b.area?.toLowerCase() === f.area!.toLowerCase());
    if (f.itemQuery) {
      const iq = f.itemQuery.toLowerCase();
      list = list.filter((b) => b.brand_name?.toLowerCase().includes(iq));
    }
    rows = list as Record<string, unknown>[];
  } else if (f.metric === "transfers") {
    let list = getTransferProposals(viewerId) as { criticality?: string; brand_name?: string }[];
    if (f.criticality) list = list.filter((t) => t.criticality === f.criticality);
    if (f.itemQuery) {
      const iq = f.itemQuery.toLowerCase();
      list = list.filter((t) => t.brand_name?.toLowerCase().includes(iq));
    }
    rows = list as Record<string, unknown>[];
  } else if (f.metric === "procurement") {
    let list = getProcurementPlan(viewerId) as { criticality?: string; brand_name?: string }[];
    if (f.criticality) list = list.filter((p) => p.criticality === f.criticality);
    if (f.itemQuery) {
      const iq = f.itemQuery.toLowerCase();
      list = list.filter((p) => p.brand_name?.toLowerCase().includes(iq));
    }
    rows = list as Record<string, unknown>[];
  }

  return NextResponse.json({
    viewerId,
    filter: f,
    source: parsed.source,
    rows: rows.slice(0, MAX_QUERY_RESULTS),
  });
}
