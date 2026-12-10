import { getExpiryBatches } from "@/lib/db/repo";
import { resolvePageViewerId } from "@/lib/security/session";
import { ExpiryClient } from "./ExpiryClient";

export const dynamic = "force-dynamic";

export default async function ExpiryPage() {
  const viewerId = await resolvePageViewerId();
  const batches = getExpiryBatches(viewerId);

  return <ExpiryClient viewerId={viewerId} batches={batches} />;
}
