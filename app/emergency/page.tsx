import { getViewerNode } from "@/lib/db/repo";
import { resolvePageViewerId } from "@/lib/security/session";
import { EmergencyClient } from "./EmergencyClient";

export const dynamic = "force-dynamic";

export default async function EmergencyPage() {
  const viewerId = await resolvePageViewerId();
  const node = getViewerNode(viewerId);
  const viewerName =
    viewerId === "analyst" ? "Yelahanka Chemist (Demo View)" : node?.name ?? viewerId;

  return <EmergencyClient viewerId={viewerId} viewerName={viewerName} />;
}
