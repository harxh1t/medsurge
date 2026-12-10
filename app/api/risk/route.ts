import { NextRequest, NextResponse } from "next/server";
import { getRiskMatrix, getStockoutDetail } from "@/lib/db/repo";
import { resolveViewerSession } from "@/lib/security/session";

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const viewerId = session.viewerId;

  const itemId = req.nextUrl.searchParams.get("itemId");
  const nodeId = req.nextUrl.searchParams.get("nodeId") || viewerId;

  if (itemId) {
    const detail = getStockoutDetail(viewerId, nodeId, itemId);
    if (!detail) {
      return NextResponse.json({ error: "Not found or outside viewer scope" }, { status: 404 });
    }
    return NextResponse.json({ viewerId, detail });
  }

  const rows = getRiskMatrix(viewerId);
  return NextResponse.json({ viewerId, count: rows.length, rows });
}
