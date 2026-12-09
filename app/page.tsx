import Link from "next/link";
import { DataTable } from "@/components/ui/Table";
import { LandingEffects } from "./LandingEffects";
import { LandingShowcase } from "./LandingShowcase";

const CORE_FEATURES = [
  {
    name: "Predictive Stockout Intelligence",
    route: "/stockout",
    endpoint: "/api/risk",
    summary:
      "Censoring-corrected Holt seasonal decomposition and Croston-SBA forecasts with 2,000-trial Monte Carlo stockout probabilities.",
  },
  {
    name: "Medicine Expiry Intelligence",
    route: "/expiry",
    endpoint: "/api/expiry",
    summary:
      "60-day batch timeline ranking sell-through probability and recommending FEFO sell-first, transfer, discount, or return.",
  },
  {
    name: "Smart Resource Redistribution",
    route: "/transfers",
    endpoint: "/api/transfers",
    summary:
      "Constraint-checked greedy matcher moving surplus to predicted shortages without breaching donor ROP, with refusals shown.",
  },
  {
    name: "Intelligent Procurement Planning",
    route: "/procurement",
    endpoint: "/api/procurement",
    summary:
      "VEN service-level base-stock orders capped at expiry consumption, showing transfer-versus-purchase split upfront.",
  },
  {
    name: "AI Decision Intelligence",
    route: "/command-center",
    endpoint: "/api/decision",
    summary:
      "Six-part Decision Brief on every number: recommended action, rejected alternative, cause, affected facilities, proof, and what-if slider.",
  },
];

const FLOW_STEPS = [
  {
    step: "01",
    title: "Correct censored history and classify demand",
    detail:
      "Impute stockout-zero weeks and route each node-item series via ADI / CV² to Holt seasonal decomposition or Croston-SBA.",
  },
  {
    step: "02",
    title: "Simulate stockout and expiry risk over empirical lead times",
    detail:
      "Bootstrap residuals across 2,000 Monte Carlo trials to compute P(stockout), median days of cover, and batch sell-through probability.",
  },
  {
    step: "03",
    title: "Match surplus to predicted shortage under hard constraints",
    detail:
      "Enforce donor ROP headroom, 40 km radius, cold-chain parity, FEFO batching, and benefit-vs-cost gates before proposing transfers.",
  },
  {
    step: "04",
    title: "Freeze emergency stock atomically and phrase facts safely",
    detail:
      "BEGIN IMMEDIATE transactions prevent double-allocation; Gemini phrases only verified JSON fact blocks with zero invented numbers.",
  },
];

