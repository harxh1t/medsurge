import { NextRequest, NextResponse } from "next/server";
import { withMutation, withQuery } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";
import { CreateHoldSchema, PatchHoldSchema } from "@/lib/validation/schemas";
import { canActForFacility, forbiddenResponse } from "@/lib/security/authorization";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";
import { createHold, confirmHold, releaseHold, listActiveHolds } from "@/lib/db/holds";

export async function GET(req: NextRequest) {
  return withQuery(req, { requireSigned: true }, ({ session }) => {
    const holds = listActiveHolds(session.viewerId);
    return NextResponse.json({ viewerId: session.viewerId, holds });
  });
}

export async function POST(req: NextRequest) {
  return withMutation(
    req,
    CreateHoldSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "holds-mut",
        max: SEARCH_RATE_LIMIT_MAX,
        windowMs: SEARCH_RATE_LIMIT_WINDOW_MS,
      },
    },
    ({ session, body }) => {
      const buyerNode = session.isAnalyst ? body.buyerNode || "ret-yelahanka" : session.viewerId;

      if (!canActForFacility(session, buyerNode)) {
        return forbiddenResponse("Cannot create hold for another facility");
      }

      const result = createHold({
        buyerNode,
        vendorNode: body.vendorNode,
        batchId: body.batchId,
        units: body.units,
        reasonRef: body.reasonRef,
        isSubstitute: body.isSubstitute,
        doctorConfirmed: body.doctorConfirmed,
      });

      if (!result.ok) {
        return errorResponse(
          "HOLD_CREATION_FAILED",
          result.statusCode ?? 409,
          result.error || "Unable to create hold"
        );
      }
      return NextResponse.json(result, { status: 201 });
    }
  );
}

export async function PATCH(req: NextRequest) {
  return withMutation(
    req,
    PatchHoldSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "holds-mut",
        max: SEARCH_RATE_LIMIT_MAX,
        windowMs: SEARCH_RATE_LIMIT_WINDOW_MS,
      },
    },
    ({ session, body }) => {
      const actorNode = session.isAnalyst ? body.actorNode || session.viewerId : session.viewerId;
      const allowAnalyst = (session.authenticated || session.signedDemo) && session.isAnalyst;
      const result =
        body.action === "confirm"
          ? confirmHold(body.holdId, actorNode, allowAnalyst)
          : releaseHold(body.holdId, actorNode, allowAnalyst);

      if (!result.ok) {
        return errorResponse(
          "HOLD_UPDATE_FAILED",
          result.statusCode ?? 400,
          result.error || "Unable to update hold"
        );
      }
      return NextResponse.json(result);
    }
  );
}
