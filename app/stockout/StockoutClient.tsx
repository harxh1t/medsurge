"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Card, Badge, Chip, Button, Skeleton } from "@/components/ui/Primitives";
import { EvidenceDrawer } from "@/components/EvidenceDrawer";
import { StockoutTable } from "./components/StockoutTable";
import { ensureDemoSession } from "@/lib/security/client-session";
import type { RiskRow } from "@/lib/db/repo";
import type { StockoutDetail } from "@/lib/types/domain";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface DetailPayload {
  risk: {
    node_id: string;
    node_name: string;
    item_id: string;
    brand_name: string;
    days_of_cover: number;
    p_stockout: number;
    expected_shortfall_units: number;
    cause_code: string;
  };
  profile: {
    adi: number;
    cv2: number;
    class: string;
    chosen_method: string;
  };
  weekly: { week_start: string; units: number; censored: number }[];
  forecast: {
    horizon_week: number;
    point: number;
    lo: number;
    hi: number;
    method: string;
    backtest_mape: number;
  }[];
}

function getCoverFill(days: number): string {
  if (days <= 2) return "var(--critical-fill-max)";
  if (days <= 4) return "var(--critical-fill)";
  if (days <= 7) return "var(--warning-fill)";
  if (days <= 14) return "var(--healthy-fill)";
  return "var(--ample-fill)";
}

function getSpineColor(days: number): string {
  if (days <= 4) return "var(--critical)";
  if (days <= 7) return "var(--warning)";
  return "var(--rule)";
}

