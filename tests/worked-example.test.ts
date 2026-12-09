import { describe, it, expect } from "vitest";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

describe("Worked Example & Precomputed Pipeline", () => {
  const dbPath = path.join(process.cwd(), "medsurge.db");

  it("reproduces Facility A predicted to run out of Medicine X in 4 days and transfer proposed from Facility B", () => {
    const db = new DatabaseSync(dbPath);
    const risk = db
      .prepare("SELECT days_of_cover, p_stockout FROM risk WHERE node_id = ? AND item_id = ?")
      .get("fac-a", "med-x") as { days_of_cover: number; p_stockout: number };

    expect(risk).toBeDefined();
    expect(risk.days_of_cover).toBe(4);
    expect(risk.p_stockout).toBeGreaterThanOrEqual(0.8);

    const transfer = db
      .prepare(
        "SELECT from_node, to_node, units, status FROM transfer_proposal WHERE to_node = ? AND item_id = ? AND status = 'proposed'"
      )
      .get("fac-a", "med-x") as { from_node: string; to_node: string; units: number; status: string };

    expect(transfer).toBeDefined();
    expect(transfer.from_node).toBe("fac-b");
    expect(transfer.units).toBeGreaterThan(0);

    const rejected = db
      .prepare("SELECT COUNT(*) as c FROM transfer_proposal WHERE status = 'rejected_constraint' AND reject_reason IS NOT NULL")
      .get() as { c: number };
    expect(rejected.c).toBeGreaterThanOrEqual(2);

    db.close();
  });
});
