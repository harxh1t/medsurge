import { NextRequest, NextResponse } from "next/server";
import { getTransferProposals } from "@/lib/db/repo";
import { resolveViewerSession } from "@/lib/security/session";
import { parseJsonBody } from "@/lib/api/request";
import { PatchTransferSchema } from "@/lib/validation/schemas";
import { executeTransferDecision } from "@/lib/services/transfer-service";

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const all = getTransferProposals(session.viewerId) as Record<string, unknown>[];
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
  const session = await resolveViewerSession(req);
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
}
