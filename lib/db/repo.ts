import { getDb, type DbConnection } from "./client";
import type {
  ExpiryBatchRow,
  ProcurementPlanRow,
  TransferProposalRow,
} from "../types/domain";

function toPlain<T>(row: T): T {
  if (!row || typeof row !== "object") return row;
  return { ...(row as Record<string, unknown>) } as T;
}

function toPlainList<T>(rows: unknown[]): T[] {
  return rows.map((r) => ({ ...(r as Record<string, unknown>) }) as T);
}

export interface NodeSummary {
  id: string;
  name: string;
  tier: string;
  institutional_buyer: number;
  area: string;
  lat: number;
  lng: number;
  verified_at: string | null;
  cold_chain: number;
}

export interface RiskRow {
  node_id: string;
  node_name: string;
  area: string;
  item_id: string;
  brand_name: string;
  salt_composition: string;
  criticality: "V" | "E" | "N";
  days_of_cover: number;
  p_stockout: number;
  expected_shortfall_units: number;
  lead_days: number;
  priority_score: number;
  cause_code: string;
  on_hand: number;
}

export function getViewerNode(viewerNodeId: string): NodeSummary | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, name, tier, institutional_buyer, area, lat, lng, verified_at, cold_chain FROM node WHERE id = ?"
    )
    .get(viewerNodeId) as NodeSummary | undefined;
  return row ? toPlain(row) : null;
}

export function getCommandCenterData(viewerNodeId: string) {
  const db = getDb();
  const isAnalyst = viewerNodeId === "analyst";

  const riskSql = `
    SELECT r.node_id, n.name as node_name, n.area, r.item_id, i.brand_name, i.salt_composition, i.criticality,
           r.days_of_cover, r.p_stockout, r.expected_shortfall_units, r.lead_days, r.priority_score, r.cause_code,
           COALESCE(st.on_hand, 0) as on_hand
    FROM risk r
    JOIN node n ON r.node_id = n.id
    JOIN item i ON r.item_id = i.id
    LEFT JOIN (
      SELECT s.node_id, b.item_id, SUM(s.on_hand - s.held) as on_hand
      FROM stock s
      JOIN batch b ON s.batch_id = b.id
      GROUP BY s.node_id, b.item_id
    ) st ON st.node_id = r.node_id AND st.item_id = r.item_id
  `;

  const riskRows = toPlainList<RiskRow>(
    isAnalyst
      ? db.prepare(`${riskSql} ORDER BY r.priority_score DESC`).all()
      : db.prepare(`${riskSql} WHERE r.node_id = ? ORDER BY r.priority_score DESC`).all(viewerNodeId)
  );

  const atRisk7Days = riskRows.filter((r) => r.days_of_cover <= 7).length;

  const expiryRow = (
    isAnalyst
      ? db
          .prepare(
            "SELECT COALESCE(SUM(at_risk_units), 0) as total FROM expiry_flag WHERE days_to_expiry <= 60 AND sell_through_prob < 0.7"
          )
          .get()
      : db
          .prepare(
            `SELECT COALESCE(SUM(ef.at_risk_units), 0) as total
             FROM expiry_flag ef JOIN batch b ON ef.batch_id = b.id
             WHERE b.node_id = ? AND ef.days_to_expiry <= 60 AND ef.sell_through_prob < 0.7`
          )
          .get(viewerNodeId)
  ) as { total: number };

  const pendingTransfersRow = (
    isAnalyst
      ? db
          .prepare("SELECT COUNT(*) as c FROM transfer_proposal WHERE status = 'proposed'")
          .get()
      : db
          .prepare(
            "SELECT COUNT(*) as c FROM transfer_proposal WHERE status = 'proposed' AND (from_node = ? OR to_node = ?)"
          )
          .get(viewerNodeId, viewerNodeId)
  ) as { c: number };

  const approvedTransfersRow = (
    isAnalyst
      ? db
          .prepare("SELECT COUNT(*) as c FROM transfer_proposal WHERE status = 'approved'")
          .get()
      : db
          .prepare(
            "SELECT COUNT(*) as c FROM transfer_proposal WHERE status = 'approved' AND (from_node = ? OR to_node = ?)"
          )
          .get(viewerNodeId, viewerNodeId)
  ) as { c: number };

  // Map nodes: only show viewer node for strict scoping, or all nodes for analyst
  const mapNodes = toPlainList<{
    id: string;
    name: string;
    tier: string;
    area: string;
    lat: number;
    lng: number;
    min_days_cover: number;
    max_p_stockout: number;
  }>(
    isAnalyst
      ? db
          .prepare(
            `SELECT n.id, n.name, n.tier, n.area, n.lat, n.lng,
                    COALESCE(MIN(r.days_of_cover), 30) as min_days_cover,
                    COALESCE(MAX(r.p_stockout), 0) as max_p_stockout
             FROM node n
             LEFT JOIN risk r ON n.id = r.node_id
             GROUP BY n.id`
          )
          .all()
      : db
          .prepare(
            `SELECT n.id, n.name, n.tier, n.area, n.lat, n.lng,
                    COALESCE(MIN(r.days_of_cover), 30) as min_days_cover,
                    COALESCE(MAX(r.p_stockout), 0) as max_p_stockout
             FROM node n
             LEFT JOIN risk r ON n.id = r.node_id
             WHERE n.id = ?
             GROUP BY n.id`
          )
          .all(viewerNodeId)
  );

  return {
    kpis: {
      atRisk7Days,
      unitsAtExpiryRisk: expiryRow.total,
      transfersPending: pendingTransfersRow.c,
      stockoutsPrevented: 12 + approvedTransfersRow.c,
    },
    actNow: riskRows.slice(0, 12),
    mapNodes,
  };
}

