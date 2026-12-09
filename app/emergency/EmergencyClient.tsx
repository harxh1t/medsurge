"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Card, Badge, Button, Chip } from "@/components/ui/Primitives";
import { BangaloreMap, type MapNode } from "@/components/BangaloreMap";

interface SearchResultRow {
  vendorId: string;
  vendorName: string;
  tier: string;
  area: string;
  lat: number;
  lng: number;
  verified: boolean;
  batchId: string;
  batchNo: string;
  expiryDate: string;
  shelfDays: number;
  itemId: string;
  brandName: string;
  isSubstitute: boolean;
  substituteMatchPct: number;
  doctorPreferred: boolean;
  distanceKm: number;
  etaMin: number;
  availabilityBand: string;
  availableUnits?: number;
  topsisScore?: number;
  contributions?: Record<string, number>;
}

interface ActiveHold {
  id: string;
  buyer_node: string;
  vendor_node: string;
  vendor_name: string;
  batch_id: string;
  batch_no: string;
  brand_name: string;
  units: number;
  reason_ref: string;
  expires_at: string;
}

export function EmergencyClient({
  viewerId,
  viewerName,
}: {
  viewerId: string;
  viewerName: string;
}) {
  const effectiveViewer = viewerId === "analyst" ? "ret-yelahanka" : viewerId;
  const [query, setQuery] = useState("Rabies Immunoglobulin");
  const [mode, setMode] = useState<"normal" | "emergency">("emergency");
  const [wDiscount, setWDiscount] = useState(0.2);
  const [results, setResults] = useState<SearchResultRow[]>([]);
  const [substitutes, setSubstitutes] = useState<{
    survivors: { candidate: { id: string; brandName: string }; matchPct: number }[];
    rejected: { candidate: { id: string; brandName: string }; failedField: string; reason: string }[];
  } | null>(null);
  const [viewerLoc, setViewerLoc] = useState<{ lat: number; lng: number }>({
    lat: 13.105,
    lng: 77.593,
  });
  const [whyOpenVendor, setWhyOpenVendor] = useState<string | null>(null);

  const [holds, setHolds] = useState<ActiveHold[]>([]);
  const [holdUnits, setHoldUnits] = useState<Record<string, number>>({});
  const [reasonRef, setReasonRef] = useState("ER-CASE-2026-940PM");
  const [doctorConfirmed, setDoctorConfirmed] = useState<Record<string, boolean>>({});
  const [holdMessage, setHoldMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const runSearch = useCallback(async () => {
    const res = await fetch(
      `/api/emergency-search?viewer=${encodeURIComponent(effectiveViewer)}&q=${encodeURIComponent(query)}&mode=${mode}&wDiscount=${wDiscount}`
    );
    if (res.ok) {
      const json = await res.json();
      setResults(json.results ?? []);
      setSubstitutes(json.substitutes ?? null);
      if (json.viewer) {
        setViewerLoc({ lat: json.viewer.lat, lng: json.viewer.lng });
      }
    }
  }, [effectiveViewer, query, mode, wDiscount]);

  const fetchHolds = useCallback(async () => {
    const res = await fetch(`/api/holds?viewer=${encodeURIComponent(effectiveViewer)}`);
    if (res.ok) {
      const json = await res.json();
      setHolds(json.holds ?? []);
    }
  }, [effectiveViewer]);

  useEffect(() => {
    void runSearch();
    void fetchHolds();
  }, [runSearch, fetchHolds]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
      void fetchHolds();
    }, 2000);
    return () => clearInterval(timer);
  }, [fetchHolds]);

  const handleRequestHold = async (row: SearchResultRow) => {
    setHoldMessage(null);
    const units = holdUnits[row.batchId] ?? 2;
    const res = await fetch("/api/holds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        buyerNode: effectiveViewer,
        vendorNode: row.vendorId,
        batchId: row.batchId,
        units,
        reasonRef,
        isSubstitute: row.isSubstitute,
        doctorConfirmed: Boolean(doctorConfirmed[row.batchId]),
      }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setHoldMessage({
        ok: true,
        text: `Hold ${json.holdId} active: ${json.units} units frozen for 20 min (vendor physical on-hand unchanged at ${json.onHand}, available now ${json.availableAfter}).`,
      });
      await fetchHolds();
      await runSearch();
    } else {
      setHoldMessage({ ok: false, text: json.error ?? "Hold request rejected" });
    }
  };

  const handleHoldAction = async (holdId: string, action: "confirm" | "release") => {
    await fetch("/api/holds", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ holdId, action, actorNode: effectiveViewer }),
    });
    await fetchHolds();
    await runSearch();
  };

  const mapNodes: MapNode[] = Array.from(
    new Map(
      results.map((r) => [
        r.vendorId,
        {
          id: r.vendorId,
          name: r.vendorName,
          tier: r.tier,
          area: r.area,
          lat: r.lat,
          lng: r.lng,
          min_days_cover: r.etaMin <= 30 ? 10 : 6,
        },
      ])
    ).values()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="type-label">Operations · {viewerName}</div>
          <h1 className="type-h1 mt-0.5">Emergency Search &amp; Holds</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Search ranking mode">
          <Chip active={mode === "normal"} onClick={() => setMode("normal")}>
            Normal Mode (TOPSIS)
          </Chip>
          <Chip active={mode === "emergency"} onClick={() => setMode("emergency")}>
            Emergency Mode (Commercially Blind)
          </Chip>
        </div>
      </div>

      {mode === "emergency" ? (
        <div
          style={{
            borderRadius: "var(--r-md)",
            padding: "var(--s-3) var(--s-4)",
            borderLeft: "3px solid var(--critical)",
          }}
          className="border border-[var(--critical-rule)] bg-[var(--critical-bg)] text-xs text-[var(--ink)]"
        >
          <strong>Commercially blind by design:</strong> Ranked lexicographically by ETA → Units Available → Substitute Match % → Area Doctor Preference. Discount, credit terms, and MR schemes carry <strong>zero weight</strong>.
        </div>
      ) : (
        <Card label="Normal TOPSIS Controls">
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <span className="text-[var(--ink-2)]">
              Normal mode ranks vendors via TOPSIS and displays availability as a <strong>band</strong> (exact count revealed only upon hold).
            </span>
            <div className="flex items-center gap-2">
              <label htmlFor="w-discount">Discount weight:</label>
              <input
                id="w-discount"
                type="range"
                min={0}
                max={0.6}
                step={0.05}
                value={wDiscount}
                onChange={(e) => setWDiscount(Number(e.target.value))}
                className="accent-[var(--ink)]"
              />
              <span className="font-mono-fig font-medium">{wDiscount.toFixed(2)}</span>
            </div>
          </div>
        </Card>
      )}

      {/* Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <label htmlFor="emergency-search-q" className="sr-only">
          Search medicine brand or salt
        </label>
        <input
          id="emergency-search-q"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search specific brand or salt (e.g. Rabies Immunoglobulin, Human Mixtard)"
          style={{ borderRadius: "var(--r-md)" }}
          className="h-8 min-w-[240px] flex-1 border border-[var(--rule)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)]"
        />
        <label htmlFor="hold-reason-ref" className="sr-only">
          Emergency reason reference
        </label>
        <input
          id="hold-reason-ref"
          type="text"
          value={reasonRef}
          onChange={(e) => setReasonRef(e.target.value)}
          placeholder="Reason ref"
          style={{ borderRadius: "var(--r-md)" }}
          className="font-mono-fig h-8 w-44 border border-[var(--rule)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)]"
        />
        <Button type="submit" variant="primary">
          Search Vendors
        </Button>
      </form>

      {holdMessage && (
        <div
          role="status"
          style={{
            borderRadius: "var(--r-md)",
            padding: "var(--s-3) var(--s-4)",
          }}
          className={`border text-xs ${
            holdMessage.ok
              ? "border-[var(--healthy-rule)] bg-[var(--healthy-bg)] text-[var(--healthy)]"
              : "border-[var(--critical-rule)] bg-[var(--critical-bg)] text-[var(--critical)]"
          }`}
        >
          {holdMessage.text}
        </div>
      )}

      {/* Active Holds Strip with Countdown Ring */}
      {holds.length > 0 && (
        <Card label="Active Emergency Holds" spine="warning">
          <div className="type-label mb-2">
            Active Holds (20-minute atomic freeze · 2s live polling)
          </div>
          <div className="space-y-2">
            {holds.map((h) => {
              const remSec = Math.max(
                0,
                Math.floor((new Date(h.expires_at).getTime() - nowMs) / 1000)
              );
              const mins = Math.floor(remSec / 60);
              const secs = remSec % 60;
              const pct = Math.min(100, (remSec / 1200) * 100);
              const dashOffset = 62.83 * (1 - pct / 100);

              return (
                <div
                  key={h.id}
                  style={{ borderRadius: "var(--r-md)", padding: "var(--s-2) var(--s-3)" }}
                  className="flex flex-wrap items-center justify-between gap-3 border border-[var(--rule)] bg-[var(--sunken)] text-xs"
                >
                  <div className="flex items-center gap-3">
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" fill="none" stroke="var(--rule)" strokeWidth="2.5" />
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        fill="none"
                        stroke="var(--warning)"
                        strokeWidth="2.5"
                        strokeDasharray="62.83"
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 12 12)"
                      />
                    </svg>
                    <div>
                      <span className="font-semibold text-[var(--ink)]">{h.brand_name}</span> ·{" "}
                      <span className="font-mono-fig font-medium">{h.units} units</span> held at{" "}
                      {h.vendor_name} (Batch {h.batch_no}) · Ref:{" "}
                      <span className="font-mono-fig">{h.reason_ref}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge level="warning" className="font-mono-fig">
                      {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                    </Badge>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handleHoldAction(h.id, "confirm")}
                    >
                      Confirm
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleHoldAction(h.id, "release")}
                    >
                      Release
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Vendor Cards */}
        <div className="space-y-3 lg:col-span-7">
          {results.length === 0 && (
            <Card>
              <p className="type-small text-[var(--ink-3)]">
                No matching batches found for this search query.
              </p>
            </Card>
          )}

          {results.map((r) => (
            <Card key={`${r.vendorId}::${r.batchId}`} spine={r.isSubstitute ? "warning" : "neutral"}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="type-h3">{r.vendorName}</h3>
                    {r.verified && <Badge level="healthy">Verified</Badge>}
                    {r.isSubstitute && (
                      <Badge level="warning">Substitute · {r.substituteMatchPct}%</Badge>
                    )}
                    {r.doctorPreferred && (
                      <Badge level="neutral">Area Doctor-Preferred</Badge>
                    )}
                  </div>
                  <p className="type-small mt-1">
                    {r.brandName} · Batch <span className="font-mono-fig">{r.batchNo}</span> · Exp{" "}
                    <span className="font-mono-fig">{r.expiryDate}</span> ({r.shelfDays}d) ·{" "}
                    {r.area} (<span className="font-mono-fig">{r.distanceKm}</span> km)
                  </p>
                </div>

                <div className="text-right">
                  <div className="type-metric-sm">ETA {r.etaMin} min</div>
                  <div className="font-mono-fig text-xs text-[var(--ink-2)]">
                    {mode === "emergency" && r.availableUnits !== undefined
                      ? `${r.availableUnits} units`
                      : r.availabilityBand}
                  </div>
                  {mode === "normal" && r.topsisScore !== undefined && (
                    <button
                      type="button"
                      onClick={() =>
                        setWhyOpenVendor(whyOpenVendor === r.batchId ? null : r.batchId)
                      }
                      className="prose-link mt-1 text-[11px]"
                    >
                      Why this rank? ({r.topsisScore.toFixed(2)})
                    </button>
                  )}
                </div>
              </div>

              {whyOpenVendor === r.batchId && r.contributions && (
                <div className="mt-3 grid grid-cols-3 gap-2 border border-[var(--rule)] bg-[var(--sunken)] p-2.5 text-[11px]">
                  {Object.entries(r.contributions).map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-[var(--ink-3)]">{k}</span>
                      <span className="font-mono-fig font-medium text-[var(--ink)]">{v}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rule-subtle)] pt-3">
                {r.isSubstitute ? (
                  <label className="flex items-center gap-2 text-xs text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={Boolean(doctorConfirmed[r.batchId])}
                      onChange={(e) =>
                        setDoctorConfirmed((prev) => ({
                          ...prev,
                          [r.batchId]: e.target.checked,
                        }))
                      }
                      className="accent-[var(--ink)]"
                    />
                    <span>Doctor must confirm substitute</span>
                  </label>
                ) : (
                  <span className="text-xs text-[var(--ink-3)]">Exact brand match</span>
                )}

                <div className="flex items-center gap-2">
                  <label htmlFor={`qty-${r.batchId}`} className="sr-only">
                    Hold quantity
                  </label>
                  <input
                    id={`qty-${r.batchId}`}
                    type="number"
                    min={1}
                    max={50}
                    value={holdUnits[r.batchId] ?? 2}
                    onChange={(e) =>
                      setHoldUnits((prev) => ({
                        ...prev,
                        [r.batchId]: Number(e.target.value),
                      }))
                    }
                    style={{ borderRadius: "var(--r-md)" }}
                    className="font-mono-fig h-7 w-16 border border-[var(--rule)] bg-[var(--sunken)] px-2 text-right text-xs text-[var(--ink)]"
                  />
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={r.isSubstitute && !doctorConfirmed[r.batchId]}
                    onClick={() => handleRequestHold(r)}
                  >
                    Request Hold
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Map + Rejected Substitutes */}
        <div className="space-y-4 lg:col-span-5">
          {mode === "emergency" && (
            <BangaloreMap
              nodes={mapNodes}
              showRings
              centerLat={viewerLoc.lat}
              centerLng={viewerLoc.lng}
            />
          )}

          {substitutes && substitutes.rejected.length > 0 && (
            <Card label="Rejected Substitutes" spine="critical">
              <div className="type-label mb-2">Excluded by Substitution Rule Gate</div>
              <div className="space-y-2 text-xs">
                {substitutes.rejected.map((rej) => (
                  <div
                    key={rej.candidate.id}
                    style={{ borderRadius: "var(--r-md)", padding: "var(--s-2) var(--s-3)" }}
                    className="border border-[var(--critical-rule)] bg-[var(--critical-bg)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--ink)]">
                        {rej.candidate.brandName}
                      </span>
                      <Badge level="critical">{rej.failedField}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ink-2)]">{rej.reason}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
