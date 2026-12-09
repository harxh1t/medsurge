import { cookies } from "next/headers";
import { getCommandCenterData, getViewerNode } from "@/lib/db/repo";
import { CommandCenterClient } from "./CommandCenterClient";

export const dynamic = "force-dynamic";

export default async function CommandCenterPage() {
  const cookieStore = await cookies();
  const viewerId = cookieStore.get("medsurge_viewer")?.value || "analyst";
  const node = getViewerNode(viewerId);
  const viewerName =
    viewerId === "analyst" ? "Platform Analyst (All Nodes)" : node?.name ?? viewerId;

  const data = getCommandCenterData(viewerId);

  return (
    <CommandCenterClient
      viewerId={viewerId}
      viewerName={viewerName}
      kpis={data.kpis}
      actNow={data.actNow}
      mapNodes={data.mapNodes}
    />
  );
}