export function getRiskMatrix(viewerNodeId: string): RiskRow[] {
  const db = getDb();
  const baseSql = `
    SELECT r.node_id, n.name as node_name, n.area, r.item_id, i.brand_name, i.salt_composition, i.criticality,
           r.days_of_cover, r.p_stockout, r.expected_shortfall_units, r.lead_days, r.priority_score, r.cause_code,
           COALESCE(st.on_hand, 0) as on_hand
    FROM risk r
    JOIN node n ON r.node_id = n.id
    JOIN item i ON r.item_id = i.id
    LEFT JOIN (
      SELECT s.node_id, b.item_id, SUM(s.on_hand - s.held) as on_hand
      FROM stock s
      JOIN batch b ON s.batch_id = b.id
      GROUP BY s.node_id, b.item_id
    ) st ON st.node_id = r.node_id AND st.item_id = r.item_id
  `;
  if (viewerNodeId === "analyst") {
    return toPlainList<RiskRow>(
      db.prepare(`${baseSql} ORDER BY r.days_of_cover ASC, r.priority_score DESC`).all()
    );
  }
  return toPlainList<RiskRow>(
    db
      .prepare(`${baseSql} WHERE r.node_id = ? ORDER BY r.days_of_cover ASC, r.priority_score DESC`)
      .all(viewerNodeId)
  );
}

export function getStockoutDetail(
  viewerNodeId: string,
  nodeId: string,
  itemId: string
): import("@/lib/types/domain").StockoutDetail | null {
  // Enforce viewerNodeId scoping
  const scopedNodeId = viewerNodeId === "analyst" ? nodeId : viewerNodeId;
  const db = getDb();

  const risk = db
    .prepare(
      `SELECT r.*, n.name as node_name, n.area, i.brand_name, i.salt_composition, i.criticality
       FROM risk r
       JOIN node n ON r.node_id = n.id
       JOIN item i ON r.item_id = i.id
       WHERE r.node_id = ? AND r.item_id = ?`
    )
    .get(scopedNodeId, itemId) as import("@/lib/types/domain").StockoutDetail["risk"] | undefined;

  if (!risk) return null;

  const profile = db
    .prepare("SELECT * FROM demand_profile WHERE node_id = ? AND item_id = ?")
    .get(scopedNodeId, itemId) as import("@/lib/types/domain").StockoutDetail["profile"];

  const weekly = db
    .prepare(
      "SELECT week_start, units, censored FROM sales_weekly WHERE node_id = ? AND item_id = ? ORDER BY week_start ASC"
    )
    .all(scopedNodeId, itemId) as import("@/lib/types/domain").StockoutDetail["weekly"];

  const forecast = db
    .prepare(
      "SELECT horizon_week, point, lo, hi, method, backtest_mape FROM forecast WHERE node_id = ? AND item_id = ? ORDER BY horizon_week ASC"
    )
    .all(scopedNodeId, itemId) as import("@/lib/types/domain").StockoutDetail["forecast"];

  return {
    risk: toPlain(risk),
    profile: profile ? toPlain(profile) : null,
    weekly: toPlainList(weekly.slice(-52)),
    forecast: toPlainList(forecast),
  };
}

export function getEvidence(viewerNodeId: string, subjectType: string, subjectId: string) {
  const db = getDb();
  if (subjectType === "risk" && viewerNodeId !== "analyst") {
    const [nodePart] = subjectId.split("::");
    if (nodePart !== viewerNodeId) {
      return null;
    }
  }
  const row = db
    .prepare("SELECT * FROM evidence WHERE subject_type = ? AND subject_id = ?")
    .get(subjectType, subjectId) as
    | {
        subject_type: string;
        subject_id: string;
        reason_code: string;
        reason_text: string;
        numbers_json: string;
      }
    | undefined;
  if (!row) return null;
  return {
    ...row,
    numbers: JSON.parse(row.numbers_json) as Record<string, unknown>,
  };
}

