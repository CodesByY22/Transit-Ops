import React from "react";
import { normalizeTripStatus } from "@/lib/domain";

interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
  normalizeTrip?: boolean;
}

export function StatusBadge({ status, size = "sm", normalizeTrip = false }: StatusBadgeProps) {
  const display = normalizeTrip ? normalizeTripStatus(status) : status;

  let toneClass =
    "bg-[var(--to-surface-elevated)] text-[var(--to-text-muted)] border-[var(--to-border)]";
  let dotClass = "bg-[var(--to-text-subtle)]";
  let pulse = false;
  let glyph = "square";

  switch (display) {
    case "Available":
    case "Eligible":
    case "Completed":
    case "Valid":
      toneClass =
        "bg-[var(--to-accent-soft)] text-[var(--to-accent-text)] border-[var(--to-accent-border)]";
      dotClass = "bg-[var(--to-accent-text)]";
      glyph = "dot";
      break;
    case "In Transit":
    case "On Trip":
      toneClass = "bg-[var(--to-cyan-soft)] text-[var(--to-cyan)] border-[var(--to-cyan)]/35";
      dotClass = "bg-[var(--to-cyan)]";
      pulse = true;
      glyph = "dot";
      break;
    case "Dispatched":
    case "On Duty":
      toneClass =
        "bg-[var(--to-emerald-soft)] text-[var(--to-emerald)] border-[var(--to-emerald)]/30";
      dotClass = "bg-[var(--to-emerald)]";
      glyph = "diamond";
      break;
    case "In Shop":
    case "In Progress":
    case "Scheduled":
    case "Expiring Soon":
    case "Active":
      toneClass = "bg-[var(--to-amber-soft)] text-[var(--to-amber)] border-[var(--to-amber)]/35";
      dotClass = "bg-[var(--to-amber)]";
      glyph = "triangle";
      break;
    case "Retired":
    case "Cancelled":
    case "Suspended":
    case "Expired":
    case "Blocked":
    case "Overdue":
      toneClass = "bg-[var(--to-red-soft)] text-[var(--to-red)] border-[var(--to-red)]/35";
      dotClass = "bg-[var(--to-red)]";
      glyph = "square";
      break;
    case "Draft":
    case "Off Duty":
      toneClass =
        "bg-[var(--to-surface-elevated)] text-[var(--to-text-muted)] border-[var(--to-border-strong)]";
      dotClass = "bg-[var(--to-text-muted)]";
      glyph = "ring";
      break;
  }

  const sizeClass =
    size === "md"
      ? "px-2.5 py-1 text-[11px] gap-1.5"
      : "px-2 py-0.5 text-[10px] gap-1.5";

  return (
    <span
      className={`inline-flex items-center font-mono-tech font-medium uppercase tracking-[0.06em] rounded-[4px] border whitespace-nowrap ${sizeClass} ${toneClass}`}
    >
      <span className="relative flex h-2 w-2 items-center justify-center shrink-0" aria-hidden="true">
        {pulse && (
          <span
            className={`absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping ${dotClass}`}
          />
        )}
        {glyph === "diamond" ? (
          <span className={`h-1.5 w-1.5 rotate-45 ${dotClass}`} />
        ) : glyph === "triangle" ? (
          <span
            className="h-0 w-0 border-l-[3.5px] border-r-[3.5px] border-b-[6px] border-l-transparent border-r-transparent"
            style={{ borderBottomColor: "currentColor" }}
          />
        ) : glyph === "ring" ? (
          <span className="h-1.5 w-1.5 rounded-full border border-current" />
        ) : glyph === "square" ? (
          <span className={`h-1.5 w-1.5 rounded-[1px] ${dotClass}`} />
        ) : (
          <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
        )}
      </span>
      {display}
    </span>
  );
}
