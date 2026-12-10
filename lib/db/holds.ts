import crypto from "node:crypto";
import { getDb, runInTransaction } from "./client";
import { appendAuditLog } from "./repo";
import {
  HOLD_DURATION_MINUTES,
  MAX_HOLD_UNITS,
  REFERENCE_DATE,
  now,
} from "@/lib/config/constants";

export interface CreateHoldInput {
  buyerNode: string;
  vendorNode: string;
  batchId: string;
  units: number;
  reasonRef: string;
  isSubstitute?: boolean;
  doctorConfirmed?: boolean;
}

export interface HoldResult {
  ok: boolean;
  holdId?: string;
  units?: number;
  expiresAt?: string;
  availableAfter?: number;
  onHand?: number;
  error?: string;
  available?: number;
  statusCode?: number;
}

export function sweepExpiredHolds(): number {
  const db = getDb();
  const nowIso = now().toISOString();
  let count = 0;

  runInTransaction(
    db,
    () => {
      const expired = db
        .prepare(
          "SELECT id, vendor_node, batch_id, units FROM hold WHERE state = 'held' AND expires_at <= ?"
        )
        .all(nowIso) as {
        id: string;
        vendor_node: string;
        batch_id: string;
        units: number;
      }[];

      for (const h of expired) {
        db.prepare("UPDATE hold SET state = 'expired' WHERE id = ?").run(h.id);
        db.prepare(
          "UPDATE stock SET held = MAX(0, held - ?) WHERE node_id = ? AND batch_id = ?"
        ).run(h.units, h.vendor_node, h.batch_id);
        appendAuditLog(db, "system", "hold_expired", "hold", h.id, {
          units: h.units,
          batchId: h.batch_id,
        });
        count++;
      }
    },
    true
  );

  return count;
}

export function createHold(input: CreateHoldInput): HoldResult {
  if (!input.units || input.units <= 0 || !Number.isInteger(input.units)) {
    return { ok: false, statusCode: 400, error: "Hold quantity must be a positive integer" };
  }
  if (input.units > MAX_HOLD_UNITS) {
    return {
      ok: false,
      statusCode: 400,
      error: `Maximum ${MAX_HOLD_UNITS} units allowed per emergency hold`,
    };
  }
  if (input.isSubstitute && !input.doctorConfirmed) {
    return {
      ok: false,
      statusCode: 400,
      error: "Doctor confirmation required before holding a substitute brand",
    };
  }
  if (!input.reasonRef || input.reasonRef.trim().length < 2) {
    return { ok: false, statusCode: 400, error: "Emergency reason reference is required" };
  }

  sweepExpiredHolds();
  const db = getDb();

  return runInTransaction<HoldResult>(
    db,
    () => {
      const stockRow = db
        .prepare(
          `SELECT s.on_hand, s.held, b.item_id, b.expiry_date
           FROM stock s JOIN batch b ON s.batch_id = b.id
           WHERE s.node_id = ? AND s.batch_id = ?`
        )
        .get(input.vendorNode, input.batchId) as
        | { on_hand: number; held: number; item_id: string; expiry_date: string }
        | undefined;

      if (!stockRow) {
        return { ok: false, statusCode: 404, error: "Batch not found at vendor" };
      }

      if (stockRow.expiry_date <= REFERENCE_DATE) {
        return {
          ok: false,
          statusCode: 409,
          error: "Cannot hold an expired medicine batch",
        };
      }

      // Enforce one active hold per buyer per item
      const existing = db
        .prepare(
          `SELECT h.id FROM hold h JOIN batch b ON h.batch_id = b.id
           WHERE h.buyer_node = ? AND b.item_id = ? AND h.state = 'held'`
        )
        .get(input.buyerNode, stockRow.item_id) as { id: string } | undefined;

      if (existing) {
        return {
          ok: false,
          statusCode: 409,
          error: "Buyer already has an active hold for this medicine",
        };
      }

      const available = stockRow.on_hand - stockRow.held;
      if (input.units > available) {
        return {
          ok: false,
          statusCode: 409,
          error: `Insufficient available stock (requested ${input.units}, available ${available})`,
          available,
        };
      }

      const holdId = `hld-${crypto.randomUUID()}`;
      const currentNow = now();
      const createdAt = currentNow.toISOString();
      const expiresAt = new Date(
        currentNow.getTime() + HOLD_DURATION_MINUTES * 60 * 1000
      ).toISOString();

      db.prepare(
        `INSERT INTO hold (id, buyer_node, vendor_node, batch_id, units, state, reason_ref, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, 'held', ?, ?, ?)`
      ).run(
        holdId,
        input.buyerNode,
        input.vendorNode,
        input.batchId,
        input.units,
        input.reasonRef.trim(),
        createdAt,
        expiresAt
      );

      db.prepare("UPDATE stock SET held = held + ? WHERE node_id = ? AND batch_id = ?").run(
        input.units,
        input.vendorNode,
        input.batchId
      );

      appendAuditLog(db, input.buyerNode, "hold_created", "hold", holdId, {
        vendorNode: input.vendorNode,
        batchId: input.batchId,
        units: input.units,
        reasonRef: input.reasonRef.trim(),
        isSubstitute: Boolean(input.isSubstitute),
        doctorConfirmed: Boolean(input.doctorConfirmed),
      });

      return {
        ok: true,
        holdId,
        units: input.units,
        expiresAt,
        availableAfter: available - input.units,
        onHand: stockRow.on_hand,
      };
    },
    true
  );
}

