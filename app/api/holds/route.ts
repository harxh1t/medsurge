import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/api/request";
import { handleApiError } from "@/lib/api/errors";
import { CreateHoldSchema, PatchHoldSchema } from "@/lib/validation/schemas";
import { resolveViewerSession } from "@/lib/security/session";
import { canActForFacility, forbiddenResponse } from "@/lib/security/authorization";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";
import {
  createHold,
  confirmHold,
  releaseHold,
  listActiveHolds,
} from "@/lib/db/holds";

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const holds = listActiveHolds(session.viewerId);
  return NextResponse.json({ viewerId: session.viewerId, holds });
}

export async function POST(req: NextRequest) {
  try {
    const csrfErr = verifyMutationSecurity(req);
    if (csrfErr) return csrfErr;

    const session = await resolveViewerSession(req);
    const rl = checkRateLimit(
      getClientKey(req, "holds-mut", session.viewerId),
      SEARCH_RATE_LIMIT_MAX,
      SEARCH_RATE_LIMIT_WINDOW_MS
    );
    if (!rl.allowed) return rl.response;

    const parsed = await parseJsonBody(req, CreateHoldSchema);
    if (!parsed.ok) return parsed.response;

    const buyerNode = session.isAnalyst
      ? parsed.data.buyerNode || "ret-yelahanka"
      : session.viewerId;

    if (!canActForFacility(session, buyerNode)) {
      return forbiddenResponse("Cannot create hold for another facility");
    }

    const result = createHold({
      buyerNode,
      vendorNode: parsed.data.vendorNode,
      batchId: parsed.data.batchId,
      units: parsed.data.units,
      reasonRef: parsed.data.reasonRef,
      isSubstitute: parsed.data.isSubstitute,
      doctorConfirmed: parsed.data.doctorConfirmed,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: result.statusCode ?? 409 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const csrfErr = verifyMutationSecurity(req);
    if (csrfErr) return csrfErr;

    const session = await resolveViewerSession(req);
    const rl = checkRateLimit(
      getClientKey(req, "holds-mut", session.viewerId),
      SEARCH_RATE_LIMIT_MAX,
      SEARCH_RATE_LIMIT_WINDOW_MS
    );
    if (!rl.allowed) return rl.response;

    const parsed = await parseJsonBody(req, PatchHoldSchema);
    if (!parsed.ok) return parsed.response;

    const actorNode = session.isAnalyst
      ? parsed.data.actorNode || session.viewerId
      : session.viewerId;

    const allowAnalyst = (session.authenticated || session.signedDemo) && session.isAnalyst;
    const result =
      parsed.data.action === "confirm"
        ? confirmHold(parsed.data.holdId, actorNode, allowAnalyst)
        : releaseHold(parsed.data.holdId, actorNode, allowAnalyst);

    if (!result.ok) {
      return NextResponse.json(result, { status: result.statusCode ?? 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
