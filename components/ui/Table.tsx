import React from "react";

export function DataTable({
  headers,
  children,
  caption,
}: {
  headers: { label: string; align?: "left" | "right" }[];
  children: React.ReactNode;
  caption?: string;
}) {
  return (
    <div
      style={{ borderRadius: "var(--r-lg)", boxShadow: "var(--shadow-card)" }}
      className="overflow-x-auto border border-[var(--rule-subtle)] bg-[var(--surface)]"
    >
      <table className="w-full border-collapse text-left text-xs">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="sticky top-0 z-10 bg-[var(--sunken)]">
          <tr className="border-b border-[var(--rule)]">
            {headers.map((h) => (
              <th
                key={h.label}
                scope="col"
                style={{ padding: "var(--s-2) var(--s-3)" }}
                className={`type-label ${h.align === "right" ? "text-right" : "text-left"}`}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--rule-subtle)]">{children}</tbody>
      </table>
    </div>
  );
}
