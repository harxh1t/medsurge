import { getDb, runInTransaction } from "@/lib/db/client";
import { appendAuditLog } from "@/lib/db/repo";
import { canApproveTransfer } from "@/lib/security/authorization";
import { simulateStockout } from "@/lib/algo/montecarlo";
import { MONTE_CARLO_TRIALS, REFERENCE_DATE } from "@/lib/config/constants";
import type { ViewerSession } from "@/lib/security/session";

export interface TransferDecisionResult {
  ok: boolean;
  status?: "approved" | "rejected";
  units?: number;
  riskBefore?: number;
  riskAfter?: number;
  daysOfCoverAfter?: number;
  statusCode?: number;
  error?: string;
}

function recomputeNodeItemRisk(
  db: ReturnType<typeof getDb>,
  nodeId: string,
  itemId: string
): { pStockout: number; daysOfCover: number; expectedShortfall: number } | null {
  const availRow = db
    .prepare(
      `SELECT COALESCE(SUM(s.on_hand - s.held), 0) as total_avail
       FROM stock s JOIN batch b ON s.batch_id = b.id
       WHERE s.node_id = ? AND b.item_id = ? AND b.expiry_date > ?`
    )
    .get(nodeId, itemId, REFERENCE_DATE) as { total_avail: number };

  const existingRisk = db
    .prepare("SELECT lead_days FROM risk WHERE node_id = ? AND item_id = ?")
    .get(nodeId, itemId) as { lead_days: number } | undefined;

  if (!existingRisk) return null;

  const forecastRow = db
    .prepare(
      `SELECT AVG(point) as avg_weekly
       FROM forecast
       WHERE node_id = ? AND item_id = ? AND horizon_week <= 4`
    )
    .get(nodeId, itemId) as { avg_weekly: number | null };

  const evRow = db
    .prepare(
      "SELECT numbers_json FROM evidence WHERE subject_type = 'risk' AND subject_id = ?"
    )
    .get(`${nodeId}::${itemId}`) as { numbers_json: string } | undefined;

  let residuals: number[] = [-0.5, 0, 0.5];
  let leadSamples: number[] = [Math.max(1, existingRisk.lead_days)];
  let parsedEv: Record<string, unknown> | null = null;
  if (evRow) {
    try {
      parsedEv = JSON.parse(evRow.numbers_json) as Record<string, unknown>;
      if (Array.isArray(parsedEv.residuals) && parsedEv.residuals.length > 0) {
        residuals = parsedEv.residuals.map(Number).filter(Number.isFinite);
      }
      if (Array.isArray(parsedEv.leadSamples) && parsedEv.leadSamples.length > 0) {
        leadSamples = parsedEv.leadSamples.map(Number).filter((n) => Number.isFinite(n) && n >= 1);
      }
    } catch {
      parsedEv = null;
    }
  }

  const dailyMean =
    forecastRow?.avg_weekly && forecastRow.avg_weekly > 0
      ? forecastRow.avg_weekly / 7
      : 1;

  const sim = simulateStockout(
    availRow.total_avail,
    dailyMean,
    residuals.length > 0 ? residuals : [-0.5, 0, 0.5],
    leadSamples.length > 0 ? leadSamples : [Math.max(1, existingRisk.lead_days)],
    MONTE_CARLO_TRIALS
  );

  db.prepare(
    `UPDATE risk
     SET p_stockout = ?, days_of_cover = ?, expected_shortfall_units = ?
     WHERE node_id = ? AND item_id = ?`
  ).run(
    sim.pStockout,
    sim.medianDaysOfCover,
    sim.expectedShortfallUnits,
    nodeId,
    itemId
  );

  // Synchronize reorder quantity with updated stock
  db.prepare(
    `UPDATE reorder
     SET suggested_qty = MAX(0, CAST(ROUND(order_up_to - ?) AS INTEGER))
     WHERE node_id = ? AND item_id = ?`
  ).run(availRow.total_avail, nodeId, itemId);

  // Synchronize Decision Brief evidence numbers
  if (parsedEv) {
    parsedEv.onHand = availRow.total_avail;
    parsedEv.daysOfCover = sim.medianDaysOfCover;
    parsedEv.pStockout = sim.pStockout;
    parsedEv.expectedShortfall = sim.expectedShortfallUnits;
    db.prepare(
      "UPDATE evidence SET numbers_json = ? WHERE subject_type = 'risk' AND subject_id = ?"
    ).run(JSON.stringify(parsedEv), `${nodeId}::${itemId}`);
  }

  return {
    pStockout: sim.pStockout,
    daysOfCover: sim.medianDaysOfCover,
    expectedShortfall: sim.expectedShortfallUnits,
  };
}

