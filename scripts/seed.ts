import fs from "node:fs";
import path from "node:path";
import { getDb, getDbPath, initSchema, runInTransaction, closeDb } from "../lib/db/client";
import { SEED_NODES, SEED_ITEMS, type SeedItem } from "../lib/db/seed-data";
import { createRng, poissonDraw, haversineKm } from "../lib/algo/prng";
import { runPrecomputePipeline } from "../lib/algo/pipeline";

const REF_DATE = "2026-12-09";
const START_DATE = "2023-12-11"; // 156 weeks ending 2026-12-07

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getWeekOfYear(isoDate: string): number {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const diff = Math.floor((d.getTime() - start.getTime()) / 86400000);
  return Math.min(52, Math.floor(diff / 7) + 1);
}

function seasonalMultiplier(pattern: string, weekOfYear: number): number {
  if (pattern === "monsoon") {
    // June to September: weeks 22..39
    return weekOfYear >= 22 && weekOfYear <= 39 ? 1.65 : 0.85;
  }
  if (pattern === "winter") {
    // Dec to Feb: weeks 48..52 or 1..8
    return weekOfYear >= 48 || weekOfYear <= 8 ? 1.55 : 0.88;
  }
  if (pattern === "summer") {
    // March to May: weeks 9..21
    return weekOfYear >= 9 && weekOfYear <= 21 ? 1.7 : 0.82;
  }
  if (pattern === "chronic") {
    return 1.0 + 0.06 * Math.sin((2 * Math.PI * weekOfYear) / 52);
  }
  return 1.0;
}

