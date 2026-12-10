import { getProcurementPlan } from "@/lib/db/repo";
import { resolvePageViewerId } from "@/lib/security/session";
import { ProcurementClient } from "./ProcurementClient";

export const dynamic = "force-dynamic";

export default async function ProcurementPage() {
  const viewerId = await resolvePageViewerId();
  const rows = getProcurementPlan(viewerId);
  const coveredByTransfer = rows.filter((r) => r.covered_by_transfer > 0).length;
  const needsPurchase = rows.length - coveredByTransfer;

  return (
    <ProcurementClient
      rows={rows as never[]}
      coveredByTransfer={coveredByTransfer}
      needsPurchase={needsPurchase}
    />
  );
}
