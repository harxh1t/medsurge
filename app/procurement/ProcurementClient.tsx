"use client";

import React, { useState } from "react";
import { KpiTile, Badge, Button } from "@/components/ui/Primitives";
import { DataTable } from "@/components/ui/Table";

interface ProcurementRow {
  node_id: string;
  node_name: string;
  item_id: string;
  brand_name: string;
  criticality: string;
  rop: number;
  order_up_to: number;
  suggested_qty: number;
  order_by_date: string;
  service_level: number;
  on_hand: number;
  lead_days: number;
  days_of_cover: number;
  cause_code: string;
  covered_by_transfer: number;
}

export function ProcurementClient({
  rows,
  coveredByTransfer,
  needsPurchase,
}: {
  rows: ProcurementRow[];
  coveredByTransfer: number;
  needsPurchase: number;
}) {
  const [orderNote, setOrderNote] = useState<{ note: string; source: string } | null>(null);

  const handleOrder = async (r: ProcurementRow) => {
    const res = await fetch("/api/procurement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nodeId: r.node_id,
        itemId: r.item_id,
        brandName: r.brand_name,
        suggestedQty: r.suggested_qty,
        orderByDate: r.order_by_date,
        rop: r.rop,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setOrderNote({ note: json.note, source: json.source });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="type-label">Core Feature 4 · /api/procurement</div>
        <h1 className="type-h1 mt-0.5">Intelligent Procurement Planning</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiTile
          label="Total Reorder Recommendations"
          value={rows.length}
          sublabel="Base-stock policy (VEN service levels)"
          risk="neutral"
        />
        <KpiTile
          label="Covered by Lateral Transfer"
          value={coveredByTransfer}
          sublabel="Redistribution before new purchase"
          risk="healthy"
        />
        <KpiTile
          label="Genuinely Needs New Purchase"
          value={needsPurchase}
          sublabel="Capped at forecast consumption before expiry"
          risk={needsPurchase > 0 ? "warning" : "healthy"}
        />
      </div>

      {orderNote && (
        <div
          role="status"
          style={{ borderRadius: "var(--r-md)", padding: "var(--s-3) var(--s-4)" }}
          className="flex flex-wrap items-center justify-between gap-2 border border-[var(--healthy-rule)] bg-[var(--healthy-bg)] text-xs"
        >
          <span className="text-[var(--healthy)]">{orderNote.note}</span>
          <Badge level="neutral">AI: {orderNote.source}</Badge>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="type-small text-[var(--ink-3)]">
          No purchase orders recommended for the current node.
        </p>
      ) : (
        <DataTable
          caption="Intelligent Procurement Recommendations"
          headers={[
            { label: "Medicine / Facility" },
            { label: "Criticality / SL" },
            { label: "On Hand / ROP", align: "right" },
            { label: "Order-Up-To", align: "right" },
            { label: "Suggested Qty", align: "right" },
            { label: "Order By" },
            { label: "Lead / Cover", align: "right" },
            { label: "Action", align: "right" },
          ]}
        >
          {rows.slice(0, 40).map((r) => {
            const spine =
              r.days_of_cover <= 4
                ? "var(--critical)"
                : r.days_of_cover <= 7
                  ? "var(--warning)"
                  : "var(--rule)";

            return (
              <tr
                key={`${r.node_id}::${r.item_id}`}
                style={{ height: "34px", borderLeft: `3px solid ${spine}` }}
                className="hover:bg-[var(--hover)]"
              >
                <td style={{ padding: "var(--s-2) var(--s-3)" }}>
                  <div className="font-semibold text-[var(--ink)]">{r.brand_name}</div>
                  <div className="text-[11px] text-[var(--ink-3)]">
                    {r.node_name} · {r.cause_code.replaceAll("_", " ")}
                  </div>
                </td>
                <td style={{ padding: "var(--s-2) var(--s-3)" }}>
                  <Badge level={r.criticality === "V" ? "critical" : "neutral"}>
                    {r.criticality} · {Math.round(r.service_level * 100)}%
                  </Badge>
                </td>
                <td style={{ padding: "var(--s-2) var(--s-3)" }} className="font-mono-fig text-right">
                  {r.on_hand} / {Math.round(r.rop)}
                </td>
                <td style={{ padding: "var(--s-2) var(--s-3)" }} className="font-mono-fig text-right">
                  {Math.round(r.order_up_to)}
                </td>
                <td
                  style={{ padding: "var(--s-2) var(--s-3)" }}
                  className="font-mono-fig text-right font-medium text-[var(--ink)]"
                >
                  {r.suggested_qty}
                  {r.covered_by_transfer > 0 && (
                    <div className="text-[10px] text-[var(--healthy)]">
                      ({r.covered_by_transfer} via transfer)
                    </div>
                  )}
                </td>
                <td style={{ padding: "var(--s-2) var(--s-3)" }} className="font-mono-fig">
                  {r.order_by_date}
                </td>
                <td style={{ padding: "var(--s-2) var(--s-3)" }} className="font-mono-fig text-right">
                  {r.lead_days}d / {r.days_of_cover}d
                </td>
                <td style={{ padding: "var(--s-2) var(--s-3)" }} className="text-right">
                  <Button size="sm" onClick={() => handleOrder(r)}>
                    Order Now
                  </Button>
                </td>
              </tr>
            );
          })}
        </DataTable>
      )}
    </div>
  );
}