export function confirmHold(
  holdId: string,
  actorNode: string,
  isAnalyst = false
): { ok: boolean; statusCode?: number; error?: string } {
  const db = getDb();
  const nowIso = now().toISOString();

  return runInTransaction(
    db,
    () => {
      const h = db
        .prepare("SELECT * FROM hold WHERE id = ?")
        .get(holdId) as
        | {
            id: string;
            buyer_node: string;
            vendor_node: string;
            batch_id: string;
            units: number;
            state: string;
            expires_at: string;
          }
        | undefined;

      if (!h || h.state !== "held") {
        return { ok: false, statusCode: 400, error: "Hold is not in active held state" };
      }

      if (!isAnalyst && actorNode !== h.buyer_node && actorNode !== h.vendor_node) {
        return { ok: false, statusCode: 403, error: "Not authorized to confirm this hold" };
      }

      if (h.expires_at <= nowIso) {
        db.prepare("UPDATE hold SET state = 'expired' WHERE id = ?").run(holdId);
        db.prepare(
          "UPDATE stock SET held = MAX(0, held - ?) WHERE node_id = ? AND batch_id = ?"
        ).run(h.units, h.vendor_node, h.batch_id);
        appendAuditLog(db, actorNode, "hold_expired_on_confirm", "hold", holdId, {
          units: h.units,
        });
        return { ok: false, statusCode: 409, error: "Hold has expired" };
      }

      const stockRow = db
        .prepare("SELECT on_hand, held FROM stock WHERE node_id = ? AND batch_id = ?")
        .get(h.vendor_node, h.batch_id) as { on_hand: number; held: number } | undefined;

      if (!stockRow || stockRow.on_hand < h.units || stockRow.held < h.units) {
        return { ok: false, statusCode: 409, error: "Insufficient reserved stock to confirm" };
      }

      db.prepare("UPDATE hold SET state = 'confirmed' WHERE id = ?").run(holdId);
      db.prepare(
        "UPDATE stock SET on_hand = on_hand - ?, held = held - ? WHERE node_id = ? AND batch_id = ?"
      ).run(h.units, h.units, h.vendor_node, h.batch_id);

      appendAuditLog(db, actorNode, "hold_confirmed", "hold", holdId, { units: h.units });
      return { ok: true };
    },
    true
  );
}

export function releaseHold(
  holdId: string,
  actorNode: string,
  isAnalyst = false
): { ok: boolean; statusCode?: number; error?: string } {
  const db = getDb();
  return runInTransaction(
    db,
    () => {
      const h = db
        .prepare("SELECT * FROM hold WHERE id = ?")
        .get(holdId) as
        | {
            id: string;
            buyer_node: string;
            vendor_node: string;
            batch_id: string;
            units: number;
            state: string;
          }
        | undefined;

      if (!h || h.state !== "held") {
        return { ok: false, statusCode: 400, error: "Hold is not in active held state" };
      }

      if (!isAnalyst && actorNode !== h.buyer_node && actorNode !== h.vendor_node) {
        return { ok: false, statusCode: 403, error: "Not authorized to release this hold" };
      }

      db.prepare("UPDATE hold SET state = 'released' WHERE id = ?").run(holdId);
      db.prepare(
        "UPDATE stock SET held = MAX(0, held - ?) WHERE node_id = ? AND batch_id = ?"
      ).run(h.units, h.vendor_node, h.batch_id);

      appendAuditLog(db, actorNode, "hold_released", "hold", holdId, { units: h.units });
      return { ok: true };
    },
    true
  );
}

export function listActiveHolds(viewerNodeId: string) {
  sweepExpiredHolds();
  const db = getDb();
  const sql = `
    SELECT h.*, b.batch_no, b.item_id, i.brand_name,
           bn.name as buyer_name, vn.name as vendor_name
    FROM hold h
    JOIN batch b ON h.batch_id = b.id
    JOIN item i ON b.item_id = i.id
    JOIN node bn ON h.buyer_node = bn.id
    JOIN node vn ON h.vendor_node = vn.id
    WHERE h.state = 'held'
  `;
  const rows =
    viewerNodeId === "analyst"
      ? db.prepare(`${sql} ORDER BY h.created_at DESC`).all()
      : db
          .prepare(`${sql} AND (h.buyer_node = ? OR h.vendor_node = ?) ORDER BY h.created_at DESC`)
          .all(viewerNodeId, viewerNodeId);

  return rows.map((r) => ({ ...(r as Record<string, unknown>) }));
}
