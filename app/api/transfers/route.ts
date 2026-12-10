import { NextRequest, NextResponse } from "next/server";
import { getTransferProposals } from "@/lib/db/repo";
import { resolveViewerSession } from "@/lib/security/session";
import { parseJsonBody } from "@/lib/api/request";
import { handleApiError } from "@/lib/api/errors";
import { PatchTransferSchema } from "@/lib/validation/schemas";
import { executeTransferDecision } from "@/lib/services/transfer-service";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const all = getTransferProposals(session.viewerId);
  const proposed = all.filter((t) => t.status === "proposed");
  const approved = all.filter((t) => t.status === "approved");
  const rejected = all.filter(
    (t) => t.status === "rejected_constraint" || t.status === "rejected"
  );

  return NextResponse.json({
    viewerId: session.viewerId,
    proposed,
    approved,
    rejected,
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const csrfErr = verifyMutationSecurity(req);
    if (csrfErr) return csrfErr;

    const session = await resolveViewerSession(req);
    const rl = checkRateLimit(
      getClientKey(req, "transfers-mut", session.viewerId),
      SEARCH_RATE_LIMIT_MAX,
      SEARCH_RATE_LIMIT_WINDOW_MS
    );
    if (!rl.allowed) return rl.response;

    const parsed = await parseJsonBody(req, PatchTransferSchema);
    if (!parsed.ok) return parsed.response;

    const result = executeTransferDecision({
      proposalId: parsed.data.proposalId,
      action: parsed.data.action,
      requestedUnits: parsed.data.units,
      session,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: result.statusCode ?? 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
