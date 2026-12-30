"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "@/components/ThemeContext";
import { useToast } from "@/components/Toast";
import { logout } from "@/features/auth/actions";
import { BrandLogo } from "@/components/BrandLogo";
import { CommandPalette } from "@/components/CommandPalette";
import { LiveSync } from "@/components/LiveSync";
import type { OperationalAlert } from "@/lib/ops-data";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Fuel,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Route,
  Search,
  Settings,
  Sun,
  Truck,
  Users,
  Wrench,
  X,
  Info,
  XCircle,
} from "lucide-react";

interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Operations",
    items: [
      { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["Fleet Manager", "Dispatcher", "Safety Officer", "Financial Analyst"] },
      { id: "fleet", label: "Fleet", href: "/fleet", icon: Truck, roles: ["Fleet Manager", "Dispatcher", "Safety Officer", "Financial Analyst"] },
      { id: "drivers", label: "Drivers", href: "/drivers", icon: Users, roles: ["Fleet Manager", "Dispatcher", "Safety Officer"] },
      { id: "trips", label: "Trips", href: "/trips", icon: Route, roles: ["Fleet Manager", "Dispatcher"] },
    ],
  },
  {
    title: "Assets & Costs",
    items: [
      { id: "maintenance", label: "Maintenance", href: "/maintenance", icon: Wrench, roles: ["Fleet Manager", "Dispatcher", "Safety Officer"] },
      { id: "expenses", label: "Fuel & Expenses", href: "/expenses", icon: Fuel, roles: ["Fleet Manager", "Financial Analyst"] },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { id: "analytics", label: "Analytics", href: "/analytics", icon: BarChart3, roles: ["Fleet Manager", "Financial Analyst"] },
    ],
  },
  {
    title: "Administration",
    items: [
      { id: "settings", label: "Settings", href: "/settings", icon: Settings, roles: ["Fleet Manager"] },
    ],
  },
];

const PAGE_META: Record<string, { title: string; code: string }> = {
  dashboard: { title: "Operations Center", code: "OPS-01" },
  fleet: { title: "Fleet Digital Garage", code: "FLT-02" },
  drivers: { title: "Personnel & Compliance", code: "DRV-03" },
  trips: { title: "Dispatch Mission Planner", code: "DSP-04" },
  maintenance: { title: "Digital Workshop", code: "MNT-05" },
  expenses: { title: "Operational Cost Center", code: "EXP-06" },
  analytics: { title: "Business Intelligence", code: "BI-07" },
  settings: { title: "Administration", code: "CFG-08" },
};

interface SidebarShellClientProps {
  children: React.ReactNode;
  activeTab: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
  depotName: string;
  alerts: OperationalAlert[];
  alertCount: number;
}

