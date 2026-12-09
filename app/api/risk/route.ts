import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getRiskMatrix, getStockoutDetail } from "@/lib/db/repo";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const viewerId =
    req.nextUrl.searchParams.get("viewer") ||
    cookieStore.get("medsurge_viewer")?.value ||
    "analyst";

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
