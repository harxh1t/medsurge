import Link from "next/link";
import { Badge } from "@/components/ui/Primitives";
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

      {/* 12-Column Hero */}
      <section
        style={{ paddingTop: "var(--s-12)", paddingBottom: "var(--s-12)" }}
        className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12"
      >
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-[var(--r-pill)] border border-[var(--brand-rule)] bg-[var(--brand-bg)] px-3 py-1 text-xs font-medium text-[var(--brand)]">
            <span className="h-2 w-2 rounded-full bg-[var(--brand)]" aria-hidden="true" />
            <span>Bangalore 5-Tier Pharmacy Supply Decision Layer</span>
          </div>
          <h1 className="type-display">
            The medicine usually exists — it is just invisible, unpredicted, and unmoved.
          </h1>
          <p className="type-body">
            MedSurge predicts medicine stockouts before shelves empty and moves existing stock to stop them, backed by deterministic cause attribution, Monte Carlo probabilities, and a human in the loop.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              prefetch
              href="/command-center"
              style={{ borderRadius: "var(--r-md)" }}
              className="inline-flex h-10 items-center bg-[var(--ink)] px-5 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Open Command Center
            </Link>
            <Link
              prefetch
              href="/emergency"
              style={{ borderRadius: "var(--r-md)" }}
              className="inline-flex h-10 items-center border border-[var(--rule)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--hover)]"
            >
              Emergency Search &amp; Holds
            </Link>
          </div>
        </div>

        {/* Live Product Panel (Cols 8-12) */}
        <div
          style={{
            borderRadius: "var(--r-lg)",
            borderLeft: "3px solid var(--critical)",
            boxShadow: "var(--shadow-card)",
          }}
          className="min-w-0 border border-[var(--rule)] bg-[var(--surface)] lg:col-span-5"
        >
          <div
            style={{ padding: "var(--s-3) var(--s-4)" }}
            className="flex items-center justify-between border-b border-[var(--rule-subtle)] bg-[var(--sunken)]"
          >
            <span className="text-xs font-medium text-[var(--ink-2)]">
              Live Alert · Decision Brief
            </span>
            <Badge level="critical">Critical</Badge>
          </div>
          <div style={{ padding: "var(--s-4)" }} className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="type-h3">Human Mixtard 40IU</div>
                <div className="type-small">Hebbal Hospital Pharmacy · Vital (V)</div>
              </div>
              <div className="text-right">
                <div className="type-metric">4.0d</div>
                <div className="type-small font-mono-fig">82% P(stockout)</div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-y border-[var(--rule-subtle)] py-3 text-xs">
              <div>
                <div className="type-label">On Hand</div>
                <div className="type-metric-sm mt-0.5">7</div>
              </div>
              <div>
                <div className="type-label">ROP (99% SL)</div>
                <div className="type-metric-sm mt-0.5">22</div>
              </div>
              <div>
                <div className="type-label">Shortfall</div>
                <div className="type-metric-sm mt-0.5">8</div>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <div className="type-label">Recommended Action</div>
              <p className="type-small text-[var(--ink)]">
                Transfer surplus from Central Belt Wholesaler 1 (11.3 km, 38 min ETA) instead of waiting on delayed 5.5d supplier lead time.
              </p>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="font-mono-fig text-[var(--ink-3)]">Croston-SBA · 2,000 trials</span>
              <Link prefetch href="/command-center" className="prose-link font-medium">
                Inspect brief
              </Link>
            </div>
          </div>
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
        <span>MedSurge · Synthetic Bangalore Prototype · Zero external API key required</span>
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
