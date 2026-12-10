"use client";

import React, { useEffect, useState } from "react";
import { Drawer } from "./ui/Drawer";
import { Badge, Skeleton } from "./ui/Primitives";
import { ensureDemoSession } from "@/lib/security/client-session";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface DecisionBriefResponse {
  subjectType: string;
  subjectId: string;
  brief: {
    recommendedAction: string;
    actionSource: "cache" | "gemini" | "template";
    rejectedAlternative: string;
    conclusion: string;
    whyMayOccur: {
      summary: string;
      source: "cache" | "gemini" | "template";
      causeCode: string;
      reasons: string[];
    };
    affectedFacilities?: {
      sharedSupplierNodes: { nodeId: string; name: string; area: string }[];
      cannotCoverLateralNodes: { nodeId: string; name: string; area: string }[];
      areasServed: string[];
    };
    proof: {
      method: string;
      demandClass: string;
      backtestMape: number;
      onHand: number;
      rop: number;
      weeklySeries: { week_start: string; units: number }[];
      forecastSeries: { horizon_week: number; point: number; lo: number; hi: number }[];
    };
    counterfactual: {
      baseStock: number;
      baseDailyMean: number;
      residuals: number[];
      leadSamples: number[];
      baseProb: number;
      baseDaysOfCover: number;
    };
  };
}

const briefCache = new Map<string, DecisionBriefResponse>();

