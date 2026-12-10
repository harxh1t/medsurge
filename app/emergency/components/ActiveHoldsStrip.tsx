"use client";

import React from "react";
import { Card, Badge, Button } from "@/components/ui/Primitives";

export interface ActiveHoldItem {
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

export function ActiveHoldsStrip({
  holds,
  nowMs,
  onAction,
}: {
  holds: ActiveHoldItem[];
  nowMs: number;
  onAction: (holdId: string, action: "confirm" | "release") => void;
}) {
  if (holds.length === 0) return null;

  return (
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
                <Button size="sm" variant="primary" onClick={() => onAction(h.id, "confirm")}>
                  Confirm
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onAction(h.id, "release")}>
                  Release
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
