"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Primitives";

type TabKey = "stockout" | "transfer" | "emergency";

const TABS: { key: TabKey; label: string; route: string; endpoint: string }[] = [
  {
    key: "stockout",
    label: "Predictive Stockout",
    route: "/stockout",
    endpoint: "/api/risk",
  },
  {
    key: "transfer",
    label: "Worked Example (B to A)",
    route: "/transfers",
    endpoint: "/api/transfers",
  },
  {
    key: "emergency",
    label: "Emergency Hold Gate",
    route: "/emergency",
    endpoint: "/api/holds",
  },
];

export function LandingShowcase() {
  const [active, setActive] = useState<TabKey>("stockout");
  const current = TABS.find((t) => t.key === active)!;

  return (
    <div
      style={{ borderRadius: "var(--r-lg)", boxShadow: "var(--shadow-window)" }}
      className="overflow-hidden border border-[var(--rule)] bg-[var(--surface)]"
    >
      {/* Clean Linear/Notion segmented tab bar */}
      <div
        style={{ padding: "var(--s-2) var(--s-4)" }}
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule-subtle)] bg-[var(--sunken)]"
      >
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Live product previews">
          {TABS.map((t) => {
            const isSelected = t.key === active;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActive(t.key)}
                style={{ borderRadius: "var(--r-md)" }}
                className={`h-7 px-3 text-xs font-medium transition-colors ${
                  isSelected
                    ? "border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)]"
                    : "border border-transparent text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono-fig text-xs text-[var(--ink-3)]">
          {current.endpoint}
        </span>
      </div>

      {/* Tab Content */}
      <div style={{ padding: "var(--s-6)" }} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {active === "stockout" && (
          <>
            <div className="min-w-0 space-y-3 lg:col-span-5">
              <Badge level="critical">Critical · 4.0 days cover</Badge>
              <h3 className="type-h2">Censoring-corrected forecasts and Monte Carlo risk</h3>
              <p className="type-body">
                Hebbal Hospital Pharmacy holds 7 units of Human Mixtard 40IU while its North Bangalore supplier averages a 5.5-day delayed lead time. 2,000 residual-bootstrapped trials compute an 82% stockout probability.
              </p>
              <Link
                prefetch
                href="/stockout"
                style={{ borderRadius: "var(--r-md)" }}
                className="inline-flex h-9 items-center border border-[var(--rule)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)]"
              >
                Open Predictive Stockout Intelligence
              </Link>
            </div>
            <div className="min-w-0 divide-y divide-[var(--rule-subtle)] border border-[var(--rule)] rounded-[var(--r-md)] overflow-hidden lg:col-span-7">
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--critical)" }}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">Human Mixtard 40IU (Vital)</div>
                  <div className="text-[var(--ink-2)]">Croston-SBA · Supplier delay and late ordering</div>
                </div>
                <div className="text-right font-mono-fig">
                  <div className="font-semibold text-[var(--ink)]">4.0d</div>
                  <div className="text-[var(--critical)]">82% P(stockout)</div>
                </div>
              </div>
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--warning)" }}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">Azithral 500 (Essential)</div>
                  <div className="text-[var(--ink-2)]">Holt Seasonal · Late ordering</div>
                </div>
                <div className="text-right font-mono-fig">
                  <div className="font-semibold text-[var(--ink)]">5.0d</div>
                  <div className="text-[var(--warning)]">11% P(stockout)</div>
                </div>
              </div>
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--rule)" }}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">Doxy-1 L-DR (Essential)</div>
                  <div className="text-[var(--ink-2)]">Holt Seasonal · Healthy buffer above ROP</div>
                </div>
                <div className="text-right font-mono-fig">
                  <div className="font-semibold text-[var(--ink)]">8.0d</div>
                  <div className="text-[var(--ink-3)]">1% P(stockout)</div>
                </div>
              </div>
            </div>
          </>
        )}

        {active === "transfer" && (
          <>
            <div className="min-w-0 space-y-3 lg:col-span-5">
              <Badge level="warning">Worked Example · B to A</Badge>
              <h3 className="type-h2">Surplus moved to stop a 4-day shortage</h3>
              <p className="type-body">
                Facility A holds 5 units of Medicine X (4.0 days cover). Facility B holds 100 units (60 expiring in 45 days). The matcher transfers surplus from B to A while refusing Facility C because C would breach its own ROP.
              </p>
              <Link
                prefetch
                href="/transfers"
                style={{ borderRadius: "var(--r-md)" }}
                className="inline-flex h-9 items-center border border-[var(--rule)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)]"
              >
                Open Smart Resource Redistribution
              </Link>
            </div>
            <div className="min-w-0 divide-y divide-[var(--rule-subtle)] border border-[var(--rule)] rounded-[var(--r-md)] overflow-hidden lg:col-span-7">
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--healthy)" }}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">
                    Proposed: Facility B to Facility A (Medicine X)
                  </div>
                  <div className="text-[var(--ink-2)]">
                    FEFO expiring batch · Donor stays safely above ROP
                  </div>
                </div>
                <Badge level="healthy">Accepted</Badge>
              </div>
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--critical)" }}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">
                    Refused: Facility C to Facility A (Medicine X)
                  </div>
                  <div className="text-[var(--ink-2)]">
                    Constraint failed: donor stock would drop below Reorder Point
                  </div>
                </div>
                <Badge level="critical">ROP Guard</Badge>
              </div>
            </div>
          </>
        )}

        {active === "emergency" && (
          <>
            <div className="min-w-0 space-y-3 lg:col-span-5">
              <Badge level="critical">Commercially Blind</Badge>
              <h3 className="type-h2">Zero commercial weight and atomic 20-minute holds</h3>
              <p className="type-body">
                Yelahanka Chemist searches Rabies Immunoglobulin at 9:40 PM. Discount and credit terms carry zero weight. Decoys with wrong release type (SR) or extra ingredients (FDC) are rejected with the exact field named.
              </p>
              <Link
                prefetch
                href="/emergency"
                style={{ borderRadius: "var(--r-md)" }}
                className="inline-flex h-9 items-center border border-[var(--rule)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)]"
              >
                Open Emergency Search &amp; Holds
              </Link>
            </div>
            <div className="min-w-0 divide-y divide-[var(--rule-subtle)] border border-[var(--rule)] rounded-[var(--r-md)] overflow-hidden lg:col-span-7">
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--rule)" }}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">KamRAB 300IU · Yelahanka MedHub</div>
                  <div className="text-[var(--ink-2)]">100% salt, strength, form, and release match</div>
                </div>
                <span className="font-mono-fig font-medium text-[var(--ink)]">ETA 5 min</span>
              </div>
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--critical)" }}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">Equirab Depot SR (Rejected Decoy)</div>
                  <div className="text-[var(--ink-2)]">Failed field: release_type (SR vs required IR)</div>
                </div>
                <Badge level="critical">Rejected</Badge>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
