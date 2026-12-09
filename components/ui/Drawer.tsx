"use client";

import React, { useEffect } from "react";

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[var(--ink)]/20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          maxWidth: "480px",
          boxShadow: "var(--shadow-overlay)",
        }}
        className="flex h-full w-full flex-col border-l border-[var(--rule)] bg-[var(--surface)]"
      >
        <div
          style={{ padding: "var(--s-4) var(--s-6)" }}
          className="flex items-start justify-between gap-4 border-b border-[var(--rule)]"
        >
          <div>
            <h2 className="type-h3">{title}</h2>
            {subtitle && (
              <p className="font-mono-fig mt-0.5 text-xs text-[var(--ink-3)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            style={{ borderRadius: "var(--r-md)" }}
            className="h-7 border border-[var(--rule)] bg-[var(--surface)] px-2 text-xs font-medium text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
          >
            Esc
          </button>
        </div>
        <div style={{ padding: "var(--s-6)" }} className="flex-1 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
