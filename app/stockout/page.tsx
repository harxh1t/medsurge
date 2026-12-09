import { cookies } from "next/headers";
import { getRiskMatrix, getStockoutDetail, getViewerNode } from "@/lib/db/repo";
import { StockoutClient } from "./StockoutClient";

export const dynamic = "force-dynamic";

export default async function StockoutPage() {
  const cookieStore = await cookies();
  const viewerId = cookieStore.get("medsurge_viewer")?.value || "analyst";
  const node = getViewerNode(viewerId);
  const viewerName =
    viewerId === "analyst" ? "Platform Analyst (All Nodes)" : node?.name ?? viewerId;
  const rows = getRiskMatrix(viewerId);
  const first = rows[0];
  const initialDetail = first
    ? getStockoutDetail(viewerId, first.node_id, first.item_id)
    : null;

  return (
    <StockoutClient
      viewerId={viewerId}
      viewerName={viewerName}
      rows={rows}
      initialDetail={initialDetail as never}
    />
  );
}
