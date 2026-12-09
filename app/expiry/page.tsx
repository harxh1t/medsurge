import { cookies } from "next/headers";
import { getExpiryBatches } from "@/lib/db/repo";
import { ExpiryClient } from "./ExpiryClient";

export const dynamic = "force-dynamic";

export default async function ExpiryPage() {
  const cookieStore = await cookies();
  const viewerId = cookieStore.get("medsurge_viewer")?.value || "analyst";
  const batches = getExpiryBatches(viewerId);

  return <ExpiryClient viewerId={viewerId} batches={batches as never[]} />;
}