export default function SidebarShellClient({
  children,
  activeTab,
  user,
  depotName,
  alerts,
  alertCount,
}: SidebarShellClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsRef = useRef<HTMLDivElement>(null);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Unauthorized redirect notice
  useEffect(() => {
    if (searchParams.get("error") === "unauthorized") {
      showToast(
        "warning",
        "Restricted Area",
        `Your role (${user.role}) does not have access to that module.`
      );
      router.replace(pathname);
    }
  }, [searchParams, user.role, pathname, router, showToast]);

  // Close alerts popover on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleLogout = async () => {
    await logout();
    showToast("info", "Signed Out", "Session ended safely.");
    router.push("/login");
    router.refresh();
  };

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const meta = PAGE_META[activeTab] || { title: "TransitOps", code: "OPS" };

  const renderSidebarContent = (mobile = false) => {
    const compact = !mobile && isCollapsed;
    return (
      <div className="flex flex-col h-full justify-between">
        <div className="min-h-0 flex-1 flex flex-col">
          {/* Brand Header */}
          <div
            className={`h-14 px-3.5 border-b border-[var(--to-border)] flex items-center shrink-0 ${
              compact ? "justify-center" : "justify-between"
            }`}
          >
            <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="min-w-0">
              <BrandLogo compact={compact} size="sm" subtitle={depotName} />
            </Link>
            {mobile && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 text-[var(--to-text-muted)] hover:text-[var(--to-text)] rounded cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            )}
          </div>

          {/* Grouped Navigation Rail */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Primary">
            {NAV_GROUPS.map((group) => {
              const items = group.items.filter((i) => i.roles.includes(user.role));
              if (items.length === 0) return null;
              return (
                <div key={group.title} className="space-y-1">
                  {!compact && (
                    <p className="px-2.5 pb-1 font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[var(--to-text-subtle)] select-none">
                      {group.title}
                    </p>
                  )}
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        title={compact ? item.label : undefined}
                        className={`relative flex items-center gap-2.5 rounded-[5px] text-xs font-medium transition-all duration-150 group ${
                          compact ? "justify-center h-9 w-9 mx-auto" : "px-2.5 h-9"
                        } ${
                          isActive
                            ? "bg-[var(--to-accent-soft)] text-[var(--to-text)] font-semibold"
                            : "text-[var(--to-text-muted)] hover:bg-[var(--to-surface-hover)] hover:text-[var(--to-text)]"
                        }`}
                      >
                        {/* Illuminated Highway Lane-Marker Active Bar */}
                        {isActive && (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-[2px] bg-[var(--to-accent-fill)]"
                            aria-hidden="true"
                          />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? "text-[var(--to-accent-text)]"
                              : "text-[var(--to-text-muted)] group-hover:text-[var(--to-text)]"
                          }`}
                        />
                        {!compact && <span className="truncate">{item.label}</span>}
                        {compact && (
                          <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute left-12 px-2 py-1 rounded-[4px] bg-[var(--to-surface-elevated)] border border-[var(--to-border-strong)] text-[11px] font-mono-tech text-[var(--to-text)] whitespace-nowrap shadow-lg z-50 transition-opacity">
                            {item.label}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-2.5 border-t border-[var(--to-border)] bg-[var(--to-bg-subtle)]/50 space-y-1.5 shrink-0">
          {!compact && (
            <div className="flex items-center gap-2.5 px-2 py-2 rounded-[5px] border border-[var(--to-border)] bg-[var(--to-surface)]">
              <div className="h-7.5 w-7.5 rounded-[5px] bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-display font-bold text-[11px] flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-xs font-semibold text-[var(--to-text)] truncate">{user.name}</p>
                <p className="font-mono-tech text-[9.5px] text-[var(--to-text-muted)] uppercase truncate mt-0.5">
                  {user.role}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title={compact ? "Sign Out" : undefined}
            className={`w-full flex items-center gap-2.5 rounded-[5px] text-xs font-medium text-[var(--to-red)] hover:bg-[var(--to-red-soft)] transition-colors cursor-pointer ${
              compact ? "justify-center h-9 w-9 mx-auto" : "px-2.5 h-8.5"
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!compact && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--to-bg)] text-[var(--to-text)]">
      {/* Desktop Navigation Rail */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-[var(--to-surface)] border-r border-[var(--to-border)] transition-all duration-200 relative z-30 ${
          isCollapsed ? "w-[60px]" : "w-[228px]"
        }`}
      >
        {renderSidebarContent(false)}
        <button
          type="button"
          onClick={() => setIsCollapsed((c) => !c)}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-[52px] h-6 w-6 rounded-full bg-[var(--to-surface)] border border-[var(--to-border-strong)] text-[var(--to-text-muted)] hover:text-[var(--to-text)] hover:border-[var(--to-accent-border)] flex items-center justify-center shadow-sm transition-colors z-40 cursor-pointer"
        >
          {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="absolute inset-0 bg-[#080D11]/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-[var(--to-surface)] border-r border-[var(--to-border)] h-full shadow-2xl animate-slide-in">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Compact Industrial Top Bar */}
        <header className="h-14 border-b border-[var(--to-border)] bg-[var(--to-surface)] px-4 md:px-6 flex items-center justify-between gap-3 shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-1.5 rounded-[5px] border border-[var(--to-border)] text-[var(--to-text-muted)] hover:text-[var(--to-text)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <span className="hidden sm:inline-flex font-mono-tech text-[10px] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-border)] bg-[var(--to-surface-elevated)] text-[var(--to-text-muted)] shrink-0">
                {meta.code}
              </span>
              <h1 className="font-display text-sm md:text-[15px] font-semibold text-[var(--to-text)] truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Live PostgreSQL Auto-Sync Control */}
            <LiveSync />

            {/* Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="h-8.5 px-2.5 lg:w-64 rounded-[5px] border border-[var(--to-border)] bg-[var(--to-bg)] hover:border-[var(--to-border-strong)] text-[var(--to-text-muted)] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
              aria-label="Open command palette"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden lg:inline truncate">Jump to page or action…</span>
              </span>
              <kbd className="hidden sm:inline-flex font-mono-tech text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-border)] bg-[var(--to-surface)] text-[var(--to-text-subtle)]">
                Ctrl K
              </kbd>
            </button>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to Daylight Dispatch (Light)" : "Switch to Midnight Asphalt (Dark)"}
              aria-label="Toggle color theme"
              className="h-8.5 w-8.5 rounded-[5px] border border-[var(--to-border)] bg-[var(--to-bg)] hover:border-[var(--to-border-strong)] text-[var(--to-text-muted)] hover:text-[var(--to-text)] flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Real Operational Alerts Popover */}
            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                aria-label={`Operational alerts (${alertCount})`}
                className="h-8.5 px-2 rounded-[5px] border border-[var(--to-border)] bg-[var(--to-bg)] hover:border-[var(--to-border-strong)] text-[var(--to-text-muted)] hover:text-[var(--to-text)] flex items-center gap-1.5 transition-colors cursor-pointer relative"
              >
                <Bell className="h-4 w-4" />
                {alertCount > 0 && (
                  <span className="font-mono-tech text-[10px] font-bold px-1 rounded-[3px] bg-[var(--to-amber)] text-[#080D11]">
                    {alertCount}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] shadow-[var(--to-shadow-panel)] overflow-hidden z-50 animate-slide-in">
                  <div className="px-3.5 py-2.5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text)] font-semibold">
                      Operational Alerts ({alerts.length})
                    </span>
                    <span className="font-mono-tech text-[9.5px] text-[var(--to-text-muted)]">LIVE DB</span>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-[var(--to-border)]">
                    {alerts.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[var(--to-text-muted)]">
                        No active operational alerts.
                      </div>
                    ) : (
                      alerts.map((a) => (
                        <Link
                          key={a.id}
                          href={a.href}
                          onClick={() => setAlertsOpen(false)}
                          className="flex items-start gap-2.5 px-3.5 py-3 hover:bg-[var(--to-surface-hover)] transition-colors"
                        >
                          {a.severity === "critical" ? (
                            <XCircle className="h-4 w-4 text-[var(--to-red)] shrink-0 mt-0.5" />
                          ) : a.severity === "warning" ? (
                            <AlertTriangle className="h-4 w-4 text-[var(--to-amber)] shrink-0 mt-0.5" />
                          ) : (
                            <Info className="h-4 w-4 text-[var(--to-cyan)] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--to-text)] leading-snug">
                              {a.title}
                            </p>
                            <p className="text-[11px] text-[var(--to-text-muted)] mt-0.5 leading-relaxed">
                              {a.detail}
                            </p>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Role Monogram (Desktop) */}
            <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-[var(--to-border)]">
              <div className="h-8 w-8 rounded-[5px] bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-display font-bold text-[11px] flex items-center justify-center">
                {initials}
              </div>
              <div className="leading-tight">
                <p className="text-[11px] font-semibold text-[var(--to-text)]">{user.name}</p>
                <p className="font-mono-tech text-[9px] uppercase text-[var(--to-accent-text)]">
                  {user.role}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 overflow-y-auto bg-[var(--to-bg)] transition-colors duration-200">
          {children}
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} userRole={user.role} />
    </div>
  );
}
