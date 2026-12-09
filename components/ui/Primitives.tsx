import React from "react";

export type RiskLevel = "critical" | "warning" | "healthy" | "neutral";

export function Badge({
  level = "neutral",
  children,
  className = "",
}: {
  level?: RiskLevel;
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<RiskLevel, { box: string; dot: string }> = {
    critical: {
      box: "bg-[var(--critical-bg)] text-[var(--critical)] border-[var(--critical-rule)]",
      dot: "bg-[var(--critical)]",
    },
    warning: {
      box: "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-rule)]",
      dot: "bg-[var(--warning)]",
    },
    healthy: {
      box: "bg-[var(--healthy-bg)] text-[var(--healthy)] border-[var(--healthy-rule)]",
      dot: "bg-[var(--healthy)]",
    },
    neutral: {
      box: "bg-[var(--sunken)] text-[var(--ink-2)] border-[var(--rule)]",
      dot: "bg-[var(--ink-3)]",
    },
  };

  return (
    <span
      style={{ borderRadius: "var(--r-pill)", padding: "2px 8px", fontSize: "11px" }}
      className={`inline-flex items-center gap-1.5 border font-medium leading-tight whitespace-nowrap ${styles[level].box} ${className}`}
    >
      <span
        aria-hidden="true"
        style={{ width: "5px", height: "5px", borderRadius: "var(--r-pill)" }}
        className={`shrink-0 ${styles[level].dot}`}
      />
      {children}
    </span>
  );
}

export function Card({
  children,
  className = "",
  label,
  spine,
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
  spine?: RiskLevel;
}) {
  const spineColor: Record<RiskLevel, string> = {
    critical: "var(--critical)",
    warning: "var(--warning)",
    healthy: "var(--rule)",
    neutral: "var(--rule)",
  };

  return (
    <section
      aria-label={label}
      style={{
        borderRadius: "var(--r-lg)",
        padding: "var(--s-4)",
        boxShadow: "var(--shadow-card)",
        borderLeft: spine ? `3px solid ${spineColor[spine]}` : undefined,
      }}
      className={`border border-[var(--rule-subtle)] bg-[var(--surface)] ${className}`}
    >
      {children}
    </section>
  );
}

export function KpiTile({
  label,
  value,
  sublabel,
  risk = "neutral",
  onClick,
  actionHint = "Brief",
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  risk?: RiskLevel;
  onClick?: () => void;
  actionHint?: string;
}) {
  const spineColor: Record<RiskLevel, string> = {
    critical: "var(--critical)",
    warning: "var(--warning)",
    healthy: "var(--rule)", // Healthy spine uses --rule, never green
    neutral: "var(--rule)",
  };

  const interactive = Boolean(onClick);
  const Tag = interactive ? "button" : "div";

  return (
    <Tag
      type={interactive ? "button" : undefined}
      onClick={onClick}
      style={{
        minHeight: "96px",
        padding: "var(--s-4)",
        borderRadius: "var(--r-lg)",
        boxShadow: "var(--shadow-card)",
        borderLeft: `3px solid ${spineColor[risk]}`,
      }}
      className={`group flex w-full flex-col justify-between border border-[var(--rule-subtle)] bg-[var(--surface)] text-left transition-colors ${
        interactive ? "cursor-pointer hover:bg-[var(--sunken)]" : ""
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="type-label">{label}</span>
        {interactive && (
          <span className="text-xs font-medium text-[var(--ink-3)] group-hover:text-[var(--ink)]">
            {actionHint} →
          </span>
        )}
      </div>
      <div className="type-metric mt-1">{value}</div>
      {sublabel && (
        <div className="type-small mt-1 truncate text-[var(--ink-2)]">{sublabel}</div>
      )}
    </Tag>
  );
}

export function Button({
  variant = "secondary",
  size = "md",
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}) {
  const variants = {
    primary:
      "bg-[var(--ink)] text-white hover:opacity-90 border-[var(--ink)] font-medium shadow-[0_1px_2px_rgba(15,15,15,0.08)]",
    secondary:
      "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--sunken)] border-[var(--rule)] font-medium shadow-[0_1px_2px_rgba(15,15,15,0.03)]",
    danger:
      "bg-[var(--critical-bg)] text-[var(--critical)] hover:bg-[var(--hover)] border-[var(--critical-rule)] font-medium",
    ghost:
      "bg-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)] border-transparent font-medium",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-4 text-xs",
    lg: "h-10 px-5 text-sm",
  };

  return (
    <button
      {...props}
      style={{ borderRadius: "var(--r-md)" }}
      className={`inline-flex items-center justify-center gap-2 border whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Chip({
  active = false,
  children,
  onClick,
}: {
  active?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ borderRadius: "var(--r-pill)" }}
      className={`border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
        active
          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
          : "border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
      }`}
    >
      {children}
    </button>
  );
}

export function Skeleton({ className = "h-6 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      style={{ borderRadius: "var(--r-sm)" }}
      className={`animate-pulse bg-[var(--sunken)] ${className}`}
    />
  );
}
