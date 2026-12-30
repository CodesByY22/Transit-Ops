"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { GUJARAT_LOCATIONS, type LocationEntry } from "@/lib/gujarat-locations";

interface LocationPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function LocationPicker({
  label,
  value,
  onChange,
  placeholder = "Type or pick a Gujarat district…",
}: LocationPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return GUJARAT_LOCATIONS;
    return GUJARAT_LOCATIONS.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.district.toLowerCase().includes(q) ||
        l.region.toLowerCase().includes(q) ||
        (l.aliases?.some((a) => a.toLowerCase().includes(q)) ?? false)
    );
  }, [value]);

  const grouped = useMemo(() => {
    const map: Record<string, LocationEntry[]> = {
      North: [],
      East: [],
      South: [],
      West: [],
    };
    filtered.forEach((loc) => {
      map[loc.region]?.push(loc);
    });
    return map;
  }, [filtered]);

  return (
    <div className="space-y-1 relative" ref={containerRef}>
      <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)] flex items-center gap-1">
        <MapPin className="h-3 w-3 text-[var(--to-accent-text)]" />
        {label}
      </label>

      <div className="relative">
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] pl-3 pr-8 text-sm text-[var(--to-text)] placeholder-[var(--to-text-subtle)] focus:outline-none focus:border-[var(--to-accent-text)] transition-colors"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((o) => !o)}
          aria-label={`Browse ${label} locations`}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--to-text-muted)] hover:text-[var(--to-text)] cursor-pointer"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[62px] z-[70] max-h-64 overflow-y-auto bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[6px] shadow-[var(--to-shadow-panel)] animate-fade-in">
          <div className="px-3 py-1.5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)] font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)] flex items-center justify-between sticky top-0">
            <span>All 33 Gujarat Districts &amp; Hubs</span>
            <span>{filtered.length} matches</span>
          </div>

          {filtered.length === 0 ? (
            <div className="px-3 py-3 text-[11px] text-[var(--to-text-muted)]">
              Using custom city <strong className="text-[var(--to-text)]">&ldquo;{value}&rdquo;</strong> — distance will be fetched via live OpenStreetMap routing.
            </div>
          ) : (
            (["North", "East", "South", "West"] as const).map((region) => {
              const items = grouped[region];
              if (!items || items.length === 0) return null;
              return (
                <div key={region}>
                  <div className="px-3 py-1 bg-[var(--to-bg-subtle)] font-mono-tech text-[9px] uppercase tracking-[0.12em] text-[var(--to-cyan)] border-y border-[var(--to-border)]/60">
                    {region} Gujarat
                  </div>
                  {items.map((loc) => (
                    <button
                      key={loc.name}
                      type="button"
                      onClick={() => {
                        onChange(loc.name);
                        setOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[var(--to-accent-soft)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-medium text-[var(--to-text)] truncate">
                        {loc.name}
                      </span>
                      <span className="font-mono-tech text-[9px] uppercase text-[var(--to-text-subtle)] shrink-0">
                        {loc.kind === "District HQ" ? loc.district : loc.kind}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
