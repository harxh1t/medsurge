"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { switchPersonaSession } from "@/lib/security/client-session";
import { KpiTile, Card, Badge, Button } from "@/components/ui/Primitives";
import { BangaloreMap, type MapNode } from "@/components/BangaloreMap";
import { EvidenceDrawer } from "@/components/EvidenceDrawer";
import type { RiskRow } from "@/lib/db/repo";

interface CommandCenterClientProps {
  viewerId: string;
  viewerName: string;
  kpis: {
    atRisk7Days: number;
    unitsAtExpiryRisk: number;
    transfersPending: number;
    stockoutsPrevented: number;
  };
  actNow: RiskRow[];
  mapNodes: MapNode[];
}

export function CommandCenterClient({
  viewerId,
  viewerName,
  kpis,
  actNow,
  mapNodes,
}: CommandCenterClientProps) {
  const router = useRouter();
  const [drawerSubject, setDrawerSubject] = useState<string | null>(null);
  const [simClockDays, setSimClockDays] = useState(0);
  const [workedExampleOpen, setWorkedExampleOpen] = useState(false);

  const [nlQuery, setNlQuery] = useState("");
  const [nlResult, setNlResult] = useState<{
    filter?: Record<string, unknown>;
    rows?: Record<string, unknown>[];
    error?: string;
    source?: string;
  } | null>(null);
  const [nlLoading, setNlLoading] = useState(false);

  const firstRiskSubject = actNow[0]
    ? `${actNow[0].node_id}::${actNow[0].item_id}`
    : `${viewerId}::itm-insulin-1`;

  const runNlQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlQuery.trim()) return;
    setNlLoading(true);
    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: nlQuery, viewerId }),
      });
      const json = await res.json();
      setNlResult(json);
    } finally {
      setNlLoading(false);
    }
  };

  const triggerWorkedExample = async () => {
    await switchPersonaSession("fac-a");
    setWorkedExampleOpen(true);
    setDrawerSubject("fac-a::med-x");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="type-label">Command Center · {viewerName}</div>
          <h1 className="type-h1 mt-0.5">Operational Risk &amp; Action Queue</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="md" onClick={triggerWorkedExample}>
            Run the problem-statement example
          </Button>
          <Link
            href="/transfers"
            style={{ borderRadius: "var(--r-md)" }}
            className="inline-flex h-8 items-center border border-[var(--rule)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)]"
          >
            Review Transfers
          </Link>
        </div>
      </div>

      {/* Natural-language query bar */}
      <Card label="Natural-language query">
        <form onSubmit={runNlQuery} className="flex flex-wrap items-center gap-2">
          <label htmlFor="nl-query-input" className="sr-only">
            Ask a natural-language supply question
          </label>
          <input
            id="nl-query-input"
            type="text"
            value={nlQuery}
            onChange={(e) => setNlQuery(e.target.value)}
            placeholder='Ask in plain language: "Which vital medicines run out within 7 days?"'
            style={{ borderRadius: "var(--r-md)" }}
            className="h-8 min-w-[240px] flex-1 border border-[var(--rule)] bg-[var(--sunken)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)]"
          />
          <Button type="submit" variant="secondary" disabled={nlLoading}>
            {nlLoading ? "Translating..." : "Ask AI Filter"}
          </Button>
        </form>
        {nlResult && (
          <div className="mt-3 space-y-2 border-t border-[var(--rule-subtle)] pt-3 text-xs">
            {nlResult.error ? (
              <p className="text-[var(--critical)]">{nlResult.error}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[var(--ink-2)]">
                    Parsed Filter:{" "}
                    <code className="font-mono-fig rounded bg-[var(--sunken)] px-1.5 py-0.5 text-[11px] text-[var(--ink)]">
                      {JSON.stringify(nlResult.filter)}
                    </code>
                  </span>
                  <Badge level="neutral">Source: {nlResult.source ?? "template"}</Badge>
                </div>
                <div className="text-[var(--ink)]">
                  Returned <span className="font-mono-fig">{nlResult.rows?.length ?? 0}</span> scoped rows.
                  {nlResult.rows && nlResult.rows.length > 0 && (
                    <span className="ml-2 text-[var(--ink-2)]">
                      Top match: {String(nlResult.rows[0].brand_name ?? nlResult.rows[0].item_id)} (
                      <span className="font-mono-fig">
                        {String(nlResult.rows[0].days_of_cover ?? "")}d
                      </span>{" "}
                      cover)
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </Card>

      {workedExampleOpen && (
        <Card label="Problem-Statement Worked Example" spine="warning">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="type-h3">
                Worked Example Active: Facilities A, B, C · Medicines X, Y, Z
              </h2>
              <p className="type-body">
                Facility A holds 5 units of Medicine X (4.0 days of cover). Facility B holds 100 units (60 expiring in 45 days). Smart Resource Redistribution proposes transferring surplus from Facility B to Facility A.
              </p>
            </div>
            <Link
              href="/transfers"
              style={{ borderRadius: "var(--r-md)" }}
              className="inline-flex h-8 shrink-0 items-center bg-[var(--ink)] px-3 text-xs font-medium text-[var(--paper)]"
            >
              Inspect B → A Transfer
            </Link>
          </div>
        </Card>
      )}

      {/* Four KPI tiles (12-col grid, 3 cols each) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <KpiTile
            label="Medicines at risk (≤7d)"
            value={kpis.atRisk7Days}
            sublabel="Click to inspect Decision Brief"
            risk={kpis.atRisk7Days > 0 ? "critical" : "healthy"}
            onClick={() => setDrawerSubject(firstRiskSubject)}
          />
        </div>
        <div className="lg:col-span-3">
          <KpiTile
            label="Units at expiry risk"
            value={kpis.unitsAtExpiryRisk}
            sublabel="≤60d expiry & <70% sell-through"
            risk={kpis.unitsAtExpiryRisk > 0 ? "warning" : "healthy"}
            onClick={() => setDrawerSubject(firstRiskSubject)}
          />
        </div>
        <div className="lg:col-span-3">
          <KpiTile
            label="Transfers pending"
            value={kpis.transfersPending}
            sublabel="Constraint-verified lateral moves"
            risk="neutral"
            onClick={() => setDrawerSubject(firstRiskSubject)}
          />
        </div>
        <div className="lg:col-span-3">
          <KpiTile
            label="Stockouts prevented"
            value={kpis.stockoutsPrevented}
            sublabel="Approved transfers & reorders"
            risk="healthy"
            onClick={() => setDrawerSubject(firstRiskSubject)}
          />
        </div>
      </div>

      {/* Main grid: Map + Act Now */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <BangaloreMap
            nodes={mapNodes}
            onSelectNode={() => setDrawerSubject(firstRiskSubject)}
          />

          <Card label="Scenario Clock Simulation">
            <div className="flex items-center justify-between">
              <span className="type-label">Simulated Clock</span>
              <span className="type-metric-sm">Day +{simClockDays}</span>
            </div>
            <p className="type-small mt-1">
              Advance simulated clock to inspect cover erosion across planted alerts.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setSimClockDays((d) => d + 1)}>
                Advance +1 Day
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSimClockDays(0)}>
                Reset Clock
              </Button>
            </div>
          </Card>
        </div>

        {/* Ranked Act Now list with 3px risk spine */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="type-h3">Act Now — Ranked by Clinical Priority</h2>
            <span className="type-small">Click any row for Decision Brief</span>
          </div>

          <div
            style={{ borderRadius: "var(--r-lg)" }}
            className="divide-y divide-[var(--rule-subtle)] overflow-hidden border border-[var(--rule)] bg-[var(--surface)]"
          >
            {actNow.length === 0 && (
              <p style={{ padding: "var(--s-4)" }} className="text-xs text-[var(--ink-3)]">
                No active stockout risks for the selected node.
              </p>
            )}
            {actNow.map((row) => {
              const adjCover = Math.max(0, Number((row.days_of_cover - simClockDays).toFixed(1)));
              const riskLevel =
                adjCover <= 4 || row.p_stockout >= 0.7
                  ? "critical"
                  : adjCover <= 7
                    ? "warning"
                    : "healthy";
              const spineVar =
                riskLevel === "critical"
                  ? "var(--critical)"
                  : riskLevel === "warning"
                    ? "var(--warning)"
                    : "var(--rule)";

              return (
                <button
                  key={`${row.node_id}::${row.item_id}`}
                  type="button"
                  onClick={() => setDrawerSubject(`${row.node_id}::${row.item_id}`)}
                  style={{
                    padding: "var(--s-3) var(--s-4)",
                    borderLeft: `3px solid ${spineVar}`,
                  }}
                  className="flex w-full items-center justify-between gap-4 text-left transition-colors hover:bg-[var(--hover)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--ink)]">
                        {row.brand_name}
                      </span>
                      <Badge level={row.criticality === "V" ? "critical" : "neutral"}>
                        {row.criticality}
                      </Badge>
                    </div>
                    <div className="type-small mt-0.5 truncate">
                      {row.node_name} ({row.area}) · {row.cause_code.replaceAll("_", " ")}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-4 text-right">
                    <div>
                      <div className="font-mono-fig text-xs font-medium text-[var(--ink)]">
                        {adjCover}d
                      </div>
                      <div className="font-mono-fig text-[11px] text-[var(--ink-3)]">
                        {Math.round(row.p_stockout * 100)}%
                      </div>
                    </div>
                    <Badge level={riskLevel}>
                      {riskLevel === "critical"
                        ? "Critical"
                        : riskLevel === "warning"
                          ? "Watch"
                          : "Healthy"}
                    </Badge>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <EvidenceDrawer
        open={Boolean(drawerSubject)}
        onClose={() => setDrawerSubject(null)}
        subjectId={drawerSubject}
      />
    </div>
  );
}
