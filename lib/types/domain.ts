export type TransferStatus =
  | "proposed"
  | "approved"
  | "rejected"
  | "rejected_constraint";

export interface TransferProposalRow {
  id: string;
  item_id: string;
  brand_name: string;
  salt_composition: string;
  criticality: string;
  from_node: string;
  from_name: string;
  from_area: string;
  from_lat: number;
  from_lng: number;
  to_node: string;
  to_name: string;
  to_area: string;
  to_lat: number;
  to_lng: number;
  batch_id: string;
  batch_no: string;
  expiry_date: string;
  units: number;
  distance_km: number;
  eta_min: number;
  shelf_life_on_arrival_days: number;
  risk_before: number;
  risk_after: number;
  benefit_score: number;
  cost_score: number;
  donor_stock_now: number;
  donor_rop: number;
  status: TransferStatus;
  reject_reason: string | null;
}

export interface ExpiryBatchRow {
  batch_id: string;
  node_id: string;
  node_name: string;
  area: string;
  item_id: string;
  brand_name: string;
  salt_composition: string;
  criticality: string;
  batch_no: string;
  expiry_date: string;
  days_to_expiry: number;
  available_units: number;
  on_hand: number;
  held: number;
  sell_through_prob: number;
  at_risk_units: number;
  recommended_action: string;
}

export interface ProcurementPlanRow {
  node_id: string;
  node_name: string;
  area: string;
  item_id: string;
  brand_name: string;
  salt_composition: string;
  criticality: string;
  rop: number;
  order_up_to: number;
  suggested_qty: number;
  order_by_date: string;
  service_level: number;
  on_hand: number;
  lead_days: number;
  days_of_cover: number;
  cause_code: string;
  covered_by_transfer: number;
}

export interface StockoutDetail {
  risk: {
    node_id: string;
    node_name: string;
    item_id: string;
    brand_name: string;
    days_of_cover: number;
    p_stockout: number;
    expected_shortfall_units: number;
    cause_code: string;
  };
  profile: {
    adi: number;
    cv2: number;
    class: string;
    chosen_method: string;
  } | null;
  weekly: { week_start: string; units: number; censored: number }[];
  forecast: {
    horizon_week: number;
    point: number;
    lo: number;
    hi: number;
    method: string;
    backtest_mape: number;
  }[];
}
