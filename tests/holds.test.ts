import { describe, it, expect, beforeEach } from "vitest";
import { createHold, releaseHold } from "../lib/db/holds";
import { getDb } from "../lib/db/client";
import {
  getRiskMatrix,
  getProcurementPlan,
  getExpiryBatches,
  getEvidence,
} from "../lib/db/repo";
import { parseNaturalLanguageQuery } from "../lib/ai/query-schema";

describe("Phase 4 — Concurrency-Safe Holds, Privacy Scoping & NL Query", () => {
  beforeEach(() => {
    const db = getDb();
    // Clean up any test holds
    db.prepare("DELETE FROM hold WHERE reason_ref LIKE 'TEST-%'").run();
    db.prepare("UPDATE stock SET held = 0 WHERE batch_id = 'bat-00001'").run();
  });

  it("rejects a hold exceeding available stock", () => {
    const db = getDb();
    const row = db
      .prepare("SELECT node_id, batch_id, on_hand FROM stock WHERE on_hand > 0 LIMIT 1")
      .get() as { node_id: string; batch_id: string; on_hand: number };

    const res = createHold({
      buyerNode: "ret-yelahanka",
      vendorNode: row.node_id,
      batchId: row.batch_id,
      units: Math.min(50, row.on_hand + 10),
      reasonRef: "TEST-EXCEED",
    });

    if (row.on_hand < 50) {
      expect(res.ok).toBe(false);
      expect(res.error).toContain("Insufficient available stock");
    }
  });

  it("allows exactly one of two concurrent holds competing for the same batch", async () => {
    const db = getDb();
    // Find a batch with at least 4 units on_hand
    const row = db
      .prepare(
        `SELECT s.node_id, s.batch_id, s.on_hand
         FROM stock s JOIN node n ON s.node_id = n.id
         WHERE n.tier = 'wholesaler' AND s.on_hand >= 4 LIMIT 1`
      )
      .get() as { node_id: string; batch_id: string; on_hand: number };

    const reqUnits = row.on_hand - 1;
    // If reqUnits > 50, cap at 30 and temporarily set stock to 35 for deterministic race
    const useUnits = Math.min(30, reqUnits);
    db.prepare("UPDATE stock SET on_hand = ?, held = 0 WHERE node_id = ? AND batch_id = ?").run(
      useUnits + 1,
      row.node_id,
      row.batch_id
    );

    const [r1, r2] = await Promise.all([
      Promise.resolve().then(() =>
        createHold({
          buyerNode: "ret-yelahanka",
          vendorNode: row.node_id,
          batchId: row.batch_id,
          units: useUnits,
          reasonRef: "TEST-RACE-1",
        })
      ),
      Promise.resolve().then(() =>
        createHold({
          buyerNode: "ret-hsr",
          vendorNode: row.node_id,
          batchId: row.batch_id,
          units: useUnits,
          reasonRef: "TEST-RACE-2",
        })
      ),
    ]);

    const successes = [r1, r2].filter((r) => r.ok);
    const failures = [r1, r2].filter((r) => !r.ok);
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);

    // Release test hold and restore
    if (successes[0].holdId) {
      releaseHold(successes[0].holdId, "system");
    }
    db.prepare("UPDATE stock SET on_hand = ?, held = 0 WHERE node_id = ? AND batch_id = ?").run(
      row.on_hand,
      row.node_id,
      row.batch_id
    );
  });

  it("enforces viewerNodeId scoping across all repository functions", () => {
    const viewer = "ret-hebbal-hosp";
    const risks = getRiskMatrix(viewer);
    expect(risks.length).toBeGreaterThan(0);
    expect(risks.every((r) => r.node_id === viewer)).toBe(true);

    const proc = getProcurementPlan(viewer) as { node_id: string }[];
    expect(proc.every((p) => p.node_id === viewer)).toBe(true);

    const exp = getExpiryBatches(viewer) as { node_id: string }[];
    expect(exp.every((e) => e.node_id === viewer)).toBe(true);

    const crossEvidence = getEvidence(viewer, "risk", "ret-yelahanka::itm-insulin-1");
    expect(crossEvidence).toBeNull();
  });

  it("parses natural-language queries via Zod schema and rejects SQL", async () => {
    const ok = await parseNaturalLanguageQuery("which vital medicines run out in 7 days");
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.filter.metric).toBe("stockout");
      expect(ok.filter.criticality).toBe("V");
      expect(ok.filter.maxDaysCover).toBe(7);
    }

    const bad = await parseNaturalLanguageQuery("SELECT * FROM node; DROP TABLE stock;");
    expect(bad.ok).toBe(false);
  });
});