export function runSeed(reset = false): {
  elapsedMs: number;
  precomputeMs?: number;
  counts: Record<string, number>;
} {
  const t0 = Date.now();
  const dbPath = getDbPath();
  if (reset || fs.existsSync(dbPath)) {
    closeDb();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    if (fs.existsSync(`${dbPath}-wal`)) fs.unlinkSync(`${dbPath}-wal`);
    if (fs.existsSync(`${dbPath}-shm`)) fs.unlinkSync(`${dbPath}-shm`);
  }

  const db = getDb();
  initSchema(db);
  const rng = createRng(20261209);

  const insertNode = db.prepare(`
    INSERT INTO node (id, name, tier, institutional_buyer, area, lat, lng, licence_no, gstin, association_id, verified_at, cold_chain)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSaltGroup = db.prepare(`
    INSERT OR IGNORE INTO salt_group (salt_group_key, salt_composition, strength, dosage_form, release_type)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertItem = db.prepare(`
    INSERT INTO item (id, brand_name, company, salt_composition, strength, dosage_form, release_type, schedule, pack_size, criticality, cold_chain)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertRel = db.prepare(`
    INSERT INTO relationship (buyer_node, seller_node, is_customer_since, credit_days, discount_pct, fill_rate_band, avg_lead_days)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSalesWeekly = db.prepare(`
    INSERT INTO sales_weekly (node_id, item_id, week_start, units, censored)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertSalesDaily = db.prepare(`
    INSERT INTO sales_daily (node_id, item_id, date, units)
    VALUES (?, ?, ?, ?)
  `);

  const insertBatch = db.prepare(`
    INSERT INTO batch (id, item_id, node_id, batch_no, mfg_date, expiry_date, mrp)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertStock = db.prepare(`
    INSERT INTO stock (node_id, batch_id, on_hand, held, last_synced_at)
    VALUES (?, ?, ?, 0, ?)
  `);

  const insertOrderLine = db.prepare(`
    INSERT INTO order_line (id, from_node, to_node, item_id, units, placed_at, promised_at, delivered_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertDoctorPref = db.prepare(`
    INSERT INTO doctor_pref (area, salt_group_key, brand_item_id, share, loyalty)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertMrTerritory = db.prepare(`
    INSERT INTO mr_territory (mr_id, company, pincode, visit_freq, scheme_label, scheme_start, scheme_end)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const retailers = SEED_NODES.filter((n) => n.tier === "retailer");
  const wholesalers = SEED_NODES.filter((n) => n.tier === "wholesaler");
  const stockists = SEED_NODES.filter((n) => n.tier === "stockist");
  const cnfs = SEED_NODES.filter((n) => n.tier === "cnf");
  const factories = SEED_NODES.filter((n) => n.tier === "factory");

  runInTransaction(db, () => {
    for (const n of SEED_NODES) {
      insertNode.run(
        n.id,
        n.name,
        n.tier,
        n.institutional_buyer,
        n.area,
        n.lat,
        n.lng,
        n.licence_no,
        n.gstin,
        n.association_id,
        n.verified_at,
        n.cold_chain
      );
    }

    for (const it of SEED_ITEMS) {
      insertSaltGroup.run(
        it.salt_group_key,
        it.salt_composition,
        it.strength,
        it.dosage_form,
        it.release_type
      );
      insertItem.run(
        it.id,
        it.brand_name,
        it.company,
        it.salt_composition,
        it.strength,
        it.dosage_form,
        it.release_type,
        it.schedule,
        it.pack_size,
        it.criticality,
        it.cold_chain
      );
    }

    // Relationships: retailers <-> wholesalers/stockists, wholesalers <-> stockists, stockists <-> cnfs, cnfs <-> factories
    const sellersForRetail = [...wholesalers, ...stockists];
    for (const r of retailers) {
      for (const s of sellersForRetail) {
        const dist = haversineKm(r.lat, r.lng, s.lat, s.lng);
        const isCust = rng() > 0.35 ? "2023-06-01" : null;
        const credit = isCust ? [15, 30, 45][Math.floor(rng() * 3)] : 0;
        const disc = isCust ? Number((4 + rng() * 10).toFixed(1)) : Number((1 + rng() * 3).toFixed(1));
        const fillBand = rng() > 0.2 ? "90–95%" : "85–90%";
        let avgLead = Number((1.5 + dist / 15 + rng() * 1.2).toFixed(1));
        if (r.id === "ret-hebbal-hosp" && s.id === "stk-north") {
          avgLead = 5.5; // delayed supplier
        }
        insertRel.run(r.id, s.id, isCust, credit, disc, fillBand, avgLead);
      }
    }
    for (const w of wholesalers) {
      for (const s of stockists) {
        insertRel.run(w.id, s.id, "2022-04-01", 30, 12.5, "95–98%", Number((1.8 + rng() * 0.8).toFixed(1)));
      }
    }
    for (const s of stockists) {
      for (const c of cnfs) {
        insertRel.run(s.id, c.id, "2021-01-01", 45, 16.0, "95–99%", Number((2.2 + rng() * 1.0).toFixed(1)));
      }
    }
    for (const c of cnfs) {
      for (const f of factories) {
        insertRel.run(c.id, f.id, "2020-01-01", 60, 20.0, "98–100%", Number((3.0 + rng() * 1.0).toFixed(1)));
      }
    }

    // Generate 156 weeks of sales_weekly for 20 retailers x 30 items = 93,600 rows
    const weekStarts: string[] = [];
    for (let w = 0; w < 156; w++) {
      weekStarts.push(addDays(START_DATE, w * 7));
    }

    const eastAreas = new Set(["Whitefield", "Marathahalli", "KR Puram"]);
    const outbreakItems = new Set(["itm-paracetamol-1", "itm-paracetamol-2", "itm-ors-1", "itm-ors-2"]);

    for (const node of retailers) {
      for (const item of SEED_ITEMS) {
        for (let w = 0; w < 156; w++) {
          const weekStart = weekStarts[w];
          const woy = getWeekOfYear(weekStart);
          const annualTrend = 1 + (w / 156) * 0.08;
          const season = seasonalMultiplier(item.seasonalPattern, woy);
          let mean =
            item.baseWeeklyRate *
            node.sizeFactor *
            node.areaFactor *
            season *
            annualTrend;

          // Worked example fixed consumption rates for Medicine X at Facility A, B, C
          if (item.id === "med-x" && node.id === "fac-a") {
            mean = 8.75; // 1.25 units/day -> 5 units = exactly 4.0 days of cover
          } else if (item.id === "med-x" && node.id === "fac-b") {
            mean = 5.6; // 0.8 units/day -> 100 units, 60 expiring in 45 days cannot be consumed in time
          } else if (item.id === "med-x" && node.id === "fac-c") {
            mean = 7.0;
          } else if (item.id === "itm-insulin-1" && node.id === "ret-hebbal-hosp") {
            mean = 12.25; // 1.75 units/day -> 7 units = 4.0 days of cover
          }

          // Planted Dengue-style outbreak: Sept 2025 (weeks 90..94) in East Bangalore
          if (
            w >= 90 &&
            w <= 94 &&
            eastAreas.has(node.area) &&
            outbreakItems.has(item.id)
          ) {
            mean *= 2.85;
          }

          // Planted MR scheme uplift: early 2026 (weeks 108..116) on itm-amoxclav-1
          if (w >= 108 && w <= 116 && item.id === "itm-amoxclav-1") {
            mean *= 1.22;
          }

          let units = 0;
          let censored = 0;

          // Worked example stability
          if (item.id === "med-x" && (node.id === "fac-a" || node.id === "fac-b" || node.id === "fac-c")) {
            units = Math.max(1, Math.round(mean + (rng() - 0.5) * 1.2));
          } else if (item.intermittentProb < 1.0) {
            // Intermittent items use Bernoulli gate
            if (rng() < item.intermittentProb) {
              units = poissonDraw(mean / item.intermittentProb, rng);
            }
          } else {
            units = poissonDraw(mean, rng);
          }

          // Planted stockout-censored weeks on amoxclav-1 and insulin-1
          if (
            (item.id === "itm-amoxclav-1" || item.id === "itm-insulin-1") &&
            w > 20 &&
            w < 150 &&
            rng() < 0.045
          ) {
            units = 0;
            censored = 1;
          }

          insertSalesWeekly.run(node.id, item.id, weekStart, units, censored);
        }
      }
    }

    // sales_daily: 3 demo medicines (itm-insulin-1, itm-paracetamol-1, med-x) for 1095 days on 1 retailer each (~3,285 rows)
    const dailyPairs = [
      { nodeId: "ret-hebbal-hosp", itemId: "itm-insulin-1", mean: 1.75 },
      { nodeId: "ret-whitefield-hosp", itemId: "itm-paracetamol-1", mean: 7.5 },
      { nodeId: "fac-a", itemId: "med-x", mean: 1.25 },
    ];
    for (const pair of dailyPairs) {
      for (let d = 0; d < 1095; d++) {
        const dt = addDays(START_DATE, d);
        const u = pair.itemId === "med-x" ? (d % 4 === 0 ? 2 : 1) : poissonDraw(pair.mean, rng);
        insertSalesDaily.run(pair.nodeId, pair.itemId, dt, u);
      }
    }

    // Batches & Stock (~1,500 batches, ~1,500+ stock rows)
    let batchCounter = 1;
    const addBatchAndStock = (
      nodeId: string,
      itemId: string,
      onHand: number,
      daysToExpiry: number,
      mrp: number
    ) => {
      const id = `bat-${String(batchCounter++).padStart(5, "0")}`;
      const batchNo = `B${2400 + batchCounter}`;
      const mfgDate = addDays(REF_DATE, -(365 - Math.min(300, daysToExpiry)));
      const expDate = addDays(REF_DATE, daysToExpiry);
      insertBatch.run(id, itemId, nodeId, batchNo, mfgDate, expDate, mrp);
      insertStock.run(nodeId, id, onHand, `${REF_DATE}T08:00:00Z`);
    };

    const nonFactoryNodes = [...retailers, ...wholesalers, ...stockists];
    for (const node of nonFactoryNodes) {
      for (const item of SEED_ITEMS) {
        // Explicit planted & worked-example stocks
        if (node.id === "fac-a" && item.id === "med-x") {
          addBatchAndStock(node.id, item.id, 5, 180, item.mrp);
          continue;
        }
        if (node.id === "fac-b" && item.id === "med-x") {
          // 100 units total: 60 expiring in 45 days (cannot be consumed by B at 0.8/day), 40 in 180 days
          addBatchAndStock(node.id, item.id, 60, 45, item.mrp);
          addBatchAndStock(node.id, item.id, 40, 180, item.mrp);
          continue;
        }
        if (node.id === "fac-c" && item.id === "med-x") {
          addBatchAndStock(node.id, item.id, 20, 160, item.mrp);
          continue;
        }
        if (node.id === "fac-a" && item.id === "med-y") {
          addBatchAndStock(node.id, item.id, 80, 190, item.mrp);
          continue;
        }
        if (node.id === "fac-b" && item.id === "med-y") {
          addBatchAndStock(node.id, item.id, 10, 140, item.mrp);
          continue;
        }
        if (node.id === "fac-c" && item.id === "med-y") {
          addBatchAndStock(node.id, item.id, 15, 150, item.mrp);
          continue;
        }
        if (node.id === "fac-a" && item.id === "med-z") {
          addBatchAndStock(node.id, item.id, 20, 170, item.mrp);
          continue;
        }
        if (node.id === "fac-b" && item.id === "med-z") {
          addBatchAndStock(node.id, item.id, 15, 175, item.mrp);
          continue;
        }
        if (node.id === "fac-c" && item.id === "med-z") {
          addBatchAndStock(node.id, item.id, 120, 120, item.mrp);
          continue;
        }

        // Planted Hebbal Insulin live shortage (4 days of cover)
        if (node.id === "ret-hebbal-hosp" && item.id === "itm-insulin-1") {
          addBatchAndStock(node.id, item.id, 7, 150, item.mrp);
          continue;
        }
        // Central Wholesaler 1 surplus Insulin (donor with 70 days shelf life)
        if (node.id === "whs-central-1" && item.id === "itm-insulin-1") {
          addBatchAndStock(node.id, item.id, 100, 70, item.mrp);
          continue;
        }
        // Central Wholesaler 1 overstock & expiry pile-up on Azithromycin
        if (node.id === "whs-central-1" && item.id === "itm-azithro-1") {
          addBatchAndStock(node.id, item.id, 160, 42, item.mrp);
          continue;
        }
        // Yelahanka chemist has 0 of Equirab 300IU (Emergency demo)
        if (node.id === "ret-yelahanka" && item.id === "itm-rabies-1") {
          addBatchAndStock(node.id, item.id, 0, 120, item.mrp);
          continue;
        }
        // Ensure wholesalers/stockists have Rabies IG equivalents & decoys for Emergency Search
        if (
          (node.tier === "wholesaler" || node.tier === "stockist") &&
          item.salt_group_key === "rabiesig|300iu|vial|IR"
        ) {
          const qty = item.id === "itm-rabies-1" ? 0 : 8 + Math.floor(rng() * 18);
          addBatchAndStock(node.id, item.id, qty, 140 + Math.floor(rng() * 180), item.mrp);
          continue;
        }

        // Skip cold-chain items on non-cold-chain nodes
        if (item.cold_chain === 1 && node.cold_chain === 0) {
          continue;
        }

        const tierScale =
          node.tier === "stockist" ? 6.5 : node.tier === "wholesaler" ? 4.0 : 1.0;
        const baseQty = Math.max(
          2,
          Math.round(item.baseWeeklyRate * 2.2 * tierScale * (0.4 + rng() * 1.4))
        );
        const daysExp =
          rng() < 0.08
            ? 25 + Math.floor(rng() * 35) // some near-expiry batches
            : 110 + Math.floor(rng() * 320);

        addBatchAndStock(node.id, item.id, baseQty, daysExp, item.mrp);
        if (rng() < 0.75) {
          addBatchAndStock(
            node.id,
            item.id,
            Math.max(1, Math.round(baseQty * 0.6)),
            200 + Math.floor(rng() * 250),
            item.mrp
          );
        }
      }
    }

    // Generate ~15,000 order_line rows across tiers (weekly)
    let orderCounter = 1;
    const orderItems = SEED_ITEMS.slice(0, 16);
    for (let w = 0; w < 156; w++) {
      const placedAt = addDays(START_DATE, w * 7);
      const isMonthEnd = w % 4 === 3;
      const isApril2026Delay = placedAt >= "2026-04-01" && placedAt <= "2026-04-28";

      // Retailers ordering from wholesalers
      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const buyer = retailers[(w + rIdx * 5) % retailers.length];
        const seller = wholesalers[(w + rIdx) % wholesalers.length];
        for (const it of orderItems) {
          const promisedDays = 3;
          let actualDays = 2 + Math.floor(rng() * 3);
          let status: "delivered" | "delayed" = "delivered";
          if (isApril2026Delay && it.id === "itm-amoxclav-1") {
            actualDays = 17; // 14-day supplier delay
            status = "delayed";
          }
          if (buyer.id === "ret-hebbal-hosp" && it.id === "itm-insulin-1" && w >= 152) {
            actualDays = 12;
            status = "delayed";
          }
          const units = Math.max(2, Math.round(it.baseWeeklyRate * (0.8 + rng() * 0.5)));
          insertOrderLine.run(
            `ord-${String(orderCounter++).padStart(6, "0")}`,
            seller.id,
            buyer.id,
            it.id,
            units,
            placedAt,
            addDays(placedAt, promisedDays),
            addDays(placedAt, actualDays),
            status
          );
        }
      }

      // Stockist tier month-end ordering skew (Bullwhip effect)
      for (const stk of stockists) {
        const cnf = cnfs[0];
        for (let i = 0; i < 6; i++) {
          const it = orderItems[(w + i) % orderItems.length];
          const skew = isMonthEnd ? 2.6 : 0.45;
          const units = Math.max(5, Math.round(it.baseWeeklyRate * 4 * skew * (0.7 + rng() * 0.8)));
          insertOrderLine.run(
            `ord-${String(orderCounter++).padStart(6, "0")}`,
            cnf.id,
            stk.id,
            it.id,
            units,
            placedAt,
            addDays(placedAt, 4),
            addDays(placedAt, 4 + Math.floor(rng() * 2)),
            "delivered"
          );
        }
      }
    }

    // doctor_pref (~400 aggregated rows by area & salt group, zero prescriber identity)
    const uniqueAreas = Array.from(new Set(retailers.map((r) => r.area)));
    const saltGroups = new Map<string, SeedItem[]>();
    for (const it of SEED_ITEMS) {
      if (it.id.includes("decoy")) continue;
      const arr = saltGroups.get(it.salt_group_key) || [];
      arr.push(it);
      saltGroups.set(it.salt_group_key, arr);
    }

    for (const area of uniqueAreas) {
      for (const [sgKey, items] of saltGroups.entries()) {
        let remaining = 1.0;
        items.forEach((it, idx) => {
          let share =
            idx === items.length - 1
              ? Number(remaining.toFixed(2))
              : Number((remaining * (0.45 + rng() * 0.35)).toFixed(2));
          if (area === "Yelahanka" && sgKey === "rabiesig|300iu|vial|IR") {
            share = it.id === "itm-rabies-2" ? 0.58 : it.id === "itm-rabies-1" ? 0.27 : 0.15;
          }
          remaining = Math.max(0, remaining - share);
          insertDoctorPref.run(area, sgKey, it.id, share, Number((0.6 + rng() * 0.35).toFixed(2)));
        });
      }
    }

    // 6 mr_territory rows
    const schemes = [
      ["MR-01", "Apex Pharma", "560024", 4, "Monsoon Antibiotic Drive", "2026-06-01", "2026-09-30"],
      ["MR-02", "Deccan BioLabs", "560066", 3, "East Zone Chronic Loyalty", "2026-01-15", "2026-04-30"],
      ["MR-03", "Apex Pharma", "560034", 5, "Hospital Insulin Access", "2026-10-01", "2026-12-31"],
      ["MR-04", "Deccan BioLabs", "560064", 2, "Yelahanka Critical Care", "2026-11-01", "2026-12-31"],
      ["MR-05", "Apex Pharma", "560001", 6, "Central Wholesale Q4", "2026-10-01", "2026-12-31"],
      ["MR-06", "Deccan BioLabs", "560038", 3, "Indiranagar Respiratory", "2026-11-15", "2027-02-15"],
    ] as const;
    for (const s of schemes) {
      insertMrTerritory.run(...s);
    }
  });

  const pre = runPrecomputePipeline(db);

  // Compact database and truncate WAL
  db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  db.exec("VACUUM;");

  const tables = [
    "node",
    "item",
    "salt_group",
    "batch",
    "stock",
    "sales_weekly",
    "sales_daily",
    "order_line",
    "relationship",
    "doctor_pref",
    "mr_territory",
    "demand_profile",
    "forecast",
    "risk",
    "reorder",
    "expiry_flag",
    "transfer_proposal",
    "evidence",
  ];
  const counts: Record<string, number> = {};
  for (const t of tables) {
    const row = db.prepare(`SELECT COUNT(*) as c FROM ${t}`).get() as { c: number };
    counts[t] = row.c;
  }

  return { elapsedMs: Date.now() - t0, precomputeMs: pre.elapsedMs, counts };
}

if (require.main === module) {
  const isReset = process.argv.includes("--reset") || true;
  const res = runSeed(isReset);
  console.log(`Seeded + precomputed medsurge.db in ${res.elapsedMs}ms (precompute: ${res.precomputeMs}ms):`);
  console.table(res.counts);
  const sizeBytes = fs.statSync(getDbPath()).size;
  console.log(`Database size: ${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`);
  closeDb();
}
