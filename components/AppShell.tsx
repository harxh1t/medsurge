"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ensureDemoSession, switchPersonaSession } from "@/lib/security/client-session";

export interface PersonaOption {
  id: string;
  label: string;
  role: string;
}

export const PERSONAS: PersonaOption[] = [
  { id: "ret-hebbal-hosp", label: "Hebbal Hospital Pharmacy", role: "Retailer · Institutional" },
  { id: "ret-yelahanka", label: "Yelahanka Chemist", role: "Retailer · Chemist" },
  { id: "fac-a", label: "Facility A", role: "Worked Example · Hospital" },
  { id: "whs-central-1", label: "Central Belt Wholesaler 1", role: "Wholesaler" },
  { id: "stk-north", label: "North Bangalore Stockist", role: "Stockist" },
  { id: "analyst", label: "Platform Analyst", role: "Aggregated View" },
];

const SIDEBAR_GROUPS = [
  {
    group: "Overview",
    items: [{ href: "/command-center", label: "Command Center" }],
  },
  {
    group: "Intelligence",
    items: [
      { href: "/stockout", label: "Predictive Stockout Intelligence" },
      { href: "/expiry", label: "Medicine Expiry Intelligence" },
      { href: "/transfers", label: "Smart Resource Redistribution" },
      { href: "/procurement", label: "Intelligent Procurement Planning" },
    ],
  },
  {
    group: "Operations",
    items: [{ href: "/emergency", label: "Emergency Search & Holds" }],
  },
  {
    group: "Analysis",
    items: [{ href: "/trends", label: "Trends & Reports" }],
  },
];