export function StockoutClient({
  viewerId,
  viewerName,
  rows,
  initialDetail = null,
}: {
  viewerId: string;
  viewerName: string;
  rows: RiskRow[];
  initialDetail?: StockoutDetail | null;
}) {
  const [filter, setFilter] = useState<"all" | "critical" | "warning" | "healthy">("all");
  const [selected, setSelected] = useState<RiskRow | null>(rows[0] ?? null);
  const [detail, setDetail] = useState<StockoutDetail | null>(initialDetail);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [drawerSubject, setDrawerSubject] = useState<string | null>(null);

  const isAnalyst = viewerId === "analyst";

  const filtered = rows.filter((r) => {
    if (filter === "critical") return r.days_of_cover <= 4;
    if (filter === "warning") return r.days_of_cover > 4 && r.days_of_cover <= 7;
    if (filter === "healthy") return r.days_of_cover > 7;
    return true;
  });

  const loadDetail = useCallback(async (row: RiskRow) => {
    setSelected(row);
    setLoadingDetail(true);
    try {
      await ensureDemoSession();
      const res = await fetch(
        `/api/risk?nodeId=${encodeURIComponent(row.node_id)}&itemId=${encodeURIComponent(row.item_id)}`
      );
      if (res.ok) {
        const json = (await res.json()) as { detail: DetailPayload };
        setDetail(json.detail);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (!initialDetail && rows[0]) {
      void loadDetail(rows[0]);
    }
  }, [initialDetail, rows, loadDetail]);

  const chartSeries = [
    ...(detail?.weekly.slice(-26).map((w) => ({
      label: w.week_start.slice(5),
      actual: w.units,
      point: null as number | null,
      lo: null as number | null,
      hi: null as number | null,
    })) ?? []),
    ...(detail?.forecast.map((f) => ({
      label: `+W${f.horizon_week}`,
      actual: null as number | null,
      point: f.point,
      lo: f.lo,
      hi: f.hi,
    })) ?? []),
  ];

  // For analyst 2D matrix: unique medicines & nodes
  const uniqueItems = isAnalyst
    ? Array.from(new Map(filtered.map((r) => [r.item_id, r.brand_name])).entries())
    : [];
  const uniqueNodes = isAnalyst
    ? Array.from(new Map(filtered.map((r) => [r.node_id, r.node_name])).entries())
    : [];
  const cellMap = isAnalyst
    ? new Map(filtered.map((r) => [`${r.item_id}::${r.node_id}`, r]))
    : new Map<string, RiskRow>();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="type-label">Core Feature 1 · /api/risk · {viewerName}</div>
          <h1 className="type-h1 mt-0.5">Predictive Stockout Intelligence</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>
            All ({rows.length})
          </Chip>
          <Chip active={filter === "critical"} onClick={() => setFilter("critical")}>
            Critical (≤4d)
          </Chip>
          <Chip active={filter === "warning"} onClick={() => setFilter("warning")}>
            Watch (5–7d)
          </Chip>
          <Chip active={filter === "healthy"} onClick={() => setFilter("healthy")}>
            Healthy (&gt;7d)
          </Chip>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left Panel: Single-Node Dense Table OR Analyst Heatmap */}
        <div className="min-w-0 lg:col-span-7">
          {!isAnalyst ? (
            <StockoutTable
              rows={filtered}
              viewerName={viewerName}
              selected={selected}
              onSelect={(r) => void loadDetail(r)}
              getCoverFill={getCoverFill}
              getSpineColor={getSpineColor}
            />
          ) : (
            /* Analyst True 2D Heatmap: 26px square cells, 2px gap, 3px radius */
            <Card label="Network Medicine by Node Heatmap">
              <div className="mb-3 flex items-center justify-between">
                <span className="type-label">
                  Medicine × Node Days of Cover ({uniqueItems.length} × {uniqueNodes.length})
                </span>
                <div className="flex items-center gap-2 text-[11px] text-[var(--ink-2)]">
                  <span>≤2d</span>
                  <span className="inline-block h-3 w-3 rounded-[var(--r-sm)] bg-[var(--critical-fill-max)]" />
                  <span>≤4d</span>
                  <span className="inline-block h-3 w-3 rounded-[var(--r-sm)] bg-[var(--critical-fill)]" />
                  <span>5–7d</span>
                  <span className="inline-block h-3 w-3 rounded-[var(--r-sm)] bg-[var(--warning-fill)]" />
                  <span>8–14d</span>
                  <span className="inline-block h-3 w-3 rounded-[var(--r-sm)] bg-[var(--healthy-fill)]" />
                  <span>&gt;14d</span>
                  <span className="inline-block h-3 w-3 rounded-[var(--r-sm)] border border-[var(--rule)] bg-[var(--ample-fill)]" />
                </div>
              </div>

              <div className="max-h-[calc(100vh-270px)] overflow-auto pt-10">
                <div className="inline-block">
                  {/* Column headers rotated -45deg */}
                  <div className="flex items-end pl-36">
                    {uniqueNodes.map(([nId, nName]) => (
                      <div
                        key={nId}
                        style={{ width: "28px" }}
                        className="relative h-8 shrink-0"
                      >
                        <span
                          title={nName}
                          className="absolute bottom-1 left-2 origin-bottom-left -rotate-45 whitespace-nowrap text-[11px] text-[var(--ink-3)]"
                        >
                          {nName.slice(0, 12)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Rows */}
                  <div className="space-y-0.5">
                    {uniqueItems.map(([iId, iName]) => (
                      <div key={iId} className="flex items-center">
                        <div
                          title={iName}
                          className="w-36 shrink-0 truncate pr-2 text-right text-[11px] text-[var(--ink-3)]"
                        >
                          {iName}
                        </div>
                        <div className="flex gap-0.5">
                          {uniqueNodes.map(([nId]) => {
                            const cell = cellMap.get(`${iId}::${nId}`);
                            if (!cell) {
                              return (
                                <div
                                  key={nId}
                                  style={{ width: "26px", height: "26px", borderRadius: "var(--r-sm)" }}
                                  className="bg-[var(--ample-fill)]"
                                />
                              );
                            }
                            const isActive =
                              selected?.node_id === cell.node_id &&
                              selected?.item_id === cell.item_id;
                            return (
                              <button
                                key={nId}
                                type="button"
                                title={`${iName} @ ${cell.node_name}: ${cell.days_of_cover}d`}
                                onClick={() => void loadDetail(cell)}
                                style={{
                                  width: "26px",
                                  height: "26px",
                                  borderRadius: "var(--r-sm)",
                                  backgroundColor: getCoverFill(cell.days_of_cover),
                                }}
                                className={`font-mono-fig flex items-center justify-center border text-[11px] text-[var(--ink)] hover:border-[var(--ink)] ${
                                  isActive ? "border-[var(--ink)]" : "border-transparent"
                                }`}
                              >
                                {Math.round(cell.days_of_cover)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Right Panel: Forecast & Diagnostics */}
        <div className="space-y-4 lg:col-span-5">
          {selected && (
            <Card
              label="Stockout forecast detail"
              spine={
                selected.days_of_cover <= 4
                  ? "critical"
                  : selected.days_of_cover <= 7
                    ? "warning"
                    : "healthy"
              }
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="type-h3">
                    {selected.brand_name} · {selected.node_name}
                  </h2>
                  <p className="type-small mt-0.5">
                    {selected.salt_composition} · Criticality {selected.criticality} · On hand{" "}
                    <span className="font-mono-fig text-[var(--ink)]">{selected.on_hand}</span> units
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setDrawerSubject(`${selected.node_id}::${selected.item_id}`)}
                >
                  Open Decision Brief
                </Button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div
                  style={{ backgroundColor: getCoverFill(selected.days_of_cover) }}
                  className="border border-[var(--rule)] p-2.5"
                >
                  <div className="type-label">Cover</div>
                  <div className="type-metric-sm mt-1">{selected.days_of_cover}d</div>
                </div>
                <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2.5">
                  <div className="type-label">P(Stockout)</div>
                  <div className="type-metric-sm mt-1">
                    {Math.round(selected.p_stockout * 100)}%
                  </div>
                </div>
                <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2.5">
                  <div className="type-label">Class</div>
                  <div className="mt-1 text-sm font-semibold capitalize text-[var(--ink)]">
                    {detail?.profile?.class ?? "—"}
                  </div>
                </div>
                <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2.5">
                  <div className="type-label">MAPE</div>
                  <div className="type-metric-sm mt-1">
                    {detail?.forecast?.[0]?.backtest_mape ?? "—"}%
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="type-small">Weekly units (26w actual + 12w forecast)</span>
                <div className="flex items-center gap-3 text-[11px] text-[var(--ink-2)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-2 bg-[var(--ink-2)]" /> Actual
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-2 border-t border-dashed border-[var(--ink)]" /> Forecast
                  </span>
                </div>
              </div>

              {loadingDetail ? (
                <Skeleton className="mt-2 h-60 w-full" />
              ) : detail ? (
                <div className="mt-2 h-60 w-full border border-[var(--rule-subtle)] bg-[var(--surface)] p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartSeries}>
                      <CartesianGrid vertical={false} stroke="var(--rule-subtle)" />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "var(--ink-3)", fontSize: 11 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tickCount={4}
                        width={32}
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
                      <Area
                        type="monotone"
                        dataKey="hi"
                        stroke="none"
                        fill="var(--ink)"
                        fillOpacity={0.08}
                      />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        stroke="var(--ink-2)"
                        dot={false}
                        strokeWidth={1.75}
                      />
                      <Line
                        type="monotone"
                        dataKey="point"
                        stroke="var(--ink)"
                        strokeDasharray="4 3"
                        dot={false}
                        strokeWidth={1.75}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="type-small mt-4 text-[var(--ink-3)]">
                  Select a row or cell to load forecast diagnostics.
                </p>
              )}

              <div className="mt-3 flex items-center justify-between text-xs text-[var(--ink-2)]">
                <span>
                  Method:{" "}
                  <strong className="text-[var(--ink)]">
                    {detail?.profile?.chosen_method ?? "holt_seasonal / croston_sba"}
                  </strong>
                </span>
                <Badge level="warning">Cause: {selected.cause_code.replaceAll("_", " ")}</Badge>
              </div>
            </Card>
          )}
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
