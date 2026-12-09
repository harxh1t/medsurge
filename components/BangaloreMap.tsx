"use client";

import React from "react";

export interface MapNode {
  id: string;
  name: string;
  tier: string;
  area: string;
  lat: number;
  lng: number;
  min_days_cover?: number;
  max_p_stockout?: number;
}

export interface MapArc {
  id: string;
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  status: string;
}

const MIN_LAT = 12.76;
const MAX_LAT = 13.18;
const MIN_LNG = 77.46;
const MAX_LNG = 77.78;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = 36 + ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 528;
  const y = 324 - ((lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 288;
  return { x, y };
}

export function BangaloreMap({
  nodes,
  arcs = [],
  showRings = false,
  centerLat = 13.105,
  centerLng = 77.593,
  onSelectNode,
}: {
  nodes: MapNode[];
  arcs?: MapArc[];
  showRings?: boolean;
  centerLat?: number;
  centerLng?: number;
  onSelectNode?: (nodeId: string) => void;
}) {
  const center = project(centerLat, centerLng);

  return (
    <div
      style={{ borderRadius: "var(--r-lg)", padding: "var(--s-3)" }}
      className="border border-[var(--rule)] bg-[var(--surface)]"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="type-label">Bangalore Network Coordinates</span>
        <span className="type-small">Inline SVG · Offline-safe</span>
      </div>

      <div
        style={{ borderRadius: "var(--r-md)" }}
        className="overflow-hidden border border-[var(--rule-subtle)] bg-[var(--sunken)] p-1"
      >
        <svg
          viewBox="0 0 600 360"
          role="img"
          aria-label="Bangalore supply network risk map"
          className="h-auto w-full"
        >
          <title>Bangalore Supply Network Risk Map</title>

          {/* Hairline coordinate grid */}
          <g stroke="var(--rule)" strokeWidth="1">
            {[90, 180, 270].map((y) => (
              <line key={y} x1="20" y1={y} x2="580" y2={y} strokeDasharray="3 3" />
            ))}
            {[150, 300, 450].map((x) => (
              <line key={x} x1={x} y1="20" x2={x} y2="340" strokeDasharray="3 3" />
            ))}
          </g>

          {/* Optional ETA rings for Emergency mode */}
          {showRings && (
            <g fill="none" stroke="var(--ink-3)" strokeOpacity="0.35" strokeDasharray="4 4">
              <circle cx={center.x} cy={center.y} r="55" />
              <circle cx={center.x} cy={center.y} r="115" />
              <circle cx={center.x} cy={center.y} r="180" />
            </g>
          )}

          {/* Optional Transfer arcs */}
          {arcs.map((a) => {
            const p1 = project(a.fromLat, a.fromLng);
            const p2 = project(a.toLat, a.toLng);
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2 - 24;
            const stroke = a.status === "approved" ? "var(--healthy)" : "var(--ink)";
            return (
              <path
                key={a.id}
                d={`M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`}
                fill="none"
                stroke={stroke}
                strokeWidth="1.75"
                strokeDasharray={a.status === "approved" ? undefined : "4 3"}
                className="transfer-arc"
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((n) => {
            const { x, y } = project(n.lat, n.lng);
            const days = n.min_days_cover ?? 30;
            const fill =
              days <= 4
                ? "var(--critical)"
                : days <= 7
                  ? "var(--warning)"
                  : "var(--ink-2)";
            const radius = n.tier === "wholesaler" || n.tier === "stockist" ? 6 : 4.5;

            return (
              <g
                key={n.id}
                transform={`translate(${x}, ${y})`}
                onClick={() => onSelectNode?.(n.id)}
                className={onSelectNode ? "cursor-pointer" : undefined}
              >
                <circle r={radius + 4} fill={fill} fillOpacity="0.14" />
                <circle r={radius} fill={fill} stroke="var(--surface)" strokeWidth="1.5" />
                <text
                  x="8"
                  y="3"
                  fill="var(--ink-2)"
                  fontSize="9"
                  className="select-none"
                >
                  {n.area}
                </text>
                <title>{`${n.name} (${n.tier}) — Min cover: ${days}d`}</title>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-[var(--ink-2)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--critical)]" /> Critical (≤4d)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--warning)]" /> Watch (5–7d)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--ink-2)]" /> Healthy (&gt;7d)
        </span>
      </div>
    </div>
  );
}
