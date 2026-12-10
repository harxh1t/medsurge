import { NextRequest, NextResponse } from "next/server";
import { getTransferProposals } from "@/lib/db/repo";
import { withMutation, withQuery } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";
import { PatchTransferSchema } from "@/lib/validation/schemas";
import { executeTransferDecision } from "@/lib/services/transfer-service";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

export async function GET(req: NextRequest) {
  return withQuery(req, { requireSigned: true }, ({ session }) => {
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
  });
}

export async function PATCH(req: NextRequest) {
  return withMutation(
    req,
    PatchTransferSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "transfers-mut",
        max: SEARCH_RATE_LIMIT_MAX,
        windowMs: SEARCH_RATE_LIMIT_WINDOW_MS,
      },
    },
    ({ session, body }) => {
      const result = executeTransferDecision({
        proposalId: body.proposalId,
        action: body.action,
        requestedUnits: body.units,
        session,
      });

      if (!result.ok) {
        return errorResponse(
          "TRANSFER_DECISION_FAILED",
          result.statusCode ?? 400,
          result.error || "Transfer action failed"
        );
      }
      return NextResponse.json(result);
    }
  );
}
