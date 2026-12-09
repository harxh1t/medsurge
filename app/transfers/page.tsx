import { cookies } from "next/headers";
import { getTransferProposals } from "@/lib/db/repo";
import { TransfersClient } from "./TransfersClient";

export const dynamic = "force-dynamic";

export default async function TransfersPage() {
  const cookieStore = await cookies();
  const viewerId = cookieStore.get("medsurge_viewer")?.value || "analyst";
  const all = getTransferProposals(viewerId) as Record<string, unknown>[];

  const proposed = all.filter((t) => t.status === "proposed");
  const approved = all.filter((t) => t.status === "approved");
  const rejected = all.filter((t) => t.status === "rejected_constraint" || t.status === "rejected");

  return (
    <TransfersClient
      viewerId={viewerId}
      initialProposed={proposed as never[]}
      initialApproved={approved as never[]}
      initialRejected={rejected as never[]}
    />
  );
}
