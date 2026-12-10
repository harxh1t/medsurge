-- MedSurge SQLite Schema (MARG-inspired, privacy-preserving)
-- Note: Zero cost, margin, revenue, or sales-value columns exist anywhere in this schema.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS node (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('factory', 'cnf', 'stockist', 'wholesaler', 'retailer')),
  institutional_buyer INTEGER NOT NULL DEFAULT 0,
  area TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  licence_no TEXT NOT NULL,
  gstin TEXT NOT NULL,
  association_id TEXT NOT NULL,
  verified_at TEXT,
  cold_chain INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS salt_group (
  salt_group_key TEXT PRIMARY KEY,
  salt_composition TEXT NOT NULL,
  strength TEXT NOT NULL,
  dosage_form TEXT NOT NULL,
  release_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS item (
  id TEXT PRIMARY KEY,
  brand_name TEXT NOT NULL,
  company TEXT NOT NULL,
  salt_composition TEXT NOT NULL,
  strength TEXT NOT NULL,
  dosage_form TEXT NOT NULL,
  release_type TEXT NOT NULL,
  schedule TEXT NOT NULL CHECK (schedule IN ('H', 'H1', 'OTC')),
  pack_size INTEGER NOT NULL,
  criticality TEXT NOT NULL CHECK (criticality IN ('V', 'E', 'N')),
  cold_chain INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS batch (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES item(id),
  node_id TEXT NOT NULL REFERENCES node(id),
  batch_no TEXT NOT NULL,
  mfg_date TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  mrp REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS stock (
  node_id TEXT NOT NULL REFERENCES node(id),
  batch_id TEXT NOT NULL REFERENCES batch(id),
  on_hand INTEGER NOT NULL CHECK (on_hand >= 0),
  held INTEGER NOT NULL DEFAULT 0 CHECK (held >= 0 AND held <= on_hand),
  last_synced_at TEXT NOT NULL,
  PRIMARY KEY (node_id, batch_id)
);

CREATE TABLE IF NOT EXISTS sales_weekly (
  node_id TEXT NOT NULL REFERENCES node(id),
  item_id TEXT NOT NULL REFERENCES item(id),
  week_start TEXT NOT NULL,
  units INTEGER NOT NULL,
  censored INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (node_id, item_id, week_start)
);

CREATE TABLE IF NOT EXISTS sales_daily (
  node_id TEXT NOT NULL REFERENCES node(id),
  item_id TEXT NOT NULL REFERENCES item(id),
  date TEXT NOT NULL,
  units INTEGER NOT NULL,
  PRIMARY KEY (node_id, item_id, date)
);

CREATE TABLE IF NOT EXISTS order_line (
  id TEXT PRIMARY KEY,
  from_node TEXT NOT NULL REFERENCES node(id),
  to_node TEXT NOT NULL REFERENCES node(id),
  item_id TEXT NOT NULL REFERENCES item(id),
  units INTEGER NOT NULL,
  placed_at TEXT NOT NULL,
  promised_at TEXT NOT NULL,
  delivered_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('placed', 'in_transit', 'delivered', 'delayed'))
);

CREATE TABLE IF NOT EXISTS relationship (
  buyer_node TEXT NOT NULL REFERENCES node(id),
  seller_node TEXT NOT NULL REFERENCES node(id),
  is_customer_since TEXT,
  credit_days INTEGER NOT NULL,
  discount_pct REAL NOT NULL,
  fill_rate_band TEXT NOT NULL,
  avg_lead_days REAL NOT NULL,
  PRIMARY KEY (buyer_node, seller_node)
);

CREATE TABLE IF NOT EXISTS doctor_pref (
  area TEXT NOT NULL,
  salt_group_key TEXT NOT NULL REFERENCES salt_group(salt_group_key),
  brand_item_id TEXT NOT NULL REFERENCES item(id),
  share REAL NOT NULL,
  loyalty REAL NOT NULL,
  PRIMARY KEY (area, salt_group_key, brand_item_id)
);

CREATE TABLE IF NOT EXISTS mr_territory (
  mr_id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  pincode TEXT NOT NULL,
  visit_freq INTEGER NOT NULL,
  scheme_label TEXT NOT NULL,
  scheme_start TEXT NOT NULL,
  scheme_end TEXT NOT NULL
);

-- Result tables written by the seed pipeline
CREATE TABLE IF NOT EXISTS demand_profile (
  node_id TEXT NOT NULL REFERENCES node(id),
  item_id TEXT NOT NULL REFERENCES item(id),
  adi REAL NOT NULL,
  cv2 REAL NOT NULL,
  class TEXT NOT NULL CHECK (class IN ('smooth', 'erratic', 'intermittent', 'lumpy')),
  chosen_method TEXT NOT NULL,
  PRIMARY KEY (node_id, item_id)
);

CREATE TABLE IF NOT EXISTS forecast (
  node_id TEXT NOT NULL REFERENCES node(id),
  item_id TEXT NOT NULL REFERENCES item(id),
  horizon_week INTEGER NOT NULL,
  point REAL NOT NULL,
  lo REAL NOT NULL,
  hi REAL NOT NULL,
  method TEXT NOT NULL,
  backtest_mape REAL NOT NULL,
  PRIMARY KEY (node_id, item_id, horizon_week)
);

CREATE TABLE IF NOT EXISTS risk (
  node_id TEXT NOT NULL REFERENCES node(id),
  item_id TEXT NOT NULL REFERENCES item(id),
  days_of_cover REAL NOT NULL,
  p_stockout REAL NOT NULL,
  expected_shortfall_units REAL NOT NULL,
  lead_days REAL NOT NULL,
  priority_score REAL NOT NULL,
  cause_code TEXT NOT NULL,
  PRIMARY KEY (node_id, item_id)
);

CREATE TABLE IF NOT EXISTS reorder (
  node_id TEXT NOT NULL REFERENCES node(id),
  item_id TEXT NOT NULL REFERENCES item(id),
  rop REAL NOT NULL,
  order_up_to REAL NOT NULL,
  suggested_qty INTEGER NOT NULL,
  order_by_date TEXT NOT NULL,
  service_level REAL NOT NULL,
  PRIMARY KEY (node_id, item_id)
);

CREATE TABLE IF NOT EXISTS expiry_flag (
  batch_id TEXT PRIMARY KEY REFERENCES batch(id),
  days_to_expiry INTEGER NOT NULL,
  sell_through_prob REAL NOT NULL,
  at_risk_units INTEGER NOT NULL,
  recommended_action TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transfer_proposal (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES item(id),
  from_node TEXT NOT NULL REFERENCES node(id),
  to_node TEXT NOT NULL REFERENCES node(id),
  batch_id TEXT NOT NULL REFERENCES batch(id),
  units INTEGER NOT NULL CHECK ((status IN ('proposed', 'approved') AND units > 0) OR (status IN ('rejected', 'rejected_constraint') AND units >= 0)),
  distance_km REAL NOT NULL,
  eta_min INTEGER NOT NULL,
  shelf_life_on_arrival_days INTEGER NOT NULL,
  risk_before REAL NOT NULL,
  risk_after REAL NOT NULL,
  benefit_score REAL NOT NULL,
  cost_score REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('proposed', 'approved', 'rejected', 'rejected_constraint')),
  reject_reason TEXT
);

CREATE TABLE IF NOT EXISTS evidence (
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  reason_text TEXT NOT NULL,
  numbers_json TEXT NOT NULL,
  PRIMARY KEY (subject_type, subject_id)
);

-- Operational tables
CREATE TABLE IF NOT EXISTS hold (
  id TEXT PRIMARY KEY,
  buyer_node TEXT NOT NULL REFERENCES node(id),
  vendor_node TEXT NOT NULL REFERENCES node(id),
  batch_id TEXT NOT NULL REFERENCES batch(id),
  units INTEGER NOT NULL CHECK (units > 0),
  state TEXT NOT NULL CHECK (state IN ('requested', 'held', 'confirmed', 'released', 'expired')),
  reason_ref TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_node TEXT NOT NULL,
  action TEXT NOT NULL,
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  at TEXT NOT NULL,
  detail_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS query_budget (
  node_id TEXT NOT NULL REFERENCES node(id),
  window_start TEXT NOT NULL,
  search_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (node_id, window_start)
);

-- Required indexes
CREATE INDEX IF NOT EXISTS idx_sales_weekly_node_item ON sales_weekly(node_id, item_id);
CREATE INDEX IF NOT EXISTS idx_sales_weekly_node_item_week ON sales_weekly(node_id, item_id, week_start);
CREATE INDEX IF NOT EXISTS idx_batch_node_item ON batch(node_id, item_id);
CREATE INDEX IF NOT EXISTS idx_order_line_to_item ON order_line(to_node, item_id);
CREATE INDEX IF NOT EXISTS idx_hold_batch_state ON hold(batch_id, state);
CREATE INDEX IF NOT EXISTS idx_risk_node ON risk(node_id);
CREATE INDEX IF NOT EXISTS idx_risk_node_item ON risk(node_id, item_id);
CREATE INDEX IF NOT EXISTS idx_forecast_node_item ON forecast(node_id, item_id);
CREATE INDEX IF NOT EXISTS idx_reorder_node_item ON reorder(node_id, item_id);
CREATE INDEX IF NOT EXISTS idx_demand_profile_node_item ON demand_profile(node_id, item_id);
CREATE INDEX IF NOT EXISTS idx_expiry_flag_batch ON expiry_flag(batch_id);
CREATE INDEX IF NOT EXISTS idx_transfer_to ON transfer_proposal(to_node);
CREATE INDEX IF NOT EXISTS idx_transfer_from ON transfer_proposal(from_node);
CREATE INDEX IF NOT EXISTS idx_evidence_subject ON evidence(subject_type, subject_id);
CREATE INDEX IF NOT EXISTS idx_stock_batch ON stock(batch_id);
