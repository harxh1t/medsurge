"use client";

import React, { useState } from "react";
import { Card, Badge, Button } from "@/components/ui/Primitives";
import { BangaloreMap, type MapArc, type MapNode } from "@/components/BangaloreMap";

interface ProposalRow {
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
  status: string;
  reject_reason: string | null;
}

export function TransfersClient({
  viewerId,
  initialProposed,
  initialApproved,
  initialRejected,
}: {
  viewerId: string;
  initialProposed: ProposalRow[];
  initialApproved: ProposalRow[];
  initialRejected: ProposalRow[];
}) {
  const [proposed, setProposed] = useState(initialProposed);
  const [approved, setApproved] = useState(initialApproved);
  const [rejected] = useState(initialRejected);
  const [editUnits, setEditUnits] = useState<Record<string, number>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showRejected, setShowRejected] = useState(true);

  const handleAction = async (prop: ProposalRow, action: "approve" | "reject") => {
    const units = editUnits[prop.id] ?? prop.units;
    const res = await fetch("/api/transfers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposalId: prop.id,
        action,
        units,
        actorNode: viewerId,
      }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setProposed((prev) => prev.filter((p) => p.id !== prop.id));
      if (action === "approve") {
        setApproved((prev) => [{ ...prop, units, status: "approved" }, ...prev]);
        setStatusMsg(
          `Approved ${units} units of ${prop.brand_name} (${prop.from_name} → ${prop.to_name}). Receiver risk dropped from ${Math.round(prop.risk_before * 100)}% to ${Math.round(prop.risk_after * 100)}%.`
        );
      } else {
        setStatusMsg(`Rejected transfer ${prop.id}.`);
      }
    }
  };

  const activeList = [...proposed, ...approved];
  const mapNodes: MapNode[] = Array.from(
    new Map(
      activeList.flatMap((p) => [
        [
          p.from_node,
          {
            id: p.from_node,
            name: p.from_name,
            tier: "wholesaler",
            area: p.from_area,
            lat: p.from_lat,
            lng: p.from_lng,
            min_days_cover: 15,
          },
        ],
        [
          p.to_node,
          {
            id: p.to_node,
            name: p.to_name,
            tier: "retailer",
            area: p.to_area,
            lat: p.to_lat,
            lng: p.to_lng,
            min_days_cover: p.status === "approved" ? 11 : 4,
          },
        ],
      ])
    ).values()
  );

  const arcs: MapArc[] = activeList.map((p) => ({
    id: p.id,
    fromLat: p.from_lat,
    fromLng: p.from_lng,
    toLat: p.to_lat,
    toLng: p.to_lng,
    status: p.status,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="type-label">Core Feature 3 · /api/transfers</div>
          <h1 className="type-h1 mt-0.5">Smart Resource Redistribution</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge level="warning">{proposed.length} proposed</Badge>
          <Badge level="healthy">{approved.length} approved</Badge>
          <Badge level="critical">{rejected.length} refused</Badge>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          style={{ borderRadius: "var(--r-md)", padding: "var(--s-3) var(--s-4)" }}
          className="border border-[var(--healthy-rule)] bg-[var(--healthy-bg)] text-xs text-[var(--healthy)]"
        >
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <h2 className="type-h3">
            Accepted Transfer Proposals (Surplus → Predicted Shortage)
          </h2>

          {activeList.length === 0 && (
            <Card>
              <p className="type-small text-[var(--ink-3)]">
                No active transfer proposals for the current viewer node. Switch to Platform Analyst or Facility A to inspect network proposals.
              </p>
            </Card>
          )}

          {activeList.map((p) => {
            const units = editUnits[p.id] ?? p.units;
            const donorAfter = Math.max(0, p.donor_stock_now - units);
            const ratio = (p.benefit_score / Math.max(0.1, p.cost_score)).toFixed(1);
            const isApproved = p.status === "approved";

            return (
              <Card key={p.id} spine={isApproved ? "healthy" : "warning"}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="type-h3">{p.brand_name}</span>
                      <Badge level={isApproved ? "healthy" : "warning"}>
                        {isApproved ? "Approved" : "Proposed"}
                      </Badge>
                    </div>
                    <p className="type-small mt-1">
                      <strong className="text-[var(--ink)]">{p.from_name}</strong> ({p.from_area}) →{" "}
                      <strong className="text-[var(--ink)]">{p.to_name}</strong> ({p.to_area})
                    </p>
                    <p className="font-mono-fig mt-0.5 text-[11px] text-[var(--ink-3)]">
                      Batch {p.batch_no} · Exp {p.expiry_date} · {p.distance_km} km · ETA{" "}
                      {p.eta_min} min · Arrival shelf {p.shelf_life_on_arrival_days}d
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="type-metric-sm">{units} units</div>
                    <div className="font-mono-fig text-[11px] text-[var(--healthy)]">
                      Benefit {ratio}× cost
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 border border-[var(--rule-subtle)] bg-[var(--sunken)] p-3 text-xs sm:grid-cols-2">
                  <div>
                    <div className="flex justify-between text-[11px] text-[var(--ink-2)]">
                      <span>Receiver Stockout Risk</span>
                      <span className="font-mono-fig font-medium text-[var(--ink)]">
                        {Math.round(p.risk_before * 100)}% → {Math.round(p.risk_after * 100)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--rule)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.round((isApproved ? p.risk_after : p.risk_before) * 100)}%`,
                          backgroundColor: isApproved ? "var(--healthy)" : "var(--critical)",
                        }}
                      />
                    </div>
                  </div>
                  <div className="font-mono-fig flex flex-col justify-center text-[11px]">
                    <div className="text-[var(--ink-2)]">
                      Donor stock: {p.donor_stock_now} → {donorAfter} units
                    </div>
                    <div className="text-[var(--healthy)]">
                      Donor ROP: {Math.round(p.donor_rop)} (headroom safe)
                    </div>
                  </div>
                </div>

                {!isApproved && (
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    <label htmlFor={`trf-qty-${p.id}`} className="text-xs text-[var(--ink-3)]">
                      Qty:
                    </label>
                    <input
                      id={`trf-qty-${p.id}`}
                      type="number"
                      min={1}
                      max={Math.max(1, p.donor_stock_now)}
                      value={units}
                      onChange={(e) =>
                        setEditUnits((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))
                      }
                      style={{ borderRadius: "var(--r-md)" }}
                      className="font-mono-fig h-7 w-16 border border-[var(--rule)] bg-[var(--sunken)] px-2 text-right text-xs text-[var(--ink)]"
                    />
                    <Button size="sm" variant="primary" onClick={() => handleAction(p, "approve")}>
                      Approve Transfer
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleAction(p, "reject")}>
                      Reject
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <div className="space-y-4 lg:col-span-5">
          <BangaloreMap nodes={mapNodes} arcs={arcs} />

          <Card label="Rejected Transfer Candidates" spine="critical">
            <div className="flex items-center justify-between">
              <span className="type-label">Rejected Candidates (Constraint Gate)</span>
              <button
                type="button"
                onClick={() => setShowRejected((s) => !s)}
                className="prose-link text-xs"
              >
                {showRejected ? "Hide" : "Show"} ({rejected.length})
              </button>
            </div>
            {showRejected && (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto text-xs">
                {rejected.map((r) => (
                  <div
                    key={r.id}
                    style={{ borderRadius: "var(--r-md)", padding: "var(--s-2) var(--s-3)" }}
                    className="border border-[var(--critical-rule)] bg-[var(--critical-bg)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--ink)]">
                        {r.brand_name}: {r.from_name} → {r.to_name}
                      </span>
                      <Badge level="critical">Refused</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ink-2)]">{r.reject_reason}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
