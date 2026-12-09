"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export interface PersonaOption {
  id: string;
  label: string;
  role: "Retailer" | "Wholesaler" | "Stockist" | "Platform analyst";
}

export const PERSONAS: PersonaOption[] = [
  { id: "ret-hebbal-hosp", label: "Hebbal Hospital Pharmacy (Retailer)", role: "Retailer" },
  { id: "ret-yelahanka", label: "Yelahanka Chemist (Retailer)", role: "Retailer" },
  { id: "fac-a", label: "Facility A Hospital Pharmacy (Worked Example)", role: "Retailer" },
  { id: "whs-central-1", label: "Central Belt Wholesaler 1", role: "Wholesaler" },
  { id: "stk-north", label: "North Bangalore Stockist", role: "Stockist" },
  { id: "analyst", label: "Platform Analyst (Aggregated)", role: "Platform analyst" },
];

const NAV_ITEMS = [
  { href: "/command-center", label: "Command Center" },
  { href: "/stockout", label: "Predictive Stockout Intelligence" },
  { href: "/transfers", label: "Smart Resource Redistribution" },
  { href: "/expiry", label: "Medicine Expiry Intelligence" },
  { href: "/procurement", label: "Intelligent Procurement Planning" },
  { href: "/trends", label: "Trends & Reports" },
];

export function TopBar({ currentViewerId }: { currentViewerId: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [viewer, setViewer] = useState(currentViewerId);

  const handlePersonaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    setViewer(next);
    document.cookie = `medsurge_viewer=${encodeURIComponent(next)}; path=/; max-age=86400`;
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur">
      {/* Permanent synthetic data banner */}
      <div
        role="status"
        className="flex items-center justify-between border-b border-[var(--risk-warning-border)] bg-[var(--risk-warning-bg)] px-4 py-1 text-xs font-medium text-[var(--risk-warning)]"
      >
        <span>Synthetic data — Bangalore prototype · No real patient, prescriber, or commercial records</span>
        <span className="hidden sm:inline tabular-nums text-[var(--text-secondary)]">
          Reference date: 2026-12-09
        </span>
      </div>

      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-base font-semibold tracking-tight text-[var(--text-primary)]"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-[var(--accent-primary)]"
            >
              <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="2" />
              <path d="M12 7v10M7 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>MedSurge</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-0.5">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-[var(--radius-md)] px-2 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <label htmlFor="persona-switcher" className="sr-only">
            Switch viewing persona
          </label>
          <select
            id="persona-switcher"
            aria-label="Switch viewing persona"
            value={viewer}
            onChange={handlePersonaChange}
            className="max-w-[205px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
          >
            {PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--risk-critical)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Emergency</span>
          </Link>
        </div>
      </div>

      {/* Compact mobile/tablet nav */}
      <nav
        aria-label="Secondary navigation"
        className="flex xl:hidden items-center gap-1 overflow-x-auto border-t border-[var(--border-subtle)] px-4 py-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium ${
                active
                  ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
