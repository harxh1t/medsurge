import { cookies } from "next/headers";
import { getViewerNode } from "@/lib/db/repo";
import { EmergencyClient } from "./EmergencyClient";

export const dynamic = "force-dynamic";

export default async function EmergencyPage() {
  const cookieStore = await cookies();
  const viewerId = cookieStore.get("medsurge_viewer")?.value || "analyst";
  const node = getViewerNode(viewerId);
  const viewerName =
    viewerId === "analyst" ? "Yelahanka Chemist (Demo View)" : node?.name ?? viewerId;

  return <EmergencyClient viewerId={viewerId} viewerName={viewerName} />;
}
