import { getProcurementPlan } from "@/lib/db/repo";
import { resolveViewerSession } from "@/lib/security/session";
import { ProcurementClient } from "./ProcurementClient";

export const dynamic = "force-dynamic";

export default async function ProcurementPage() {
  const { viewerId } = await resolveViewerSession();
  const rows = getProcurementPlan(viewerId) as Record<string, unknown>[];
  const coveredByTransfer = rows.filter((r) => Number(r.covered_by_transfer ?? 0) > 0).length;
  const needsPurchase = rows.length - coveredByTransfer;

  return (
    <ProcurementClient
      rows={rows as never[]}
      coveredByTransfer={coveredByTransfer}
      needsPurchase={needsPurchase}
    />
  );
}
