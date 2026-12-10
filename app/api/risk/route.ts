import { NextRequest, NextResponse } from "next/server";
import { getRiskMatrix, getStockoutDetail } from "@/lib/db/repo";
import { withQuery } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";

export async function GET(req: NextRequest) {
  return withQuery(req, { requireSigned: true }, ({ session }) => {
    const viewerId = session.viewerId;
    const itemId = req.nextUrl.searchParams.get("itemId");
    const nodeId = req.nextUrl.searchParams.get("nodeId") || viewerId;

    if (itemId) {
      const detail = getStockoutDetail(viewerId, nodeId, itemId);
      if (!detail) {
        return errorResponse("NOT_FOUND", 404, "Not found or outside viewer scope");
      }
      return NextResponse.json({ viewerId, detail });
    }

    const rows = getRiskMatrix(viewerId);
    return NextResponse.json({ viewerId, count: rows.length, rows });
  });
}
