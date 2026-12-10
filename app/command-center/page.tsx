import { getCommandCenterData, getViewerNode } from "@/lib/db/repo";
import { resolveViewerSession } from "@/lib/security/session";
import { CommandCenterClient } from "./CommandCenterClient";

export const dynamic = "force-dynamic";

export default async function CommandCenterPage() {
  const { viewerId } = await resolveViewerSession();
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
