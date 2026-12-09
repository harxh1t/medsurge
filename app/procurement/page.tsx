import { cookies } from "next/headers";
import { getProcurementPlan } from "@/lib/db/repo";
import { ProcurementClient } from "./ProcurementClient";

export const dynamic = "force-dynamic";

export default async function ProcurementPage() {
  const cookieStore = await cookies();
  const viewerId = cookieStore.get("medsurge_viewer")?.value || "analyst";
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
