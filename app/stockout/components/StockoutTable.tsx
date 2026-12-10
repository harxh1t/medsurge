"use client";

import React from "react";
import { Badge } from "@/components/ui/Primitives";
import type { RiskRow } from "@/lib/db/repo";

export function StockoutTable({
  rows,
  viewerName,
  selected,
  onSelect,
  getCoverFill,
  getSpineColor,
}: {
  rows: RiskRow[];
  viewerName: string;
  selected: RiskRow | null;
  onSelect: (row: RiskRow) => void;
  getCoverFill: (days: number) => string;
  getSpineColor: (days: number) => string;
}) {
  return (
    <div
      style={{ borderRadius: "var(--r-lg)" }}
      className="max-h-[calc(100vh-220px)] overflow-auto border border-[var(--rule)] bg-[var(--surface)]"
    >
      {rows.length === 0 ? (
        <p style={{ padding: "var(--s-4)" }} className="type-small text-[var(--ink-3)]">
          No medicines match this risk filter for {viewerName}.
        </p>
      ) : (
        <table className="w-full border-collapse text-left text-xs">
          <caption className="sr-only">Medicine stockout risk table for {viewerName}</caption>
          <thead className="sticky top-0 z-10 bg-[var(--sunken)]">
            <tr className="border-b border-[var(--rule)]">
              <th scope="col" className="w-1 p-0" aria-label="Risk spine" />
              <th scope="col" style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label">
                Medicine
              </th>
              <th scope="col" style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label">
                Salt
              </th>
              <th scope="col" style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label">
                Crit
              </th>
              <th scope="col" style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label text-right">
                On hand
              </th>
              <th scope="col" style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label text-right">
                Cover
              </th>
              <th scope="col" style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label text-right">
                P(stockout)
              </th>
              <th scope="col" style={{ padding: "var(--s-2) var(--s-3)" }} className="type-label">
                Cause
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule-subtle)]">
            {rows.map((r) => {
              const isActive =
                selected?.node_id === r.node_id && selected?.item_id === r.item_id;
              const spine = getSpineColor(r.days_of_cover);
              const coverBg = getCoverFill(r.days_of_cover);
              const rowRisk =
                r.days_of_cover <= 4
                  ? "critical"
                  : r.days_of_cover <= 7
                    ? "warning"
                    : "neutral";

              return (
                <tr
                  key={`${r.node_id}::${r.item_id}`}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isActive}
                  onClick={() => onSelect(r)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(r);
                    }
                  }}
                  style={{ height: "34px" }}
                  className={`cursor-pointer transition-colors ${
                    isActive ? "bg-[var(--active)]" : "hover:bg-[var(--hover)]"
                  }`}
                >
                  <td style={{ width: "3px", backgroundColor: spine }} className="p-0" />
                  <td
                    style={{ padding: "var(--s-2) var(--s-3)" }}
                    className="font-semibold text-[var(--ink)] whitespace-nowrap"
                  >
                    {r.brand_name}
                  </td>
                  <td
                    style={{ padding: "var(--s-2) var(--s-3)" }}
                    className="max-w-[140px] truncate text-[var(--ink-2)]"
                  >
                    {r.salt_composition}
                  </td>
                  <td style={{ padding: "var(--s-2) var(--s-3)" }}>
                    <Badge level={rowRisk}>{r.criticality}</Badge>
                  </td>
                  <td
                    style={{ padding: "var(--s-2) var(--s-3)" }}
                    className="font-mono-fig text-right text-[var(--ink)]"
                  >
                    {r.on_hand}
                  </td>
                  <td
                    style={{ padding: "var(--s-2) var(--s-3)", backgroundColor: coverBg }}
                    className="font-mono-fig text-right font-medium text-[var(--ink)]"
                  >
                    {r.days_of_cover}d
                  </td>
                  <td
                    style={{ padding: "var(--s-2) var(--s-3)" }}
                    className="font-mono-fig text-right text-[var(--ink)]"
                  >
                    {Math.round(r.p_stockout * 100)}%
                  </td>
                  <td
                    style={{ padding: "var(--s-2) var(--s-3)" }}
                    className="text-[var(--ink-2)] whitespace-nowrap"
                  >
                    {r.cause_code.replaceAll("_", " ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