export function AppShell({
  currentViewerId,
  children,
}: {
  currentViewerId: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [viewer, setViewer] = useState(currentViewerId);
  const [quickQuery, setQuickQuery] = useState("");
  const isLanding = pathname === "/";

  useEffect(() => {
    setViewer(currentViewerId);
  }, [currentViewerId]);

  useEffect(() => {
    let active = true;
    ensureDemoSession().then((status) => {
      if (!active) return;
      if (status.viewerId !== "anonymous") {
        setViewer(status.viewerId);
      }
      if (status.created) {
        router.refresh();
      }
    });
    return () => {
      active = false;
    };
  }, [isLanding, router]);

  const activePersona = PERSONAS.find((p) => p.id === viewer) ?? PERSONAS[0];

  const handlePersonaChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    try {
      await switchPersonaSession(next);
      setViewer(next);
      router.refresh();
    } catch {
      setViewer(currentViewerId);
    }
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    router.push(`/emergency?q=${encodeURIComponent(quickQuery.trim())}`);
  };

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      {/* 56px Top Bar — Linear/Notion hairline header */}
      <header className="sticky top-0 z-40 border-b border-[var(--rule-subtle)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div
          style={{ height: "56px" }}
          className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6"
        >
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 text-base font-semibold tracking-tight text-[var(--ink)]"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="text-[var(--ink)]"
              >
                <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M4.5 12.5L12.5 4.5M6.5 15L15 6.5M9.5 16.5L16.5 9.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span>MedSurge</span>
            </Link>

            {isLanding && (
              <nav aria-label="Landing navigation" className="hidden xl:flex items-center gap-2 pl-1">
                <Link prefetch href="/command-center" className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]">
                  Command Center
                </Link>
                <Link prefetch href="/stockout" className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]">
                  Predictive Stockout Intelligence
                </Link>
                <Link prefetch href="/expiry" className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]">
                  Medicine Expiry Intelligence
                </Link>
                <Link prefetch href="/transfers" className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]">
                  Smart Resource Redistribution
                </Link>
                <Link prefetch href="/procurement" className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]">
                  Intelligent Procurement Planning
                </Link>
                <Link prefetch href="/emergency" className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]">
                  Emergency Search &amp; Holds
                </Link>
                <Link prefetch href="/trends" className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]">
                  Trends &amp; Reports
                </Link>
              </nav>
            )}
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            {!isLanding && (
              <form onSubmit={handleGlobalSearch} className="relative hidden md:block">
                <label htmlFor="global-search" className="sr-only">
                  Global medicine search
                </label>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)]"
                >
                  <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                  <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <input
                  id="global-search"
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Search salt or brand..."
                  style={{ borderRadius: "var(--r-md)" }}
                  className="h-8 w-56 border border-[var(--rule)] bg-[var(--sunken)] pl-8 pr-2.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] transition-colors focus:bg-[var(--surface)]"
                />
              </form>
            )}

            {/* Inline 32px Persona Switcher — zero vertical clipping */}
            {!isLanding && (
              <div
                style={{ borderRadius: "var(--r-md)", boxShadow: "var(--shadow-card)" }}
                className="inline-flex h-8 min-w-0 items-center gap-2 border border-[var(--rule)] bg-[var(--surface)] px-2 sm:px-2.5"
              >
                <label htmlFor="persona-switcher" className="sr-only">
                  Switch viewing persona
                </label>
                <select
                  id="persona-switcher"
                  aria-label="Switch viewing persona"
                  title={`${activePersona.label} (${activePersona.role})`}
                  value={viewer}
                  onChange={handlePersonaChange}
                  className="h-full w-[116px] min-w-0 cursor-pointer bg-transparent pr-1 text-xs font-medium text-[var(--ink)] focus:outline-none sm:w-auto sm:min-w-[175px]"
                >
                  {PERSONAS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <span className="hidden md:inline-flex items-center border-l border-[var(--rule-subtle)] pl-2 text-[11px] font-medium whitespace-nowrap text-[var(--ink-3)]">
                  {activePersona.role}
                </span>
              </div>
            )}

            <Link
              href="/emergency"
              style={{ borderRadius: "var(--r-md)", boxShadow: "var(--shadow-card)" }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-[var(--critical-rule)] bg-[var(--critical-bg)] px-2.5 sm:px-3 text-xs font-medium text-[var(--critical)] transition-colors hover:bg-[var(--critical-fill)]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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

        {/* 28px Synthetic-data strip directly beneath top bar with safe horizontal padding */}
        <div
          role="status"
          style={{ minHeight: "28px", paddingInline: "var(--s-6)" }}
          className="border-t border-[var(--rule-subtle)] bg-[var(--sunken)] py-1 text-[11px] font-medium text-[var(--ink-2)]"
        >
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span>Synthetic data — Bangalore prototype · No real patient, prescriber, or commercial records</span>
            <span className="font-mono-fig pr-1 text-[var(--ink-3)]">
              Ref: 2026-12-09
            </span>
          </div>
        </div>
      </header>

      {isLanding ? (
        <main
          id="main-content"
          style={{ maxWidth: "1200px", paddingInline: "var(--s-6)" }}
          className="mx-auto"
        >
          {children}
        </main>
      ) : (
        <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
          {/* 224px Fixed Left Sidebar on Desktop — Notion Light (#F7F7F5) + Linear active pill */}
          <aside
            aria-label="Application sidebar"
            style={{ padding: "var(--s-4) var(--s-3)" }}
            className="hidden lg:block w-56 shrink-0 border-r border-[var(--rule-subtle)] bg-[var(--sunken)] min-h-[calc(100vh-81px)]"
          >
            <nav className="space-y-5">
              {SIDEBAR_GROUPS.map((g) => (
                <div key={g.group} className="space-y-0.5">
                  <div className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wide text-[var(--ink-3)]">
                    {g.group}
                  </div>
                  {g.items.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        prefetch
                        href={item.href}
                        style={{ borderRadius: "var(--r-md)" }}
                        className={`flex items-center gap-2 px-2.5 py-1.5 text-xs transition-colors ${
                          active
                            ? "border border-[var(--rule)] bg-[var(--surface)] font-medium text-[var(--ink)] shadow-[var(--shadow-card)]"
                            : "border border-transparent text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            active ? "bg-[var(--ink)]" : "bg-[var(--ink-4)]"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>

          {/* Compact mobile/tablet nav */}
          <nav
            aria-label="Mobile navigation"
            style={{ paddingInline: "var(--s-4)" }}
            className="flex lg:hidden items-center gap-2 overflow-x-auto border-b border-[var(--rule-subtle)] bg-[var(--sunken)] py-2"
          >
            {SIDEBAR_GROUPS.flatMap((g) => g.items).map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{ borderRadius: "var(--r-md)" }}
                  className={`shrink-0 px-2.5 py-1 text-xs ${
                    active
                      ? "bg-[var(--ink)] font-medium text-white"
                      : "text-[var(--ink-2)] hover:bg-[var(--hover)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Main Content */}
          <main
            id="main-content"
            style={{ padding: "var(--s-6)" }}
            className="min-w-0 flex-1"
          >
            {children}
          </main>
        </div>
      )}
    </div>
  );
}
