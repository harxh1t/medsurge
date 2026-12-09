"use client";

import React, { useState } from "react";
import { Card, Badge, Button } from "@/components/ui/Primitives";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";

interface TrendData {
  cohortSize: number;
  districtDemand: {
    zone: string;
    vendorCount: number;
    maxVendorSharePct: number;
    suppressed: boolean;
    suppressionReason: string | null;
    totalUnits: number | null;
  }[];
  seasonality: { month: number; brand_name: string; avg_units: number }[];
  outbreakSeries: {
    week: string;
    units: number;
    cusum: number;
    threshold: number;
    alert: boolean;
  }[];
  outbreakAlertWeek: string | null;
  bullwhip: { tier: string; variance: number; cv: number }[];
  impactComparison: {
    cohortSize: number;
    baseline: { stockoutDays: number; expiredUnits: number; fillRatePct: number };
    medsurge: { stockoutDays: number; expiredUnits: number; fillRatePct: number };
  };
}

export function TrendsClient({ data }: { data: TrendData }) {
  const [sentence, setSentence] = useState(
    "East Bangalore dengue surge 2x demand and 3 day supplier delay"
  );
  const [simResult, setSimResult] = useState<{
    params: Record<string, unknown>;
    clamped: string[];
    source: string;
    before: { atRisk7Days: number; avgStockoutProbPct: number };
    after: { atRisk7Days: number; avgStockoutProbPct: number };
  } | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  const runScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimLoading(true);
    try {
      const res = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence }),
      });
      if (res.ok) {
        setSimResult(await res.json());
      }
    } finally {
      setSimLoading(false);
    }
  };

  const brands = Array.from(new Set(data.seasonality.map((s) => s.brand_name)));
  const months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const impactChartData = [
    {
      metric: "Stockout Days",
      Baseline: data.impactComparison.baseline.stockoutDays,
      MedSurge: data.impactComparison.medsurge.stockoutDays,
    },
    {
      metric: "Fill Rate %",
      Baseline: data.impactComparison.baseline.fillRatePct,
      MedSurge: data.impactComparison.medsurge.fillRatePct,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="type-label">
            Aggregated District Intelligence · Based on {data.cohortSize} retailers (≥5 vendor rule)
          </div>
          <h1 className="type-h1 mt-0.5">Trends &amp; Reports</h1>
        </div>
        <Badge level="neutral">Cohort: {data.cohortSize} vendors</Badge>
      </div>

      {/* Natural-Language Scenario Simulator */}
      <Card label="Natural-Language Scenario Simulator">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="type-h3">Natural-Language Scenario Simulator (/api/scenario)</h2>
          <span className="type-small">
            Zod-validated parameters · Out-of-range values clamp transparently
          </span>
        </div>
        <form onSubmit={runScenario} className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="scenario-input" className="sr-only">
            Scenario description
          </label>
          <input
            id="scenario-input"
            type="text"
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            style={{ borderRadius: "var(--r-md)" }}
            className="h-8 min-w-[240px] flex-1 border border-[var(--rule)] bg-[var(--sunken)] px-3 text-xs text-[var(--ink)]"
          />
          <Button type="submit" variant="primary" disabled={simLoading}>
            {simLoading ? "Simulating..." : "Run Scenario"}
          </Button>
        </form>

        {simResult && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[var(--rule-subtle)] pt-3 text-xs sm:grid-cols-3">
            <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2.5">
              <div className="type-label">Parsed Parameters ({simResult.source})</div>
              <code className="font-mono-fig mt-1 block text-[11px] text-[var(--ink)]">
                {JSON.stringify(simResult.params)}
              </code>
              {simResult.clamped.length > 0 && (
                <div className="mt-1 text-[11px] text-[var(--warning)]">
                  Clamped: {simResult.clamped.join(", ")}
                </div>
              )}
            </div>
            <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2.5">
              <div className="type-label">Before Scenario</div>
              <div className="type-metric-sm mt-1">
                {simResult.before.atRisk7Days} at risk · {simResult.before.avgStockoutProbPct}%
              </div>
            </div>
            <div
              style={{ borderLeft: "3px solid var(--warning)" }}
              className="border border-[var(--warning-rule)] bg-[var(--warning-bg)] p-2.5"
            >
              <div className="type-label text-[var(--warning)]">After Scenario</div>
              <div className="type-metric-sm mt-1">
                {simResult.after.atRisk7Days} at risk · {simResult.after.avgStockoutProbPct}%
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* District Demand with Visible Suppression */}
      <Card label="District Demand & Suppression">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="type-h3">
            District Demand (Privacy Suppression: ≥5 vendors &amp; ≤40% share)
          </h2>
          <span className="type-small">Suppressed cells shown explicitly</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.districtDemand.map((d) => (
            <div
              key={d.zone}
              style={{
                borderRadius: "var(--r-md)",
                padding: "var(--s-3)",
                borderLeft: `3px solid ${d.suppressed ? "var(--warning)" : "var(--rule)"}`,
              }}
              className={`border text-xs ${
                d.suppressed
                  ? "border-[var(--warning-rule)] bg-[var(--warning-bg)]"
                  : "border-[var(--rule)] bg-[var(--sunken)]"
              }`}
            >
              <div className="font-semibold text-[var(--ink)]">{d.zone}</div>
              {d.suppressed ? (
                <div className="mt-2">
                  <Badge level="warning">Suppressed</Badge>
                  <p className="mt-1 text-[11px] text-[var(--ink-2)]">{d.suppressionReason}</p>
                </div>
              ) : (
                <div className="mt-2">
                  <div className="type-metric-sm">{d.totalUnits?.toLocaleString()} units</div>
                  <div className="font-mono-fig text-[11px] text-[var(--ink-3)]">
                    {d.vendorCount} vendors · max {d.maxVendorSharePct}%
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Outbreak Detector Chart */}
        <Card label="Outbreak Detection Chart">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 className="type-h3">East Bangalore Outbreak Detector (EWMA + CUSUM)</h2>
            <Badge level="critical">Alert: {data.outbreakAlertWeek ?? "Sept 2025"}</Badge>
          </div>
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="type-small">Weekly units &amp; CUSUM residual (threshold 450)</span>
            <div className="flex items-center gap-3 text-[11px] text-[var(--ink-2)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-2 bg-[var(--ink)]" /> Units
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-2 bg-[var(--critical)]" /> CUSUM
              </span>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.outbreakSeries}>
                <CartesianGrid vertical={false} stroke="var(--rule-subtle)" />
                <XAxis
                  dataKey="week"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--ink-3)", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickCount={4}
                  width={36}
                  tick={{ fill: "var(--ink-3)", fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    border: "1px solid var(--rule)",
                    borderRadius: "var(--r-md)",
                    boxShadow: "var(--shadow-overlay)",
                    fontSize: "12px",
                  }}
                />
                <ReferenceLine y={450} stroke="var(--critical)" strokeDasharray="4 3" />
                <Line type="monotone" dataKey="units" stroke="var(--ink)" dot={false} strokeWidth={1.75} />
                <Line type="monotone" dataKey="cusum" stroke="var(--critical)" dot={false} strokeWidth={1.75} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Impact Simulator */}
        <Card label="3-Year Impact Comparison">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="type-h3">3-Year Impact Comparison (Baseline vs MedSurge)</h2>
            <span className="type-small">Cohort: {data.impactComparison.cohortSize} retailers</span>
          </div>
          <div className="mb-3 grid grid-cols-3 gap-2 text-xs">
            <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2">
              <div className="type-label">Stockout Days</div>
              <div className="type-metric-sm mt-0.5">
                {data.impactComparison.baseline.stockoutDays} → {data.impactComparison.medsurge.stockoutDays}
              </div>
            </div>
            <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2">
              <div className="type-label">Expired Units</div>
              <div className="type-metric-sm mt-0.5">
                {data.impactComparison.baseline.expiredUnits} → {data.impactComparison.medsurge.expiredUnits}
              </div>
            </div>
            <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2">
              <div className="type-label">Fill Rate</div>
              <div className="type-metric-sm mt-0.5">
                {data.impactComparison.baseline.fillRatePct}% → {data.impactComparison.medsurge.fillRatePct}%
              </div>
            </div>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactChartData} barSize={24}>
                <CartesianGrid vertical={false} stroke="var(--rule-subtle)" />
                <XAxis
                  dataKey="metric"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--ink-3)", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickCount={4}
                  width={36}
                  tick={{ fill: "var(--ink-3)", fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    border: "1px solid var(--rule)",
                    borderRadius: "var(--r-md)",
                    boxShadow: "var(--shadow-overlay)",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="Baseline" fill="var(--ink-3)" radius={[2, 2, 0, 0]} />
                <Bar dataKey="MedSurge" fill="var(--ink)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Seasonality Heatmap */}
      <Card label="Seasonality Heatmap">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="type-h3">Month × Medicine Seasonality (Mean Weekly Units)</h2>
          <span className="type-small">Based on {data.cohortSize} vendors</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--rule)] bg-[var(--sunken)]">
                <th style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label text-left">
                  Medicine
                </th>
                {months.map((m) => (
                  <th
                    key={m}
                    style={{ padding: "var(--s-2)" }}
                    className="type-label text-right"
                  >
                    M{m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rule-subtle)]">
              {brands.map((b) => (
                <tr key={b} style={{ height: "34px" }}>
                  <td style={{ padding: "var(--s-2) var(--s-3)" }} className="font-semibold text-[var(--ink)]">
                    {b}
                  </td>
                  {months.map((m) => {
                    const cell = data.seasonality.find(
                      (s) => s.brand_name === b && s.month === m
                    );
                    const val = cell?.avg_units ?? 0;
                    const high = val >= 45;
                    return (
                      <td
                        key={m}
                        style={{ padding: "var(--s-2)" }}
                        className={`font-mono-fig text-right ${
                          high
                            ? "bg-[var(--warning-bg)] font-semibold text-[var(--warning)]"
                            : "text-[var(--ink-2)]"
                        }`}
                      >
                        {val}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