export function executeTransferDecision(params: {
  proposalId: string;
  action: "approve" | "reject";
  requestedUnits?: number;
  session: ViewerSession;
}): TransferDecisionResult {
  const db = getDb();

  const txResult = runInTransaction<
    TransferDecisionResult & {
      _postCommit?: {
        propId: string;
        fromNode: string;
        toNode: string;
        itemId: string;
        moveUnits: number;
        riskBefore: number;
        riskAfterFallback: number;
      };
    }
  >(
    db,
    () => {
      const prop = db
        .prepare("SELECT * FROM transfer_proposal WHERE id = ?")
        .get(params.proposalId) as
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

      if (!prop) {
        return { ok: false, statusCode: 404, error: "Transfer proposal not found" };
      }

      if (!canApproveTransfer(params.session, prop)) {
        return {
          ok: false,
          statusCode: 403,
          error: "Not authorized to modify this transfer proposal",
        };
      }

      if (prop.status !== "proposed") {
        return {
          ok: false,
          statusCode: 409,
          error: "Transfer proposal not in proposed state",
        };
      }

      if (params.action === "reject") {
        db.prepare("UPDATE transfer_proposal SET status = 'rejected' WHERE id = ?").run(prop.id);
        appendAuditLog(db, params.session.viewerId, "transfer_rejected", "transfer_proposal", prop.id, {});
        return { ok: true, status: "rejected" };
      }

      const moveUnits = params.requestedUnits ?? prop.units;
      if (!Number.isInteger(moveUnits) || moveUnits < 1 || moveUnits > prop.units) {
        return {
          ok: false,
          statusCode: 400,
          error: `Transfer quantity must be an integer between 1 and ${prop.units}`,
        };
      }

      const batchRow = db
        .prepare("SELECT expiry_date FROM batch WHERE id = ?")
        .get(prop.batch_id) as { expiry_date: string } | undefined;

      if (!batchRow || batchRow.expiry_date <= REFERENCE_DATE) {
        return {
          ok: false,
          statusCode: 409,
          error: "Cannot transfer an expired medicine batch",
        };
      }

      const donorBatchStock = db
        .prepare("SELECT on_hand, held FROM stock WHERE node_id = ? AND batch_id = ?")
        .get(prop.from_node, prop.batch_id) as
        | { on_hand: number; held: number }
        | undefined;

      const batchAvailable = donorBatchStock ? donorBatchStock.on_hand - donorBatchStock.held : 0;
      if (!donorBatchStock || batchAvailable < moveUnits) {
        return {
          ok: false,
          statusCode: 409,
          error: `Insufficient available donor batch stock (requested ${moveUnits}, available ${batchAvailable})`,
        };
      }

      const donorTotalRow = db
        .prepare(
          `SELECT COALESCE(SUM(s.on_hand - s.held), 0) as total_avail
           FROM stock s JOIN batch b ON s.batch_id = b.id
           WHERE s.node_id = ? AND b.item_id = ? AND b.expiry_date > ?`
        )
        .get(prop.from_node, prop.item_id, REFERENCE_DATE) as { total_avail: number };

      const donorReorder = db
        .prepare("SELECT rop FROM reorder WHERE node_id = ? AND item_id = ?")
        .get(prop.from_node, prop.item_id) as { rop: number } | undefined;

      const donorRop = donorReorder?.rop ?? 0;
      if (donorTotalRow.total_avail - moveUnits < donorRop) {
        return {
          ok: false,
          statusCode: 409,
          error: `Transfer would drop donor total stock below reorder point (${donorRop} units)`,
        };
      }

      // 1. Atomically deduct from donor stock
      db.prepare(
        "UPDATE stock SET on_hand = on_hand - ? WHERE node_id = ? AND batch_id = ?"
      ).run(moveUnits, prop.from_node, prop.batch_id);

      // 2. Atomically credit receiver stock for the transferred batch
      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO stock (node_id, batch_id, on_hand, held, last_synced_at)
         VALUES (?, ?, ?, 0, ?)
         ON CONFLICT(node_id, batch_id) DO UPDATE SET
           on_hand = stock.on_hand + excluded.on_hand,
           last_synced_at = excluded.last_synced_at`
      ).run(prop.to_node, prop.batch_id, moveUnits, nowIso);

      // 3. Mark proposal approved inside the short write transaction
      db.prepare(
        "UPDATE transfer_proposal SET status = 'approved', units = ? WHERE id = ?"
      ).run(moveUnits, prop.id);

      return {
        ok: true,
        status: "approved",
        units: moveUnits,
        riskBefore: prop.risk_before,
        riskAfter: prop.risk_after,
        _postCommit: {
          propId: prop.id,
          fromNode: prop.from_node,
          toNode: prop.to_node,
          itemId: prop.item_id,
          moveUnits,
          riskBefore: prop.risk_before,
          riskAfterFallback: prop.risk_after,
        },
      };
    },
    true
  );

  if (!txResult.ok || !txResult._postCommit) {
    return txResult;
  }

  // Recompute Monte Carlo risk outside the BEGIN IMMEDIATE write lock
  const meta = txResult._postCommit;
  const receiverUpdated = recomputeNodeItemRisk(db, meta.toNode, meta.itemId);
  recomputeNodeItemRisk(db, meta.fromNode, meta.itemId);

  const newRisk = receiverUpdated?.pStockout ?? meta.riskAfterFallback;
  const newDaysOfCover = receiverUpdated?.daysOfCover ?? 7;

  db.prepare("UPDATE transfer_proposal SET risk_after = ? WHERE id = ?").run(newRisk, meta.propId);
  appendAuditLog(db, params.session.viewerId, "transfer_approved", "transfer_proposal", meta.propId, {
    units: meta.moveUnits,
    riskBefore: meta.riskBefore,
    riskAfter: newRisk,
    daysOfCoverAfter: newDaysOfCover,
  });

  return {
    ok: true,
    status: "approved",
    units: meta.moveUnits,
    riskBefore: meta.riskBefore,
    riskAfter: newRisk,
    daysOfCoverAfter: newDaysOfCover,
  };
}
