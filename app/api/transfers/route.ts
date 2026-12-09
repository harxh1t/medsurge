import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb, runInTransaction } from "@/lib/db/client";
import { appendAuditLog, getTransferProposals } from "@/lib/db/repo";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const viewerId =
    req.nextUrl.searchParams.get("viewer") ||
    cookieStore.get("medsurge_viewer")?.value ||
    "analyst";

  const all = getTransferProposals(viewerId) as Record<string, unknown>[];
  const proposed = all.filter((t) => t.status === "proposed");
  const approved = all.filter((t) => t.status === "approved");
  const rejected = all.filter((t) => t.status === "rejected_constraint" || t.status === "rejected");

  return NextResponse.json({
    viewerId,
    proposed,
    approved,
    rejected,
  });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as {
    proposalId: string;
    action: "approve" | "reject";
    units?: number;
    actorNode: string;
  };

  const db = getDb();
  const result = runInTransaction(
    db,
    () => {
      const prop = db
        .prepare("SELECT * FROM transfer_proposal WHERE id = ?")
        .get(body.proposalId) as
        | {
            id: string;
            item_id: string;
            from_node: string;
            to_node: string;
            batch_id: string;
            units: number;
            risk_before: number;
            risk_after: number;
            status: string;
          }
        | undefined;

      if (!prop || prop.status !== "proposed") {
        return { ok: false, error: "Transfer proposal not in proposed state" };
      }

      if (body.action === "reject") {
        db.prepare("UPDATE transfer_proposal SET status = 'rejected' WHERE id = ?").run(prop.id);
        appendAuditLog(db, body.actorNode, "transfer_rejected", "transfer_proposal", prop.id, {});
        return { ok: true, status: "rejected" };
      }

      const moveUnits = Math.max(1, Math.min(prop.units * 2, body.units ?? prop.units));
      // Deduct from donor stock
      db.prepare(
        "UPDATE stock SET on_hand = MAX(0, on_hand - ?) WHERE node_id = ? AND batch_id = ?"
      ).run(moveUnits, prop.from_node, prop.batch_id);

      // Update receiver risk
      db.prepare(
        "UPDATE risk SET p_stockout = ?, days_of_cover = days_of_cover + 7 WHERE node_id = ? AND item_id = ?"
      ).run(prop.risk_after, prop.to_node, prop.item_id);

      db.prepare("UPDATE transfer_proposal SET status = 'approved', units = ? WHERE id = ?").run(
        moveUnits,
        prop.id
      );

      appendAuditLog(db, body.actorNode, "transfer_approved", "transfer_proposal", prop.id, {
        units: moveUnits,
        riskBefore: prop.risk_before,
        riskAfter: prop.risk_after,
      });

      return {
        ok: true,
        status: "approved",
        riskBefore: prop.risk_before,
        riskAfter: prop.risk_after,
      };
    },
    true
  );

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result);
}
