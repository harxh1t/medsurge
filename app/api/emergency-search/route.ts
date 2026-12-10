import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { haversineKm, roadEtaMinutes } from "@/lib/algo/prng";
import { rankTopsis, type TopsisCriterion } from "@/lib/algo/topsis";
import { rankEmergency } from "@/lib/algo/emergency";
import { evaluateSubstitutes, type MedicineSpec } from "@/lib/algo/substitute";
import { resolveViewerSession } from "@/lib/security/session";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { escapeLikePattern } from "@/lib/api/request";
import {
  EMERGENCY_BATCH_SCAN_CAP,
  EMERGENCY_RESULT_CAP,
  REFERENCE_DATE,
  SEARCH_RATE_LIMIT_MAX,
  SEARCH_RATE_LIMIT_WINDOW_MS,
} from "@/lib/config/constants";

function bandAvailability(avail: number): string {
  if (avail >= 25) return "25+ units";
  if (avail >= 10) return "10+ units";
  if (avail >= 5) return "5–9 units";
  if (avail >= 1) return "1–4 units";
  return "0 units";
}

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "emergency-search", session.viewerId),
    SEARCH_RATE_LIMIT_MAX,
    SEARCH_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const viewerId = session.viewerId;
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const modeParam = req.nextUrl.searchParams.get("mode") || "normal";
  if (modeParam !== "normal" && modeParam !== "emergency") {
    return NextResponse.json({ error: "Invalid mode parameter" }, { status: 400 });
  }
  const mode = modeParam;

  // Privacy guardrail: no browsable catalogue — require a specific item or salt search
  if (q.length < 2 || q.length > 100) {
    return NextResponse.json(
      { error: "Specify a medicine brand or salt (2–100 characters). Catalogue browsing is disabled." },
      { status: 400 }
    );
  }

  const db = getDb();
  const viewer = db
    .prepare("SELECT id, name, area, lat, lng FROM node WHERE id = ?")
    .get(viewerId === "analyst" ? "ret-yelahanka" : viewerId) as
    | { id: string; name: string; area: string; lat: number; lng: number }
    | undefined;

  if (!viewer) {
    return NextResponse.json({ error: "Viewer node not found" }, { status: 404 });
  }

  // Anti-scraping query_budget check
  const hourWindow = new Date().toISOString().slice(0, 13);
  const cap = mode === "emergency" ? EMERGENCY_BATCH_SCAN_CAP : EMERGENCY_RESULT_CAP;
  const budget = db
    .prepare("SELECT search_count FROM query_budget WHERE node_id = ? AND window_start = ?")
    .get(viewer.id, hourWindow) as { search_count: number } | undefined;

  if (budget && budget.search_count >= cap) {
    return NextResponse.json({ error: "Hourly search rate limit reached" }, { status: 429 });
  }
  db.prepare(
    `INSERT INTO query_budget (node_id, window_start, search_count) VALUES (?, ?, 1)
     ON CONFLICT(node_id, window_start) DO UPDATE SET search_count = search_count + 1`
  ).run(viewer.id, hourWindow);

  // Find target item (escape LIKE wildcards)
  const escapedQ = `%${escapeLikePattern(q.toLowerCase())}%`;
  const target = db
    .prepare(
      `SELECT * FROM item
       WHERE LOWER(brand_name) LIKE ? ESCAPE '\\' OR LOWER(salt_composition) LIKE ? ESCAPE '\\'
       LIMIT 1`
    )
    .get(escapedQ, escapedQ) as
    | {
        id: string;
        brand_name: string;
        salt_composition: string;
        strength: string;
        dosage_form: string;
        release_type: string;
      }
    | undefined;

  if (!target) {
    return NextResponse.json({ mode, viewer, target: null, results: [], substitutes: null });
  }

  // Find candidate items in same salt/related family for substitute evaluation
  const firstWord = escapeLikePattern(target.salt_composition.split(" ")[0].toLowerCase());
  const familyItems = db
    .prepare("SELECT * FROM item WHERE LOWER(salt_composition) LIKE ? ESCAPE '\\'")
    .all(`%${firstWord}%`) as {
    id: string;
    brand_name: string;
    salt_composition: string;
    strength: string;
    dosage_form: string;
    release_type: string;
  }[];

  const prefs = db
    .prepare("SELECT brand_item_id, share FROM doctor_pref WHERE area = ?")
    .all(viewer.area) as { brand_item_id: string; share: number }[];
  const prefMap = new Map(prefs.map((p) => [p.brand_item_id, p.share]));

  const targetSpec: MedicineSpec = {
    id: target.id,
    brandName: target.brand_name,
    saltComposition: target.salt_composition,
    strength: target.strength,
    dosageForm: target.dosage_form,
    releaseType: target.release_type,
  };

  const candSpecs: MedicineSpec[] = familyItems.map((f) => ({
    id: f.id,
    brandName: f.brand_name,
    saltComposition: f.salt_composition,
    strength: f.strength,
    dosageForm: f.dosage_form,
    releaseType: f.release_type,
    doctorPreferredShare: prefMap.get(f.id) ?? 0,
  }));

  const subEval = evaluateSubstitutes(targetSpec, candSpecs);
  const allowedItemIds = new Set([target.id, ...subEval.survivors.map((s) => s.candidate.id)]);
  const subMatchByItem = new Map<string, number>([[target.id, 100]]);
  for (const s of subEval.survivors) subMatchByItem.set(s.candidate.id, s.matchPct);

  // Query vendor batches for allowed items
  const placeholders = Array.from(allowedItemIds).map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT b.id as batch_id, b.item_id, b.batch_no, b.expiry_date,
              i.brand_name, i.salt_composition,
              n.id as vendor_id, n.name as vendor_name, n.tier, n.area, n.lat, n.lng, n.verified_at,
              s.on_hand, s.held, (s.on_hand - s.held) as available,
              COALESCE(rel.discount_pct, 2.0) as discount_pct,
              COALESCE(rel.credit_days, 0) as credit_days,
              CASE WHEN rel.is_customer_since IS NOT NULL THEN 1 ELSE 0 END as is_customer,
              COALESCE(rel.fill_rate_band, '85-90%') as fill_rate_band
       FROM stock s
       JOIN batch b ON s.batch_id = b.id
       JOIN item i ON b.item_id = i.id
       JOIN node n ON s.node_id = n.id
       LEFT JOIN relationship rel ON rel.buyer_node = ? AND rel.seller_node = n.id
       WHERE b.item_id IN (${placeholders})
         AND n.id != ?
         AND n.tier IN ('wholesaler', 'stockist')
         AND b.expiry_date > ?
         AND (s.on_hand - s.held) > 0`
    )
    .all(viewer.id, ...Array.from(allowedItemIds), viewer.id, REFERENCE_DATE) as {
    batch_id: string;
    item_id: string;
    batch_no: string;
    expiry_date: string;
    brand_name: string;
    salt_composition: string;
    vendor_id: string;
    vendor_name: string;
    tier: string;
    area: string;
    lat: number;
    lng: number;
    verified_at: string | null;
    on_hand: number;
    held: number;
    available: number;
    discount_pct: number;
    credit_days: number;
    is_customer: number;
    fill_rate_band: string;
  }[];

  const enriched = rows.map((r) => {
    const dist = Number(haversineKm(viewer.lat, viewer.lng, r.lat, r.lng).toFixed(2));
    const etaMin = roadEtaMinutes(dist);
    const shelfDays = Math.max(
      1,
      Math.round((new Date(r.expiry_date).getTime() - new Date("2026-12-09").getTime()) / 86400000)
    );
    const isSubstitute = r.item_id !== target.id;
    const doctorPreferredShare = prefMap.get(r.item_id) ?? 0;

    return {
      vendorId: r.vendor_id,
      vendorName: r.vendor_name,
      tier: r.tier,
      area: r.area,
      lat: r.lat,
      lng: r.lng,
      verified: Boolean(r.verified_at),
      batchId: r.batch_id,
      batchNo: r.batch_no,
      expiryDate: r.expiry_date,
      shelfDays,
      itemId: r.item_id,
      brandName: r.brand_name,
      isSubstitute,
      substituteMatchPct: subMatchByItem.get(r.item_id) ?? 100,
      doctorPreferredShare,
      doctorPreferred: doctorPreferredShare >= 0.45,
      distanceKm: dist,
      etaMin,
      availabilityBand: bandAvailability(r.available),
      availableUnits: mode === "emergency" ? r.available : undefined,
      // Numeric fields for TOPSIS
      discountPct: r.discount_pct,
      isCustomer: r.is_customer,
      creditDays: r.credit_days,
      availScore: r.available,
      fillScore: r.fill_rate_band.includes("95") ? 0.95 : 0.9,
      _rawAvailable: r.available,
    };
  });

  if (mode === "emergency") {
    const ranked = rankEmergency(
      enriched.map((e) => ({
        ...e,
        availableUnits: e._rawAvailable,
      }))
    ).map((e) => {
      const { _rawAvailable, ...rest } = e;
      void _rawAvailable;
      return rest;
    });

    return NextResponse.json({
      mode,
      viewer,
      target,
      results: ranked,
      substitutes: {
        survivors: subEval.survivors,
        rejected: subEval.rejected,
      },
      commercialWeightsZero: true,
    });
  }

  // Normal mode: TOPSIS ranking with banded quantities only (strict public DTO whitelist)
  const weightsParam = req.nextUrl.searchParams.get("wDiscount");
  const rawWeight = weightsParam !== null ? Number(weightsParam) : 0.2;
  if (!Number.isFinite(rawWeight) || rawWeight < 0 || rawWeight > 1) {
    return NextResponse.json({ error: "wDiscount must be between 0 and 1" }, { status: 400 });
  }
  const wDiscount = rawWeight;
  const criteria: TopsisCriterion[] = [
    { key: "discountPct", label: "Discount %", weight: wDiscount, type: "benefit" },
    { key: "isCustomer", label: "Existing Customer", weight: 0.15, type: "benefit" },
    { key: "creditDays", label: "Credit Days", weight: 0.1, type: "benefit" },
    { key: "availScore", label: "Availability", weight: 0.2, type: "benefit" },
    { key: "fillScore", label: "Fulfilment Band", weight: 0.15, type: "benefit" },
    { key: "shelfDays", label: "Shelf Life", weight: 0.1, type: "benefit" },
    { key: "etaMin", label: "ETA (min)", weight: 0.2, type: "cost" },
  ];

  const topsis = rankTopsis(enriched, criteria).map((t) => {
    const r = t.row;
    const safeContrib = Object.fromEntries(
      Object.entries(t.contributions).filter(([k]) => k !== "availScore")
    );
    return {
      vendorId: r.vendorId,
      vendorName: r.vendorName,
      tier: r.tier,
      area: r.area,
      lat: r.lat,
      lng: r.lng,
      verified: r.verified,
      batchId: r.batchId,
      batchNo: r.batchNo,
      expiryDate: r.expiryDate,
      shelfDays: r.shelfDays,
      itemId: r.itemId,
      brandName: r.brandName,
      isSubstitute: r.isSubstitute,
      substituteMatchPct: r.substituteMatchPct,
      doctorPreferred: r.doctorPreferred,
      distanceKm: r.distanceKm,
      etaMin: r.etaMin,
      availabilityBand: r.availabilityBand,
      topsisScore: t.score,
      contributions: safeContrib,
    };
  });

  return NextResponse.json({
    mode,
    viewer,
    target,
    results: topsis,
    substitutes: null,
  });
}
