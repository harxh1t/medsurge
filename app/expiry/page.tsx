import { getExpiryBatches } from "@/lib/db/repo";
import { resolveViewerSession } from "@/lib/security/session";
import { ExpiryClient } from "./ExpiryClient";

export const dynamic = "force-dynamic";

export default async function ExpiryPage() {
  const { viewerId } = await resolveViewerSession();
  const batches = getExpiryBatches(viewerId);

  return <ExpiryClient viewerId={viewerId} batches={batches as never[]} />;
}
