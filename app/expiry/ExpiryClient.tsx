"use client";

import React, { useState } from "react";
import { Card, Badge, Button, KpiTile } from "@/components/ui/Primitives";

interface ExpiryRow {
  batch_id: string;
  node_id: string;
  node_name: string;
  area: string;
  item_id: string;
  brand_name: string;
  batch_no: string;
  expiry_date: string;
  days_to_expiry: number;
  available_units: number;
  sell_through_prob: number;
  at_risk_units: number;
  recommended_action: string;
}

export function ExpiryClient({
  viewerId,
  batches,
}: {
  viewerId: string;
  batches: ExpiryRow[];
}) {
  const [draftNote, setDraftNote] = useState<{ note: string; source: string } | null>(null);

  const handleDraft = async (row: ExpiryRow) => {
    const res = await fetch("/api/expiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        batchId: row.batch_id,
        brandName: row.brand_name,
        action: row.recommended_action,
        atRiskUnits: row.at_risk_units,
        daysToExpiry: row.days_to_expiry,
        actorNode: viewerId,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setDraftNote({ note: json.note, source: json.source });
    }
  };

  const flagged = batches.filter((b) => b.days_to_expiry <= 60 && b.sell_through_prob < 0.7);
  const totalAtRisk = flagged.reduce((a, b) => a + b.at_risk_units, 0);

  return (
    <div className="space-y-6">
      <div>
        <div className="type-label">Core Feature 2 · /api/expiry</div>
        <h1 className="type-h1 mt-0.5">Medicine Expiry Intelligence</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiTile
          label="Flagged Near-Expiry Batches"
          value={flagged.length}
          sublabel="≤60 days & sell-through <70%"
          risk={flagged.length > 0 ? "warning" : "healthy"}
        />
        <KpiTile
          label="Units at Expiry Risk"
          value={totalAtRisk}
          sublabel="Eligible for FEFO / Transfer / Discount"
          risk={totalAtRisk > 0 ? "critical" : "healthy"}
        />
        <KpiTile
          label="3-Year Benchmark (Illustrative)"
          value="1,480 / 310"
          sublabel="82.7% illustrative waste prevented"
          risk="healthy"
        />
      </div>

      {draftNote && (
        <div
          role="status"
          style={{ borderRadius: "var(--r-md)", padding: "var(--s-3) var(--s-4)" }}
          className="flex flex-wrap items-center justify-between gap-2 border border-[var(--rule)] bg-[var(--sunken)] text-xs"
        >
          <span className="text-[var(--ink)]">{draftNote.note}</span>
          <Badge level="neutral">AI: {draftNote.source}</Badge>
        </div>
      )}

      <Card label="60-Day Expiry Timeline">
        <div className="type-label mb-3">
          Batch Expiry Timeline &amp; Sell-Through Probability
        </div>
        {batches.length === 0 ? (
          <p className="type-small text-[var(--ink-3)]">
            No batches expiring within 90 days for this node.
          </p>
        ) : (
          <div className="divide-y divide-[var(--rule-subtle)]">
            {batches.slice(0, 30).map((b) => {
              const isFlagged = b.days_to_expiry <= 60 && b.sell_through_prob < 0.7;
              const pct = Math.min(100, Math.max(4, Math.round((b.days_to_expiry / 90) * 100)));
              return (
                <div
                  key={b.batch_id}
                  style={{
                    paddingBlock: "var(--s-3)",
                    paddingLeft: "var(--s-3)",
                    borderLeft: `3px solid ${isFlagged ? "var(--critical)" : "var(--rule)"}`,
                  }}
                  className="flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-[220px] flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--ink)]">{b.brand_name}</span>
                      <Badge level={isFlagged ? "critical" : "healthy"}>
                        {b.days_to_expiry}d left
                      </Badge>
                      <Badge level="neutral">{b.recommended_action.replaceAll("_", " ")}</Badge>
                    </div>
                    <div className="type-small mt-1">
                      {b.node_name} ({b.area}) · Batch{" "}
                      <span className="font-mono-fig">{b.batch_no}</span> · Exp{" "}
                      <span className="font-mono-fig">{b.expiry_date}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--sunken)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isFlagged ? "var(--critical)" : "var(--ink-3)",
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="font-mono-fig font-medium text-[var(--ink)]">
                        {b.available_units} units ({b.at_risk_units} at risk)
                      </div>
                      <div className="font-mono-fig text-[11px] text-[var(--ink-2)]">
                        P(sell-through): {Math.round(b.sell_through_prob * 100)}%
                      </div>
                    </div>
                    <Button size="sm" onClick={() => handleDraft(b)}>
                      Draft {b.recommended_action.replaceAll("_", " ")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