export default function LandingPage() {
  return (
    <div style={{ paddingBottom: "var(--s-16)" }}>
      <LandingEffects />

      {/* 1. Linear-style Editorial Hero (Stitch Linear Light Edition) */}
      <section
        style={{ paddingTop: "var(--s-12)", paddingBottom: "var(--s-8)" }}
        className="mx-auto flex max-w-3xl flex-col items-center space-y-5 text-center"
      >
        <Link
          prefetch
          href="/command-center"
          className="inline-flex items-center gap-2 rounded-[var(--r-pill)] border border-[var(--rule-subtle)] bg-[var(--sunken)] px-3 py-1 text-xs font-medium text-[var(--ink-2)] transition-colors hover:text-[var(--ink)]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--healthy)]" aria-hidden="true" />
          <span>Bangalore 5-Tier Pharmacy Supply Decision Layer</span>
          <span className="font-mono-fig text-[11px]">→</span>
        </Link>

        <h1 className="type-display">
          MedSurge is a purpose-built system for stopping medicine stockouts.
        </h1>

        <p className="type-body mx-auto max-w-2xl text-center">
          The medicine usually exists — it is just invisible, unpredicted, and unmoved. Built for pharmacists and supply managers to forecast risk, prevent expiry waste, and execute lateral transfers.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            prefetch
            href="/command-center"
            style={{ borderRadius: "var(--r-md)" }}
            className="inline-flex h-10 items-center bg-[var(--ink)] px-5 text-sm font-semibold text-white shadow-[var(--shadow-card)] transition-opacity hover:opacity-90"
          >
            Open Command Center
          </Link>
          <Link
            prefetch
            href="/emergency"
            style={{ borderRadius: "var(--r-md)" }}
            className="inline-flex h-10 items-center gap-2 border border-[var(--rule)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] shadow-[var(--shadow-card)] transition-colors hover:bg-[var(--sunken)]"
          >
            <span>Emergency Search &amp; Holds</span>
            <span className="font-mono-fig text-xs text-[var(--critical)]">→</span>
          </Link>
        </div>
      </section>

      {/* 2. Linear-style Perspective Workspace Drawing (Light Mode) */}
      <section
        aria-label="Workspace preview"
        style={{ padding: "var(--s-6)", borderRadius: "var(--r-lg)" }}
        className="relative mb-12 overflow-hidden border border-[var(--rule-subtle)] bg-[var(--sunken)]"
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
          viewBox="0 0 1100 420"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line x1="0" y1="70" x2="1100" y2="70" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="0" y1="140" x2="1100" y2="140" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="0" y1="210" x2="1100" y2="210" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="0" y1="280" x2="1100" y2="280" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="0" y1="350" x2="1100" y2="350" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="220" y1="0" x2="220" y2="420" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="440" y1="0" x2="440" y2="420" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="660" y1="0" x2="660" y2="420" stroke="#E0E0DE" strokeWidth="1" />
          <line x1="880" y1="0" x2="880" y2="420" stroke="#E0E0DE" strokeWidth="1" />
        </svg>

        <div
          style={{ borderRadius: "var(--r-lg)", boxShadow: "var(--shadow-window)" }}
          className="relative grid grid-cols-1 overflow-hidden border border-[var(--rule)] bg-[var(--surface)] lg:grid-cols-12"
        >
          {/* Mini Left Sidebar */}
          <div
            style={{ padding: "var(--s-4)" }}
            className="hidden space-y-4 border-r border-[var(--rule-subtle)] bg-[var(--sunken)] lg:col-span-3 lg:block"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ink)]">BLR-Network</span>
              <span className="font-mono-fig rounded-[var(--r-sm)] border border-[var(--rule-subtle)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] text-[var(--ink-3)]">
                33
              </span>
            </div>
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between rounded-[var(--r-sm)] border border-[var(--rule-subtle)] bg-[var(--surface)] px-2.5 py-1.5 font-semibold text-[var(--ink)]">
                <span>Act Now Queue</span>
                <span className="font-mono-fig text-[var(--critical)]">4</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[var(--ink-2)]">
                <span>Stockout Matrix</span>
                <span className="font-mono-fig">60</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[var(--ink-2)]">
                <span>Expiry Timeline</span>
                <span className="font-mono-fig">11</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[var(--ink-2)]">
                <span>Transfer Arcs</span>
                <span className="font-mono-fig">7</span>
              </div>
            </div>
          </div>

          {/* Center Command Bar + Issue Rows */}
          <div style={{ padding: "var(--s-6)" }} className="space-y-4 lg:col-span-9">
            <div
              style={{ padding: "var(--s-3)", borderRadius: "var(--r-md)" }}
              className="flex flex-wrap items-center justify-between gap-2 border border-[var(--rule)] bg-[var(--paper)] text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono-fig rounded-[var(--r-sm)] border border-[var(--rule-subtle)] bg-[var(--sunken)] px-1.5 py-0.5 text-[11px] text-[var(--ink-3)]">
                  ⌘K
                </span>
                <span className="text-[var(--ink)]">Which vital medicines run out within 7 days?</span>
              </div>
              <code className="font-mono-fig rounded-[var(--r-sm)] bg-[var(--sunken)] px-2 py-0.5 text-[11px] text-[var(--ink-2)]">
                {`{"criticality":"V","horizon":7}`}
              </code>
            </div>

            <div className="divide-y divide-[var(--rule-subtle)] overflow-hidden rounded-[var(--r-md)] border border-[var(--rule-subtle)]">
              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--critical)" }}
                className="flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[var(--sunken)]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--critical)]" aria-hidden="true" />
                  <span className="font-mono-fig text-[11px] text-[var(--ink-3)]">MED-104</span>
                  <span className="font-semibold text-[var(--ink)]">Human Mixtard 40IU · Hebbal Hospital Pharmacy</span>
                </div>
                <div className="flex items-center gap-4 font-mono-fig text-[11px]">
                  <span className="text-[var(--critical)]">4.0d cover</span>
                  <span className="text-[var(--ink-2)]">82% P(out)</span>
                  <Link prefetch href="/command-center" className="rounded-[var(--r-sm)] border border-[var(--rule-subtle)] bg-[var(--sunken)] px-2 py-1 text-[var(--ink)] hover:bg-[var(--hover)]">
                    Transfer 30u
                  </Link>
                </div>
              </div>

              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--critical)" }}
                className="flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[var(--sunken)]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--critical)]" aria-hidden="true" />
                  <span className="font-mono-fig text-[11px] text-[var(--ink-3)]">MED-208</span>
                  <span className="font-semibold text-[var(--ink)]">Medicine X · Facility A (Worked Example)</span>
                </div>
                <div className="flex items-center gap-4 font-mono-fig text-[11px]">
                  <span className="text-[var(--critical)]">4.0d cover</span>
                  <span className="text-[var(--ink-2)]">88% P(out)</span>
                  <Link prefetch href="/transfers" className="rounded-[var(--r-sm)] border border-[var(--rule-subtle)] bg-[var(--sunken)] px-2 py-1 text-[var(--ink)] hover:bg-[var(--hover)]">
                    Fac B → Fac A
                  </Link>
                </div>
              </div>

              <div
                style={{ padding: "var(--s-3) var(--s-4)", borderLeft: "3px solid var(--warning)" }}
                className="flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[var(--sunken)]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--warning)]" aria-hidden="true" />
                  <span className="font-mono-fig text-[11px] text-[var(--ink-3)]">EXP-409</span>
                  <span className="font-semibold text-[var(--ink)]">Azithromycin 500mg · Central Belt Wholesaler 1</span>
                </div>
                <div className="flex items-center gap-4 font-mono-fig text-[11px]">
                  <span className="text-[var(--warning)]">38d expiry</span>
                  <span className="text-[var(--ink-2)]">P(sell) 31%</span>
                  <Link prefetch href="/expiry" className="rounded-[var(--r-sm)] border border-[var(--rule-subtle)] bg-[var(--sunken)] px-2 py-1 text-[var(--ink)] hover:bg-[var(--hover)]">
                    Redistribute
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Linear-style 2x2 Bento Grid with Bespoke Vector Drawings */}
      <section className="reveal-section mb-12 space-y-6">
        <div className="mx-auto max-w-xl space-y-2 text-center">
          <h2 className="type-h1">Made for modern pharmacy operations.</h2>
          <p className="type-body mx-auto">
            Every number is computed by closed-form statistical and optimization pipelines before an explanation is ever phrased.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Vector Card 1: Isometric 5-Tier Supply Layers */}
          <article
            style={{ borderRadius: "var(--r-lg)", padding: "var(--s-6)", boxShadow: "var(--shadow-card)" }}
            className="flex flex-col justify-between gap-6 border border-[var(--rule-subtle)] bg-[var(--surface)]"
          >
            <div className="flex h-60 items-center justify-center overflow-hidden rounded-[var(--r-md)] border border-[var(--rule-subtle)] bg-[var(--sunken)] p-3">
              <svg viewBox="0 0 440 220" className="h-full w-full" role="img" aria-label="Isometric 5-tier supply chain vector illustration">
                <defs>
                  <pattern id="vecGrid1" width="16" height="16" patternUnits="userSpaceOnUse">
                    <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#EBEBEA" strokeWidth="0.75" />
                  </pattern>
                  <marker id="arrowInk" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#111111" />
                  </marker>
                </defs>
                <rect width="440" height="220" fill="url(#vecGrid1)" />
                <g transform="translate(0, 12)">
                  <polygon points="175,130 285,158 175,186 65,158" fill="#E5E5E3" />
                  <polygon points="65,152 175,180 175,186 65,158" fill="#D4D4D1" stroke="#111111" strokeWidth="1" />
                  <polygon points="285,152 175,180 175,186 285,158" fill="#EBEBEA" stroke="#111111" strokeWidth="1" />
                  <polygon points="175,124 285,152 175,180 65,152" fill="#FFFFFF" stroke="#111111" strokeWidth="1.4" />
                  <g transform="translate(128, 146)">
                    <polygon points="0,-6 10,-2 0,2 -10,-2" fill="#FEE4E2" stroke="#D92D20" strokeWidth="1" />
                    <polygon points="-10,-2 0,2 0,9 -10,5" fill="#FECDCA" stroke="#D92D20" strokeWidth="1" />
                    <polygon points="10,-2 0,2 0,9 10,5" fill="#FFFFFF" stroke="#D92D20" strokeWidth="1" />
                  </g>
                  <g transform="translate(222, 146)">
                    <polygon points="0,-6 10,-2 0,2 -10,-2" fill="#D1FADF" stroke="#067647" strokeWidth="1" />
                    <polygon points="-10,-2 0,2 0,9 -10,5" fill="#ABEFC6" stroke="#067647" strokeWidth="1" />
                    <polygon points="10,-2 0,2 0,9 10,5" fill="#FFFFFF" stroke="#067647" strokeWidth="1" />
                  </g>
                  <path d="M 212 142 C 190 124, 160 124, 140 140" fill="none" stroke="#111111" strokeWidth="1.8" markerEnd="url(#arrowInk)" />
                  <rect x="160" y="121" width="32" height="13" rx="3" fill="#111111" />
                  <text x="176" y="130" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="7.5" fontWeight="500">+30u</text>
                </g>
                <g>
                  <polygon points="65,116 175,144 175,149 65,121" fill="#EBEBEA" stroke="#9B9A97" strokeWidth="0.9" />
                  <polygon points="285,116 175,144 175,149 285,121" fill="#F7F7F5" stroke="#9B9A97" strokeWidth="0.9" />
                  <polygon points="175,88 285,116 175,144 65,116" fill="#FFFFFF" fillOpacity="0.92" stroke="#9B9A97" strokeWidth="1" />
                </g>
                <g>
                  <polygon points="65,80 175,108 175,113 65,85" fill="#EBEBEA" stroke="#9B9A97" strokeWidth="0.9" />
                  <polygon points="285,80 175,108 175,113 285,85" fill="#F7F7F5" stroke="#9B9A97" strokeWidth="0.9" />
                  <polygon points="175,52 285,80 175,108 65,80" fill="#FFFFFF" fillOpacity="0.92" stroke="#9B9A97" strokeWidth="1" />
                </g>
                <g>
                  <polygon points="65,44 175,72 175,77 65,49" fill="#EBEBEA" stroke="#9B9A97" strokeWidth="0.9" />
                  <polygon points="285,44 175,72 175,77 285,49" fill="#F7F7F5" stroke="#9B9A97" strokeWidth="0.9" />
                  <polygon points="175,16 285,44 175,72 65,44" fill="#FFFFFF" stroke="#5F5E5B" strokeWidth="1.1" />
                  <path d="M 162 45 L 162 36 L 170 41 L 170 36 L 178 41 L 178 36 L 188 41 L 188 47 Z" fill="#F7F7F5" stroke="#111111" strokeWidth="1" />
                </g>
                <line x1="128" y1="44" x2="128" y2="148" stroke="#9B9A97" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="222" y1="80" x2="222" y2="148" stroke="#067647" strokeWidth="1.5" />
                <circle cx="222" cy="80" r="2.8" fill="#067647" />
                <circle cx="128" cy="44" r="2.5" fill="#5F5E5B" />
                <line x1="285" y1="44" x2="312" y2="44" stroke="#E0E0DE" strokeWidth="1" />
                <text x="318" y="47" fill="#6E6D6A" fontFamily="monospace" fontSize="9">FACTORY / CNF</text>
                <line x1="285" y1="80" x2="312" y2="80" stroke="#E0E0DE" strokeWidth="1" />
                <text x="318" y="83" fill="#6E6D6A" fontFamily="monospace" fontSize="9">STOCKIST</text>
                <line x1="285" y1="116" x2="312" y2="116" stroke="#E0E0DE" strokeWidth="1" />
                <text x="318" y="119" fill="#6E6D6A" fontFamily="monospace" fontSize="9">WHOLESALER</text>
                <line x1="285" y1="164" x2="312" y2="164" stroke="#111111" strokeWidth="1" />
                <text x="318" y="167" fill="#111111" fontFamily="monospace" fontSize="9" fontWeight="500">PHARMACY (20)</text>
              </svg>
            </div>
            <div className="text-center">
              <h3 className="type-h2">Five-tier network visibility</h3>
              <p className="type-body mx-auto mt-1">
                Links 33 Bangalore nodes across Factories, CNFs, Stockists, Wholesalers, and Hospital Pharmacies without exposing vendor margins.
              </p>
            </div>
          </article>

          {/* Vector Card 2: Croston-SBA & Monte Carlo Confidence Curve */}
          <article
            style={{ borderRadius: "var(--r-lg)", padding: "var(--s-6)", boxShadow: "var(--shadow-card)" }}
            className="flex flex-col justify-between gap-6 border border-[var(--rule-subtle)] bg-[var(--surface)]"
          >
            <div className="flex h-60 items-center justify-center overflow-hidden rounded-[var(--r-md)] border border-[var(--rule-subtle)] bg-[var(--sunken)] p-3">
              <svg viewBox="0 0 440 220" className="h-full w-full" role="img" aria-label="Forecast velocity and Monte Carlo confidence cone vector illustration">
                <defs>
                  <linearGradient id="areaHistory" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#111111" stopOpacity="0.10" />
                    <stop offset="100%" stopColor="#111111" stopOpacity="0.00" />
                  </linearGradient>
                  <linearGradient id="coneOuter" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#111111" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#111111" stopOpacity="0.04" />
                  </linearGradient>
                </defs>
                <rect x="28" y="24" width="384" height="162" rx="6" fill="#FFFFFF" stroke="#EBEBEA" strokeWidth="1" />
                <line x1="28" y1="64" x2="412" y2="64" stroke="#F7F7F5" strokeWidth="1" />
                <line x1="28" y1="104" x2="412" y2="104" stroke="#F7F7F5" strokeWidth="1" />
                <line x1="28" y1="144" x2="412" y2="144" stroke="#F7F7F5" strokeWidth="1" />
                <rect x="29" y="144" width="382" height="41" rx="4" fill="#FEF3F2" fillOpacity="0.65" />
                <line x1="28" y1="144" x2="412" y2="144" stroke="#D92D20" strokeWidth="1.2" strokeDasharray="4 3" />
                <line x1="224" y1="24" x2="224" y2="186" stroke="#E0E0DE" strokeWidth="1" strokeDasharray="3 3" />
                <path d="M 44 156 C 74 148, 96 128, 124 134 C 154 140, 184 108, 224 102 L 224 185 L 44 185 Z" fill="url(#areaHistory)" />
                <path d="M 224 102 C 280 86, 340 60, 396 48 L 396 138 C 340 130, 280 116, 224 102 Z" fill="url(#coneOuter)" />
                <path d="M 224 102 C 280 94, 340 78, 396 72 L 396 114 C 340 110, 280 106, 224 102 Z" fill="#111111" fillOpacity="0.09" />
                <path d="M 44 156 C 74 148, 96 128, 124 134 C 154 140, 184 108, 224 102" fill="none" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M 224 102 C 280 96, 340 93, 396 92" fill="none" stroke="#111111" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />
                <circle cx="80" cy="140" r="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" />
                <circle cx="124" cy="134" r="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" />
                <circle cx="176" cy="116" r="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" />
                <circle cx="224" cy="102" r="9" fill="#111111" fillOpacity="0.08" />
                <circle cx="224" cy="102" r="4.5" fill="#111111" />
                <rect x="40" y="34" width="124" height="20" rx="4" fill="#F7F7F5" stroke="#E0E0DE" strokeWidth="1" />
                <text x="50" y="47" fill="#111111" fontFamily="monospace" fontSize="8.5" fontWeight="500">ADI 1.18 · CV² 0.24</text>
                <rect x="242" y="34" width="156" height="20" rx="4" fill="#FFFFFF" stroke="#E0E0DE" strokeWidth="1" />
                <text x="320" y="47" textAnchor="middle" fill="#5F5E5B" fontFamily="monospace" fontSize="8.5">2,000 MONTE CARLO TRIALS</text>
                <rect x="312" y="152" width="88" height="20" rx="4" fill="#FFFFFF" stroke="#FECDCA" strokeWidth="1" />
                <text x="356" y="165" textAnchor="middle" fill="#D92D20" fontFamily="monospace" fontSize="8.5" fontWeight="500">ROP · 99% SL</text>
              </svg>
            </div>
            <div className="text-center">
              <h3 className="type-h2">Croston-SBA &amp; Holt forecasting</h3>
              <p className="type-body mx-auto mt-1">
                Censoring-corrected demand history routed by ADI/CV² into smooth seasonal trends or intermittent burst models.
              </p>
            </div>
          </article>

          {/* Vector Card 3: Constraint-Verified Redistribution */}
          <article
            style={{ borderRadius: "var(--r-lg)", padding: "var(--s-6)", boxShadow: "var(--shadow-card)" }}
            className="flex flex-col justify-between gap-6 border border-[var(--rule-subtle)] bg-[var(--surface)]"
          >
            <div className="flex h-60 items-center justify-center overflow-hidden rounded-[var(--r-md)] border border-[var(--rule-subtle)] bg-[var(--sunken)] p-3">
              <svg viewBox="0 0 440 220" className="h-full w-full" role="img" aria-label="Constraint-verified redistribution vector illustration">
                <defs>
                  <marker id="arrowRoute" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#111111" />
                  </marker>
                </defs>
                <path d="M 85 170 Q 220 198 355 170" fill="none" stroke="#E0E0DE" strokeWidth="1.2" strokeDasharray="4 4" />
                <rect x="184" y="175" width="72" height="16" rx="8" fill="#FFFFFF" stroke="#E0E0DE" strokeWidth="1" />
                <text x="220" y="186" textAnchor="middle" fill="#6E6D6A" fontFamily="monospace" fontSize="8">11.4 KM · 2–8°C</text>
                <g transform="translate(20, 44)">
                  <rect width="124" height="106" rx="8" fill="#FFFFFF" stroke="#067647" strokeWidth="1.3" />
                  <rect x="0" y="0" width="124" height="24" rx="8" fill="#ECFDF3" />
                  <rect x="0" y="16" width="124" height="8" fill="#ECFDF3" />
                  <text x="12" y="16" fill="#067647" fontFamily="monospace" fontSize="8.5" fontWeight="500">DONOR · FAC B</text>
                  <g transform="translate(12, 36)">
                    <rect width="24" height="24" rx="4" fill="#F7F7F5" stroke="#E0E0DE" strokeWidth="1" />
                    <path d="M 7 12 H 17 M 12 7 V 17" stroke="#067647" strokeWidth="1.8" strokeLinecap="round" />
                  </g>
                  <text x="44" y="47" fill="#111111" fontSize="11.5" fontWeight="600">100u</text>
                  <text x="44" y="59" fill="#5F5E5B" fontSize="9.5">Med X</text>
                  <rect x="12" y="72" width="100" height="6" rx="3" fill="#EBEBEA" />
                  <rect x="12" y="72" width="76" height="6" rx="3" fill="#067647" />
                  <text x="12" y="94" fill="#6E6D6A" fontFamily="monospace" fontSize="8.5">38d expiry · surplus</text>
                </g>
                <g transform="translate(172, 40)">
                  <rect width="96" height="114" rx="8" fill="#FFFFFF" stroke="#111111" strokeWidth="1.4" />
                  <text x="48" y="20" textAnchor="middle" fill="#111111" fontFamily="monospace" fontSize="8.5" fontWeight="500">HARD GATES</text>
                  <line x1="12" y1="28" x2="84" y2="28" stroke="#EBEBEA" strokeWidth="1" />
                  <circle cx="20" cy="44" r="5" fill="#ECFDF3" stroke="#067647" strokeWidth="1" />
                  <path d="M 18 44 L 19.5 45.5 L 22.5 42.5" fill="none" stroke="#067647" strokeWidth="1.2" strokeLinecap="round" />
                  <text x="30" y="47" fill="#111111" fontFamily="monospace" fontSize="8.5">ROP SAFE</text>
                  <circle cx="20" cy="64" r="5" fill="#ECFDF3" stroke="#067647" strokeWidth="1" />
                  <path d="M 18 64 L 19.5 65.5 L 22.5 62.5" fill="none" stroke="#067647" strokeWidth="1.2" strokeLinecap="round" />
                  <text x="30" y="67" fill="#111111" fontFamily="monospace" fontSize="8.5">&lt; 40 KM</text>
                  <circle cx="20" cy="84" r="5" fill="#ECFDF3" stroke="#067647" strokeWidth="1" />
                  <path d="M 18 84 L 19.5 85.5 L 22.5 82.5" fill="none" stroke="#067647" strokeWidth="1.2" strokeLinecap="round" />
                  <text x="30" y="87" fill="#111111" fontFamily="monospace" fontSize="8.5">B/C 4.12</text>
                  <rect x="12" y="95" width="72" height="12" rx="3" fill="#111111" />
                  <text x="48" y="103.5" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="7.5">VERIFIED</text>
                </g>
                <g transform="translate(296, 44)">
                  <rect width="124" height="106" rx="8" fill="#FFFFFF" stroke="#D92D20" strokeWidth="1.3" />
                  <rect x="0" y="0" width="124" height="24" rx="8" fill="#FEF3F2" />
                  <rect x="0" y="16" width="124" height="8" fill="#FEF3F2" />
                  <text x="12" y="16" fill="#D92D20" fontFamily="monospace" fontSize="8.5" fontWeight="500">SHORT · FAC A</text>
                  <g transform="translate(12, 36)">
                    <rect width="24" height="24" rx="4" fill="#FEF3F2" stroke="#FECDCA" strokeWidth="1" />
                    <path d="M 12 7 L 12 13 M 12 16.5 L 12 17" stroke="#D92D20" strokeWidth="2" strokeLinecap="round" />
                  </g>
                  <text x="44" y="47" fill="#111111" fontSize="11.5" fontWeight="600">5u (4.0d)</text>
                  <text x="44" y="59" fill="#D92D20" fontSize="9.5">88% P(out)</text>
                  <rect x="12" y="72" width="100" height="6" rx="3" fill="#EBEBEA" />
                  <rect x="12" y="72" width="18" height="6" rx="3" fill="#D92D20" />
                  <text x="12" y="94" fill="#067647" fontFamily="monospace" fontSize="8.5">+30u → 4.1% risk</text>
                </g>
                <line x1="144" y1="97" x2="168" y2="97" stroke="#111111" strokeWidth="1.6" markerEnd="url(#arrowRoute)" />
                <line x1="268" y1="97" x2="292" y2="97" stroke="#111111" strokeWidth="1.6" markerEnd="url(#arrowRoute)" />
              </svg>
            </div>
            <div className="text-center">
              <h3 className="type-h2">Constraint-verified redistribution</h3>
              <p className="type-body mx-auto mt-1">
                Every proposed lateral move verifies donor ROP safety, cold-chain capability, 40 km cap, and positive economic benefit.
              </p>
            </div>
          </article>

          {/* Vector Card 4: Atomic Hold & Substitution Gate */}
          <article
            style={{ borderRadius: "var(--r-lg)", padding: "var(--s-6)", boxShadow: "var(--shadow-card)" }}
            className="flex flex-col justify-between gap-6 border border-[var(--rule-subtle)] bg-[var(--surface)]"
          >
            <div className="flex h-60 items-center justify-center overflow-hidden rounded-[var(--r-md)] border border-[var(--rule-subtle)] bg-[var(--sunken)] p-3">
              <svg viewBox="0 0 440 220" className="h-full w-full" role="img" aria-label="Atomic emergency hold and salt gate vector illustration">
                <g transform="translate(108, 110)">
                  <circle r="68" fill="#FFFFFF" stroke="#EBEBEA" strokeWidth="1" />
                  <circle r="60" fill="none" stroke="#E0E0DE" strokeWidth="3" strokeDasharray="2 7.4" />
                  <circle r="52" fill="none" stroke="#F7F7F5" strokeWidth="5" />
                  <circle r="52" fill="none" stroke="#D92D20" strokeWidth="5" strokeDasharray="245 326" strokeLinecap="round" transform="rotate(-90)" />
                  <rect x="-8" y="-32" width="16" height="12" rx="2.5" fill="#FEF3F2" stroke="#D92D20" strokeWidth="1.2" />
                  <path d="M -4 -32 V -36 A 4 4 0 0 1 4 -36 V -32" fill="none" stroke="#D92D20" strokeWidth="1.2" />
                  <text y="3" textAnchor="middle" fill="#111111" fontFamily="monospace" fontSize="18" fontWeight="500">14:48</text>
                  <text y="19" textAnchor="middle" fill="#6E6D6A" fontFamily="monospace" fontSize="8">HOLD LOCKED</text>
                </g>
                <path d="M 176 90 H 196 V 68 H 212" fill="none" stroke="#067647" strokeWidth="1.4" />
                <path d="M 176 130 H 196 V 148 H 212" fill="none" stroke="#D92D20" strokeWidth="1.4" />
                <circle cx="176" cy="90" r="3" fill="#067647" />
                <circle cx="176" cy="130" r="3" fill="#D92D20" />
                <g transform="translate(212, 38)">
                  <rect width="204" height="60" rx="8" fill="#FFFFFF" stroke="#ABEFC6" strokeWidth="1.3" />
                  <g transform="translate(14, 16)">
                    <path d="M 14 2 L 24 6 V 14 C 24 20.5 19.5 25 14 27 C 8.5 25 4 20.5 4 14 V 6 Z" fill="#ECFDF3" stroke="#067647" strokeWidth="1.2" />
                    <path d="M 10 14.5 L 13 17.5 L 18.5 11.5" fill="none" stroke="#067647" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                  <text x="50" y="27" fill="#067647" fontFamily="monospace" fontSize="9" fontWeight="500">SALT + FORM: 100% PASS</text>
                  <text x="50" y="43" fill="#111111" fontSize="11" fontWeight="600">Equirab 300 IU/ml</text>
                </g>
                <g transform="translate(212, 118)">
                  <rect width="204" height="60" rx="8" fill="#FFFFFF" stroke="#FECDCA" strokeWidth="1.3" />
                  <g transform="translate(14, 16)">
                    <circle cx="14" cy="14" r="12" fill="#FEF3F2" stroke="#D92D20" strokeWidth="1.2" />
                    <path d="M 10 10 L 18 18 M 18 10 L 10 18" stroke="#D92D20" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                  <text x="50" y="27" fill="#D92D20" fontFamily="monospace" fontSize="9" fontWeight="500">DECOY REJECTED</text>
                  <text x="50" y="43" fill="#5F5E5B" fontSize="10.5">release_type mismatch</text>
                </g>
              </svg>
            </div>
            <div className="text-center">
              <h3 className="type-h2">Commercially blind emergency holds</h3>
              <p className="type-body mx-auto mt-1">
                Lexicographic ETA ranking paired with SQLite <code className="font-mono-fig text-xs">BEGIN IMMEDIATE</code> 15-minute stock holds and deterministic salt gates.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* Problem Evidence Stat Row */}
      <section
        id="evidence"
        aria-label="Research evidence"
        className="reveal-section grid grid-cols-1 divide-y divide-[var(--rule-subtle)] border-y border-[var(--rule-subtle)] bg-[var(--surface)] md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        <div style={{ padding: "var(--s-6)" }} className="space-y-2">
          <div className="text-xs font-medium text-[var(--ink-3)]">
            Essential Medicine Availability
          </div>
          <div className="type-metric">17%–51%</div>
          <p className="type-small">
            Range across major Indian states despite e-Aushadhi operating in 18 states.{" "}
            <a
              href="https://doaj.org/article/c8ef05aa9a0345548a7031bbc24a837e"
              target="_blank"
              rel="noreferrer"
              className="prose-link"
            >
              Availability review
            </a>
          </p>
        </div>

        <div style={{ padding: "var(--s-6)" }} className="space-y-2">
          <div className="text-xs font-medium text-[var(--ink-3)]">
            Redistribution Drivers
          </div>
          <div className="type-metric">68% vs 4.5%</div>
          <p className="type-small">
            Facility transfers explained by overstock vs predicted stockouts.{" "}
            <a
              href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12333384"
              target="_blank"
              rel="noreferrer"
              className="prose-link"
            >
              Redistribution study
            </a>
          </p>
        </div>

        <div style={{ padding: "var(--s-6)" }} className="space-y-2">
          <div className="text-xs font-medium text-[var(--ink-3)]">
            Financial Columns in Schema
          </div>
          <div className="type-metric">0</div>
          <p className="type-small">
            No cost, margin, or revenue columns exist; every query scopes to viewerNodeId.{" "}
            <Link prefetch href="/trends" className="prose-link">
              View suppression rules
            </Link>
          </p>
        </div>
      </section>

      {/* Interactive 3-tab Showcase */}
      <section id="showcase" className="reveal-section section-rule space-y-5">
        <div>
          <h2 className="type-h1">Three live scenarios, one decision layer</h2>
          <p className="type-body mt-1">
            Switch between stockout prediction, lateral redistribution, and commercially blind emergency holds.
          </p>
        </div>
        <LandingShowcase />
      </section>

      {/* Core Features Table */}
      <section id="features" aria-label="Core features" className="reveal-section section-rule space-y-5">
        <div>
          <h2 className="type-h1">Five core features, routes, and endpoints</h2>
          <p className="type-body mt-1">
            Every core capability is exposed as a dedicated application route and a JSON API endpoint.
          </p>
        </div>
        <DataTable
          caption="Core features mapped to routes and JSON endpoints"
          headers={[
            { label: "Core Feature" },
            { label: "Summary" },
            { label: "Endpoint" },
            { label: "Route", align: "right" },
          ]}
        >
          {CORE_FEATURES.map((f) => (
            <tr key={f.name} className="hover:bg-[var(--hover)]">
              <td
                style={{ padding: "var(--s-3)" }}
                className="font-semibold text-[var(--ink)] whitespace-nowrap"
              >
                {f.name}
              </td>
              <td style={{ padding: "var(--s-3)" }} className="text-[var(--ink-2)]">
                {f.summary}
              </td>
              <td
                style={{ padding: "var(--s-3)" }}
                className="font-mono-fig whitespace-nowrap text-[var(--ink)]"
              >
                {f.endpoint}
              </td>
              <td
                style={{ padding: "var(--s-3)" }}
                className="text-right whitespace-nowrap"
              >
                <Link prefetch href={f.route} className="prose-link font-medium">
                  {f.route}
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      </section>

      {/* Four-Stage Decision Pipeline */}
      <section id="pipeline" aria-label="How MedSurge works" className="reveal-section section-rule space-y-5">
        <div>
          <h2 className="type-h1">Four-stage decision pipeline</h2>
          <p className="type-body mt-1">
            All forecasting, risk simulation, and constraint checks run deterministically in TypeScript; Gemini phrases only the computed fact block.
          </p>
        </div>
        <div className="divide-y divide-[var(--rule-subtle)] border-y border-[var(--rule-subtle)] bg-[var(--surface)] px-6">
          {FLOW_STEPS.map((s) => (
            <div
              key={s.step}
              style={{ padding: "var(--s-4) 0" }}
              className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:gap-6"
            >
              <span className="type-metric-sm w-10 shrink-0 text-[var(--ink-3)]">{s.step}</span>
              <div>
                <h3 className="type-h3">{s.title}</h3>
                <p className="type-body mt-1">{s.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial Footer */}
      <footer className="section-rule flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-3)]">
        <span>MedSurge · Synthetic Bangalore Prototype · Gemini AI enabled when configured</span>
        <div className="flex flex-wrap items-center gap-5">
          <Link prefetch href="/command-center" className="prose-link">Command Center</Link>
          <Link prefetch href="/procurement" className="prose-link">Procurement</Link>
          <Link prefetch href="/expiry" className="prose-link">Expiry</Link>
          <Link prefetch href="/trends" className="prose-link">Trends</Link>
          <Link href="/api/health" className="prose-link font-mono-fig">/api/health</Link>
        </div>
      </footer>
    </div>
  );
}