export function EvidenceDrawer({
  open,
  onClose,
  subjectId,
  title = "AI Decision Intelligence Brief",
}: {
  open: boolean;
  onClose: () => void;
  subjectId: string | null;
  title?: string;
}) {
  const [data, setData] = useState<DecisionBriefResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [demandDeltaPct, setDemandDeltaPct] = useState(0);
  const [leadDeltaDays, setLeadDeltaDays] = useState(0);
  const [simResult, setSimResult] = useState<{
    pStockout: number;
    medianDaysOfCover: number;
  } | null>(null);

  useEffect(() => {
    if (!open || !subjectId) return;
    setDemandDeltaPct(0);
    setLeadDeltaDays(0);
    setSimResult(null);

    const cached = briefCache.get(subjectId);
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }

    setLoading(true);
    let active = true;
    ensureDemoSession()
      .then(() => fetch(`/api/decision?type=risk&id=${encodeURIComponent(subjectId)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((json: DecisionBriefResponse | null) => {
        if (!active) return;
        if (json) briefCache.set(subjectId, json);
        setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, subjectId]);

  const runWhatIf = async (nextDemandPct: number, nextLeadDays: number) => {
    setDemandDeltaPct(nextDemandPct);
    setLeadDeltaDays(nextLeadDays);
    if (!data) return;
    await ensureDemoSession();
    const cf = data.brief.counterfactual;
    const res = await fetch("/api/simulate-whatif", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stock: cf.baseStock,
        dailyMean: cf.baseDailyMean,
        residuals: cf.residuals,
        leadSamples: cf.leadSamples,
        demandDeltaPct: nextDemandPct,
        leadDeltaDays: nextLeadDays,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        pStockout: number;
        medianDaysOfCover: number;
      };
      setSimResult(json);
    }
  };

  const chartData =
    data?.brief.proof.weeklySeries.slice(-16).map((w) => ({
      label: w.week_start.slice(5),
      actual: w.units,
    })) ?? [];

  const liveProb = simResult
    ? Math.round(simResult.pStockout * 100)
    : Math.round((data?.brief.counterfactual.baseProb ?? 0) * 100);
  const liveDays = simResult
    ? simResult.medianDaysOfCover
    : data?.brief.counterfactual.baseDaysOfCover ?? 0;

  return (
    <Drawer open={open} onClose={onClose} title={title} subtitle={subjectId ?? undefined}>
      {loading && (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {!loading && !data && (
        <p className="type-small">
          No decision brief found for this selection within your node scope.
        </p>
      )}

      {!loading && data && (
        <div className="divide-y divide-[var(--rule-subtle)] text-xs">
          {/* 1. Recommended Action */}
          <section
            style={{ borderRadius: "var(--r-md)", padding: "var(--s-3)" }}
            className="mb-4 border border-[var(--rule)] bg-[var(--sunken)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="type-label">1. Recommended Action</h3>
              <Badge level="neutral">AI: {data.brief.actionSource}</Badge>
            </div>
            <p className="mt-2 text-sm font-semibold text-[var(--ink)]">
              {data.brief.recommendedAction}
            </p>
            <p className="mt-2 text-xs text-[var(--ink-2)]">
              <span className="font-semibold text-[var(--ink)]">Alternative rejected: </span>
              {data.brief.rejectedAlternative}
            </p>
          </section>

          {/* 2. Conclusion */}
          <section style={{ paddingBlock: "var(--s-4)" }}>
            <h3 className="type-label">2. Conclusion</h3>
            <p className="type-metric-sm mt-1.5">{data.brief.conclusion}</p>
          </section>

          {/* 3. Why it may occur */}
          <section style={{ paddingBlock: "var(--s-4)" }} className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="type-label">3. Why It May Occur</h3>
              <Badge level="warning">
                {data.brief.whyMayOccur.causeCode.replaceAll("_", " ")}
              </Badge>
            </div>
            <p className="type-body">{data.brief.whyMayOccur.summary}</p>
            <ul className="list-disc space-y-1 pl-4 text-[var(--ink)]">
              {data.brief.whyMayOccur.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>

          {/* 4. Which facilities are affected */}
          <section style={{ paddingBlock: "var(--s-4)" }} className="space-y-1.5">
            <h3 className="type-label">4. Which Facilities Are Affected</h3>
            <div>
              <span className="text-[var(--ink-2)]">Areas served: </span>
              <span className="font-medium text-[var(--ink)]">
                {data.brief.affectedFacilities?.areasServed.join(", ") || "Local catchment"}
              </span>
            </div>
            <div>
              <span className="text-[var(--ink-2)]">Sharing delayed supplier: </span>
              <span className="font-medium text-[var(--ink)]">
                {data.brief.affectedFacilities?.sharedSupplierNodes.length
                  ? data.brief.affectedFacilities.sharedSupplierNodes
                      .map((n) => `${n.name} (${n.area})`)
                      .join(", ")
                  : "None"}
              </span>
            </div>
            <div>
              <span className="text-[var(--ink-2)]">Peers unable to cover lateral request: </span>
              <span className="font-medium text-[var(--ink)]">
                {data.brief.affectedFacilities?.cannotCoverLateralNodes.length
                  ? data.brief.affectedFacilities.cannotCoverLateralNodes
                      .map((n) => n.name)
                      .join(", ")
                  : "None"}
              </span>
            </div>
          </section>

          {/* 5. The Proof */}
          <section style={{ paddingBlock: "var(--s-4)" }} className="space-y-3">
            <h3 className="type-label">5. Proof &amp; Forecast Diagnostics</h3>
            <div className="grid grid-cols-3 gap-2">
              <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2">
                <div className="type-label">Demand Class</div>
                <div className="mt-0.5 font-semibold capitalize text-[var(--ink)]">
                  {data.brief.proof.demandClass}
                </div>
              </div>
              <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2">
                <div className="type-label">Method</div>
                <div className="mt-0.5 font-semibold text-[var(--ink)]">
                  {data.brief.proof.method}
                </div>
              </div>
              <div className="border border-[var(--rule)] bg-[var(--sunken)] p-2">
                <div className="type-label">Backtest MAPE</div>
                <div className="type-metric-sm mt-0.5">{data.brief.proof.backtestMape}%</div>
              </div>
            </div>

            {chartData.length > 0 && (
              <div className="h-36 w-full border border-[var(--rule)] bg-[var(--surface)] p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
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
                      width={28}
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
                      dataKey="actual"
                      stroke="var(--ink)"
                      strokeWidth={1.75}
                      fill="var(--ink)"
                      fillOpacity={0.06}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* 6. Counterfactual What-If Slider */}
          <section style={{ paddingTop: "var(--s-4)" }} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="type-label">6. Counterfactual What-If</h3>
              <span className="type-metric-sm">
                {liveProb}% · {liveDays}d
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <label htmlFor="whatif-demand">Demand change</label>
                <span className="font-mono-fig">
                  {demandDeltaPct >= 0 ? `+${demandDeltaPct}%` : `${demandDeltaPct}%`}
                </span>
              </div>
              <input
                id="whatif-demand"
                type="range"
                min={-30}
                max={50}
                step={5}
                value={demandDeltaPct}
                onChange={(e) => runWhatIf(Number(e.target.value), leadDeltaDays)}
                className="w-full accent-[var(--ink)]"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <label htmlFor="whatif-lead">Lead-time delta (days)</label>
                <span className="font-mono-fig">
                  {leadDeltaDays >= 0 ? `+${leadDeltaDays}d` : `${leadDeltaDays}d`}
                </span>
              </div>
              <input
                id="whatif-lead"
                type="range"
                min={-3}
                max={7}
                step={1}
                value={leadDeltaDays}
                onChange={(e) => runWhatIf(demandDeltaPct, Number(e.target.value))}
                className="w-full accent-[var(--ink)]"
              />
            </div>
          </section>
        </div>
      )}
    </Drawer>
  );
}