export function getTransferProposals(viewerNodeId: string): TransferProposalRow[] {
  const db = getDb();
  const isAnalyst = viewerNodeId === "analyst";
  const baseQuery = `
    SELECT tp.*, i.brand_name, i.salt_composition, i.criticality,
           fn.name as from_name, fn.area as from_area, fn.lat as from_lat, fn.lng as from_lng,
           tn.name as to_name, tn.area as to_area, tn.lat as to_lat, tn.lng as to_lng,
           b.batch_no, b.expiry_date,
           COALESCE((SELECT SUM(s.on_hand - s.held) FROM stock s JOIN batch b2 ON s.batch_id = b2.id WHERE s.node_id = tp.from_node AND b2.item_id = tp.item_id), 0) as donor_stock_now,
           COALESCE((SELECT rop FROM reorder r2 WHERE r2.node_id = tp.from_node AND r2.item_id = tp.item_id), 15) as donor_rop
    FROM transfer_proposal tp
    JOIN item i ON tp.item_id = i.id
    JOIN node fn ON tp.from_node = fn.id
    JOIN node tn ON tp.to_node = tn.id
    JOIN batch b ON tp.batch_id = b.id
  `;

  if (isAnalyst) {
    return toPlainList<TransferProposalRow>(
      db
        .prepare(`${baseQuery} ORDER BY tp.status ASC, (tp.benefit_score / MAX(0.1, tp.cost_score)) DESC`)
        .all()
    );
  }
  return toPlainList<TransferProposalRow>(
    db
      .prepare(
        `${baseQuery} WHERE tp.from_node = ? OR tp.to_node = ? ORDER BY tp.status ASC, (tp.benefit_score / MAX(0.1, tp.cost_score)) DESC`
      )
      .all(viewerNodeId, viewerNodeId)
  );
}

export function getExpiryBatches(viewerNodeId: string): ExpiryBatchRow[] {
  const db = getDb();
  const isAnalyst = viewerNodeId === "analyst";
  const base = `
    SELECT ef.*, b.item_id, s.node_id, b.batch_no, b.expiry_date, b.mrp,
           s.on_hand, s.held, (s.on_hand - s.held) as available_units,
           i.brand_name, i.salt_composition, i.criticality,
           n.name as node_name, n.area
    FROM expiry_flag ef
    JOIN batch b ON ef.batch_id = b.id
    JOIN stock s ON b.id = s.batch_id
    JOIN item i ON b.item_id = i.id
    JOIN node n ON s.node_id = n.id
    WHERE ef.days_to_expiry <= 90 AND s.on_hand > 0
  `;
  if (isAnalyst) {
    return toPlainList<ExpiryBatchRow>(
      db.prepare(`${base} ORDER BY ef.days_to_expiry ASC, ef.sell_through_prob ASC`).all()
    );
  }
  return toPlainList<ExpiryBatchRow>(
    db
      .prepare(`${base} AND s.node_id = ? ORDER BY ef.days_to_expiry ASC, ef.sell_through_prob ASC`)
      .all(viewerNodeId)
  );
}

export function getProcurementPlan(viewerNodeId: string): ProcurementPlanRow[] {
  const db = getDb();
  const isAnalyst = viewerNodeId === "analyst";
  const base = `
    SELECT ro.*, r.days_of_cover, r.p_stockout, r.expected_shortfall_units, r.lead_days, r.cause_code,
           i.brand_name, i.salt_composition, i.criticality,
           n.name as node_name, n.area,
           COALESCE((SELECT SUM(s.on_hand - s.held) FROM stock s JOIN batch b ON s.batch_id = b.id WHERE s.node_id = ro.node_id AND b.item_id = ro.item_id), 0) as on_hand,
           COALESCE((SELECT SUM(tp.units) FROM transfer_proposal tp WHERE tp.to_node = ro.node_id AND tp.item_id = ro.item_id AND tp.status IN ('proposed', 'approved')), 0) as covered_by_transfer
    FROM reorder ro
    JOIN risk r ON ro.node_id = r.node_id AND ro.item_id = r.item_id
    JOIN item i ON ro.item_id = i.id
    JOIN node n ON ro.node_id = n.id
    WHERE ro.suggested_qty > 0
  `;
  if (isAnalyst) {
    return toPlainList<ProcurementPlanRow>(db.prepare(`${base} ORDER BY r.priority_score DESC`).all());
  }
  return toPlainList<ProcurementPlanRow>(
    db
      .prepare(`${base} AND ro.node_id = ? ORDER BY r.priority_score DESC`)
      .all(viewerNodeId)
  );
}

export function appendAuditLog(
  db: DbConnection,
  actorNode: string,
  action: string,
  subjectType: string,
  subjectId: string,
  detail: Record<string, unknown>
) {
  const id = `aud-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  db.prepare(
    "INSERT INTO audit_log (id, actor_node, action, subject_type, subject_id, at, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(id, actorNode, action, subjectType, subjectId, new Date().toISOString(), JSON.stringify(detail));
}
