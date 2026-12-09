import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createHold,
  confirmHold,
  releaseHold,
  listActiveHolds,
} from "@/lib/db/holds";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const viewerId =
    req.nextUrl.searchParams.get("viewer") ||
    cookieStore.get("medsurge_viewer")?.value ||
    "analyst";

  const holds = listActiveHolds(viewerId);
  return NextResponse.json({ viewerId, holds });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    buyerNode: string;
    vendorNode: string;
    batchId: string;
    units: number;
    reasonRef: string;
    isSubstitute?: boolean;
    doctorConfirmed?: boolean;
  };

  const result = createHold(body);
  if (!result.ok) {
    return NextResponse.json(result, { status: 409 });
  }
  return NextResponse.json(result, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as {
    holdId: string;
    action: "confirm" | "release";
    actorNode: string;
  };

  const result =
    body.action === "confirm"
      ? confirmHold(body.holdId, body.actorNode)
      : releaseHold(body.holdId, body.actorNode);

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result);
}
