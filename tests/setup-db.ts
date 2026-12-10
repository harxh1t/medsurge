import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb, initSchema } from "../lib/db/client";

const tmpDbPath = path.join(
  os.tmpdir(),
  `medsurge-test-${process.pid}-${Date.now()}.db`
);
process.env.MEDSURGE_DB_PATH = tmpDbPath;
// Never call external Gemini API during unit tests
delete process.env.GOOGLE_AI_STUDIO_API_KEY;

const db = getDb();
initSchema(db);

// Seed deterministic fixtures so unit tests pass on a fresh clone with zero pre-seeding
db.exec(`
  INSERT OR IGNORE INTO salt_group (salt_group_key, salt_composition, strength, dosage_form, release_type) VALUES
    ('sg-insulin', 'Human Insulin 30/70', '40IU', 'vial', 'immediate'),
    ('sg-medx', 'Compound X', '500mg', 'tablet', 'immediate');

  INSERT OR IGNORE INTO node (id, name, tier, institutional_buyer, area, lat, lng, licence_no, gstin, association_id, verified_at, cold_chain) VALUES
    ('ret-hebbal-hosp', 'Hebbal Hospital Pharmacy', 'retailer', 1, 'Hebbal', 13.0358, 77.597, 'KA-BLR-001', '29AABCU9603R1ZM', 'ASSOC-1', '2026-01-01', 1),
    ('ret-yelahanka', 'Yelahanka Chemist', 'retailer', 0, 'Yelahanka', 13.1007, 77.5963, 'KA-BLR-002', '29AABCU9603R1ZN', 'ASSOC-1', '2026-01-01', 1),
    ('ret-hsr', 'HSR Chemist', 'retailer', 0, 'HSR Layout', 12.9121, 77.6446, 'KA-BLR-003', '29AABCU9603R1ZO', 'ASSOC-1', '2026-01-01', 1),
    ('whs-central-1', 'Central Belt Wholesaler 1', 'wholesaler', 0, 'Indiranagar', 12.9784, 77.6408, 'KA-BLR-004', '29AABCU9603R1ZP', 'ASSOC-1', '2026-01-01', 1),
    ('fac-a', 'Facility A', 'retailer', 1, 'Koramangala', 12.9352, 77.6245, 'KA-BLR-005', '29AABCU9603R1ZQ', 'ASSOC-1', '2026-01-01', 1),
    ('fac-b', 'Facility B', 'retailer', 1, 'Indiranagar', 12.9784, 77.6408, 'KA-BLR-006', '29AABCU9603R1ZR', 'ASSOC-1', '2026-01-01', 1),
    ('fac-c', 'Facility C', 'retailer', 1, 'Whitefield', 12.9698, 77.7500, 'KA-BLR-007', '29AABCU9603R1ZS', 'ASSOC-1', '2026-01-01', 1);

  INSERT OR IGNORE INTO item (id, brand_name, company, salt_composition, strength, dosage_form, release_type, schedule, pack_size, criticality, cold_chain) VALUES
    ('itm-insulin-1', 'Human Mixtard 40IU', 'Novo', 'Human Insulin 30/70', '40IU', 'vial', 'immediate', 'H', 1, 'V', 1),
    ('med-x', 'Medicine X', 'MedCorp', 'Compound X', '500mg', 'tablet', 'immediate', 'H', 10, 'V', 0);

  INSERT OR IGNORE INTO batch (id, item_id, node_id, batch_no, mfg_date, expiry_date, mrp) VALUES
    ('bat-00001', 'itm-insulin-1', 'whs-central-1', 'B001', '2026-01-01', '2027-06-01', 120),
    ('bat-expired', 'itm-insulin-1', 'whs-central-1', 'BEXP', '2024-01-01', '2025-01-01', 120),
    ('bat-fac-a-x', 'med-x', 'fac-a', 'BX-A', '2026-01-01', '2027-06-01', 50),
    ('bat-fac-b-x', 'med-x', 'fac-b', 'BX-B', '2026-06-01', '2027-01-23', 50),
    ('bat-fac-c-x', 'med-x', 'fac-c', 'BX-C', '2026-01-01', '2027-06-01', 50);

  INSERT OR IGNORE INTO stock (node_id, batch_id, on_hand, held, last_synced_at) VALUES
    ('whs-central-1', 'bat-00001', 20, 0, '2026-12-09T00:00:00Z'),
    ('whs-central-1', 'bat-expired', 15, 0, '2026-12-09T00:00:00Z'),
    ('fac-a', 'bat-fac-a-x', 5, 0, '2026-12-09T00:00:00Z'),
    ('fac-b', 'bat-fac-b-x', 100, 0, '2026-12-09T00:00:00Z'),
    ('fac-c', 'bat-fac-c-x', 20, 0, '2026-12-09T00:00:00Z');

  INSERT OR IGNORE INTO reorder (node_id, item_id, rop, order_up_to, suggested_qty, order_by_date, service_level) VALUES
    ('ret-hebbal-hosp', 'itm-insulin-1', 22, 40, 20, '2026-12-10', 0.99),
    ('fac-a', 'med-x', 15, 45, 30, '2026-12-10', 0.99),
    ('fac-b', 'med-x', 20, 50, 0, '2026-12-20', 0.99),
    ('fac-c', 'med-x', 25, 50, 0, '2026-12-20', 0.99);

  INSERT OR IGNORE INTO risk (node_id, item_id, days_of_cover, p_stockout, expected_shortfall_units, lead_days, priority_score, cause_code) VALUES
    ('ret-hebbal-hosp', 'itm-insulin-1', 4.0, 0.82, 8, 5.5, 92, 'supplier_delay'),
    ('ret-yelahanka', 'itm-insulin-1', 6.0, 0.45, 4, 3.0, 65, 'late_ordering'),
    ('fac-a', 'med-x', 4.0, 0.88, 10, 4.0, 95, 'late_ordering'),
    ('fac-c', 'med-x', 12.0, 0.08, 0, 3.0, 20, 'healthy');

  INSERT OR IGNORE INTO forecast (node_id, item_id, horizon_week, point, lo, hi, method, backtest_mape) VALUES
    ('fac-a', 'med-x', 1, 8.75, 6, 12, 'croston_sba', 12.0);

  INSERT OR IGNORE INTO expiry_flag (batch_id, days_to_expiry, sell_through_prob, at_risk_units, recommended_action) VALUES
    ('bat-fac-b-x', 45, 0.40, 60, 'transfer');

  INSERT OR IGNORE INTO transfer_proposal (id, item_id, from_node, to_node, batch_id, units, distance_km, eta_min, shelf_life_on_arrival_days, risk_before, risk_after, benefit_score, cost_score, status, reject_reason) VALUES
    ('tr-worked-b-a', 'med-x', 'fac-b', 'fac-a', 'bat-fac-b-x', 30, 6.2, 22, 44, 0.88, 0.04, 4.2, 1.0, 'proposed', NULL),
    ('tr-rej-1', 'med-x', 'fac-c', 'fac-a', 'bat-fac-c-x', 0, 14.5, 42, 175, 0.88, 0.88, 0.0, 1.0, 'rejected_constraint', 'Donor below reorder point headroom'),
    ('tr-rej-2', 'itm-insulin-1', 'whs-central-1', 'ret-hebbal-hosp', 'bat-00001', 0, 45.2, 95, 170, 0.82, 0.82, 0.0, 1.0, 'rejected_constraint', 'Exceeds 40 km lateral transfer radius');

  INSERT OR IGNORE INTO evidence (subject_type, subject_id, reason_code, reason_text, numbers_json) VALUES
    ('risk', 'ret-hebbal-hosp::itm-insulin-1', 'supplier_delay', 'Supplier delay at Hebbal', '{"nodeName":"Hebbal Hospital Pharmacy","itemName":"Human Mixtard 40IU","daysOfCover":4,"pStockout":0.82,"expectedShortfall":8,"causeCode":"supplier_delay","onHand":7,"rop":22,"leadDays":5.5}'),
    ('risk', 'ret-yelahanka::itm-insulin-1', 'late_ordering', 'Late ordering at Yelahanka', '{"nodeName":"Yelahanka Chemist","itemName":"Human Mixtard 40IU","daysOfCover":6,"pStockout":0.45,"expectedShortfall":4,"causeCode":"late_ordering","onHand":10,"rop":18,"leadDays":3}');
`);

process.on("exit", () => {
  try {
    db.close();
  } catch {
    // ignore
  }
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      if (fs.existsSync(tmpDbPath + suffix)) fs.unlinkSync(tmpDbPath + suffix);
    } catch {
      // ignore
    }
  }
});
