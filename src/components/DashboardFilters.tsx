"use client";

import React, { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Loader2, RotateCcw } from "lucide-react";

export default function DashboardFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentType = searchParams.get("type") || "All";
  const currentStatus = searchParams.get("status") || "All";
  const currentRegion = searchParams.get("region") || "All";
  const hasFilters = currentType !== "All" || currentStatus !== "All" || currentRegion !== "All";

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "All") params.delete(key);
    else params.set(key, value);
    startTransition(() => {
      router.push(`/dashboard?${params.toString()}`);
    });
  };

  const clearAll = () => {
    startTransition(() => {
      router.push("/dashboard");
    });
  };

  const selectClass =
    "h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] hover:border-[var(--to-border-strong)] rounded-[5px] px-2.5 text-xs font-medium text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)] transition-colors cursor-pointer disabled:opacity-50";

  return (
    <div className="panel rounded-[6px] px-3.5 py-2.5 flex flex-wrap items-center gap-2.5 relative overflow-hidden">
      {isPending && (
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-[var(--to-border)] overflow-hidden">
          <div className="h-full w-1/3 bg-[var(--to-accent-fill)] animate-loading-bar" />
        </div>
      )}

      <div className="flex items-center gap-1.5 pr-2 border-r border-[var(--to-border)] text-[var(--to-text-muted)]">
        <Filter className="h-3.5 w-3.5" />
        <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em]">Scope</span>
      </div>

      <select
        aria-label="Filter by vehicle type"
        value={currentType}
        onChange={(e) => updateParam("type", e.target.value)}
        disabled={isPending}
        className={selectClass}
      >
        <option value="All">All Vehicle Types</option>
        <option value="Truck">Heavy Truck</option>
        <option value="Mini">Mini Truck</option>
        <option value="Van">Cargo Van</option>
      </select>

      <select
        aria-label="Filter by status"
        value={currentStatus}
        onChange={(e) => updateParam("status", e.target.value)}
        disabled={isPending}
        className={selectClass}
      >
        <option value="All">All Statuses</option>
        <option value="Available">Available</option>
        <option value="On Trip">On Trip / In Transit</option>
        <option value="In Shop">In Shop</option>
        <option value="Retired">Retired</option>
      </select>

      <select
        aria-label="Filter by region"
        value={currentRegion}
        onChange={(e) => updateParam("region", e.target.value)}
        disabled={isPending}
        className={selectClass}
      >
        <option value="All">All Regions</option>
        <option value="North">North</option>
        <option value="South">South</option>
        <option value="East">East</option>
        <option value="West">West</option>
      </select>

      <div className="ml-auto flex items-center gap-2">
        {isPending && (
          <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] text-[var(--to-cyan)]">
            <Loader2 className="h-3 w-3 animate-spin" /> Syncing
          </span>
        )}
        {hasFilters && (
          <button
            type="button"
            onClick={clearAll}
            disabled={isPending}
            className="h-8.5 px-2.5 rounded-[5px] border border-[var(--to-border)] hover:border-[var(--to-accent-border)] text-[var(--to-text-muted)] hover:text-[var(--to-accent-text)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
      </div>
    </div>
  );
}
