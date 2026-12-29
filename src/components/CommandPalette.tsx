"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CornerDownLeft,
  Fuel,
  LayoutDashboard,
  Route,
  Search,
  Settings,
  Truck,
  Users,
  Wrench,
  X,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  description: string;
  href: string;
  group: "Navigate" | "Quick Actions";
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}

const ALL_COMMANDS: CommandItem[] = [
  { id: "nav-dash", label: "Operations Center", description: "Overview, corridor map & live dispatch", href: "/dashboard", group: "Navigate", icon: LayoutDashboard },
  { id: "nav-fleet", label: "Fleet Digital Garage", description: "Vehicles, silhouettes, specs & ROI", href: "/fleet", group: "Navigate", icon: Truck },
  { id: "nav-drivers", label: "Drivers & Compliance", description: "Licences, eligibility & duty status", href: "/drivers", group: "Navigate", icon: Users, roles: ["Fleet Manager", "Dispatcher", "Safety Officer"] },
  { id: "nav-trips", label: "Dispatch Mission Planner", description: "Create, validate & complete trips", href: "/trips", group: "Navigate", icon: Route, roles: ["Fleet Manager", "Dispatcher"] },
  { id: "nav-maint", label: "Digital Workshop", description: "Active repairs, scheduling & service history", href: "/maintenance", group: "Navigate", icon: Wrench, roles: ["Fleet Manager", "Dispatcher", "Safety Officer"] },
  { id: "nav-exp", label: "Operational Cost Center", description: "Fuel receipts, tolls & ledger breakdown", href: "/expenses", group: "Navigate", icon: Fuel, roles: ["Fleet Manager", "Financial Analyst"] },
  { id: "nav-ana", label: "Business Intelligence", description: "Signed ROI, efficiency & CSV/PDF reports", href: "/analytics", group: "Navigate", icon: BarChart3, roles: ["Fleet Manager", "Financial Analyst"] },
  { id: "nav-set", label: "Administration & Settings", description: "Depot config, RBAC matrix & alerts", href: "/settings", group: "Navigate", icon: Settings, roles: ["Fleet Manager"] },
  { id: "act-trip", label: "Plan New Trip", description: "Open guided dispatch planner", href: "/trips?plan=1", group: "Quick Actions", icon: Route, roles: ["Fleet Manager", "Dispatcher"] },
  { id: "act-veh", label: "Register Vehicle", description: "Open add vehicle drawer in Fleet", href: "/fleet?add=1", group: "Quick Actions", icon: Truck, roles: ["Fleet Manager", "Dispatcher", "Safety Officer"] },
  { id: "act-drv", label: "Register Driver", description: "Add driver & licence record", href: "/drivers?add=1", group: "Quick Actions", icon: Users, roles: ["Fleet Manager", "Dispatcher", "Safety Officer"] },
  { id: "act-srv", label: "Log Maintenance Service", description: "Open workshop service ticket", href: "/maintenance?add=1", group: "Quick Actions", icon: Wrench, roles: ["Fleet Manager", "Dispatcher", "Safety Officer"] },
  { id: "act-fuel", label: "Record Fuel Receipt", description: "Log fuel litres and cost", href: "/expenses?add=fuel", group: "Quick Actions", icon: Fuel, roles: ["Fleet Manager", "Financial Analyst"] },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  userRole: string;
}

export function CommandPalette({ open, onClose, userRole }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const allowed = ALL_COMMANDS.filter((c) => !c.roles || c.roles.includes(userRole));
    const q = query.trim().toLowerCase();
    if (!q) return allowed;
    return allowed.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q)
    );
  }, [query, userRole]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        router.push(filtered[activeIndex].href);
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIndex, onClose, router]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center pt-[12vh] px-4 bg-[#080D11]/70 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-xl bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] shadow-[var(--to-shadow-panel)] overflow-hidden animate-slide-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 h-12 border-b border-[var(--to-border)]">
          <Search className="h-4 w-4 text-[var(--to-accent-text)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or action (e.g. dispatch, fleet, fuel)..."
            className="flex-1 bg-transparent text-sm text-[var(--to-text)] placeholder-[var(--to-text-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[var(--to-text-muted)] hover:text-[var(--to-text)] rounded cursor-pointer"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--to-text-muted)] font-mono-tech">
              No commands match &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    router.push(item.href);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[5px] text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[var(--to-accent-soft)] text-[var(--to-text)]"
                      : "text-[var(--to-text-muted)] hover:bg-[var(--to-surface-hover)]"
                  }`}
                >
                  <div
                    className={`h-8 w-8 rounded-[5px] border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? "border-[var(--to-accent-border)] text-[var(--to-accent-text)] bg-[var(--to-bg)]"
                        : "border-[var(--to-border)] text-[var(--to-text-muted)] bg-[var(--to-surface-elevated)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--to-text)] truncate">
                        {item.label}
                      </span>
                      <span className="font-mono-tech text-[9px] uppercase text-[var(--to-text-subtle)] border border-[var(--to-border)] px-1.5 py-0.2 rounded-[3px]">
                        {item.group}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--to-text-muted)] truncate mt-0.5">
                      {item.description}
                    </p>
                  </div>
                  {isSelected && (
                    <CornerDownLeft className="h-3.5 w-3.5 text-[var(--to-accent-text)] shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)]/60 flex items-center justify-between text-[10px] font-mono-tech text-[var(--to-text-subtle)]">
          <span>↑↓ navigate · ↵ open · esc close</span>
          <span>Role: {userRole}</span>
        </div>
      </div>
    </div>
  );
}
