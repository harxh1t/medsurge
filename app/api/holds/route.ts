import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/api/request";
import { CreateHoldSchema, PatchHoldSchema } from "@/lib/validation/schemas";
import { resolveViewerSession } from "@/lib/security/session";
import { canActForFacility, forbiddenResponse } from "@/lib/security/authorization";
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
  const session = await resolveViewerSession(req);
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
}

export async function PATCH(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const parsed = await parseJsonBody(req, PatchHoldSchema);
  if (!parsed.ok) return parsed.response;

  const actorNode = session.isAnalyst
    ? parsed.data.actorNode || session.viewerId
    : session.viewerId;

  const result =
    parsed.data.action === "confirm"
      ? confirmHold(parsed.data.holdId, actorNode, session.isAnalyst)
      : releaseHold(parsed.data.holdId, actorNode, session.isAnalyst);

  if (!result.ok) {
    return NextResponse.json(result, { status: result.statusCode ?? 400 });
  }
  return NextResponse.json(result);
}
