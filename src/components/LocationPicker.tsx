"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe2, Loader2, MapPin } from "lucide-react";
import { ALL_INDIA_LOCATIONS, searchLocalIndiaLocations } from "@/lib/india-locations";

export interface SelectedLocation {
  name: string;
  state: string;
  region: "North" | "South" | "East" | "West";
  lat: number;
  lng: number;
  source: "local" | "osm";
}

interface LocationPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSelect?: (location: SelectedLocation) => void;
  placeholder?: string;
}

interface ApiSuggestion extends SelectedLocation {
  kind: string;
}

const INITIAL_RENDER_COUNT = 100;
const LOAD_MORE_STEP = 120;

export function LocationPicker({
  label,
  value,
  onChange,
  onSelect,
  placeholder = "Type or scroll any Indian district (A–Z)…",
}: LocationPickerProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(INITIAL_RENDER_COUNT);
  const [suggestions, setSuggestions] = useState<ApiSuggestion[]>(() =>
    ALL_INDIA_LOCATIONS.map((l) => ({
      name: l.name,
      state: l.state,
      region: l.region,
      lat: l.lat,
      lng: l.lng,
      kind: l.kind,
      source: "local",
    }))
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Instant full A-Z local district matches + debounced live pan-India OSM search for towns/villages
  useEffect(() => {
    if (!open) return;

    const q = value.trim();
    const local: ApiSuggestion[] = searchLocalIndiaLocations(q, 1000).map((l) => ({
      name: l.name,
      state: l.state,
      region: l.region,
      lat: l.lat,
      lng: l.lng,
      kind: l.kind,
      source: "local",
    }));
    setSuggestions(local);
    setHighlightIndex(0);
    setVisibleCount(INITIAL_RENDER_COUNT);
    if (listRef.current) listRef.current.scrollTop = 0;

    if (q.length < 3) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/locations?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const json = (await res.json()) as { results?: ApiSuggestion[] };
        if (!cancelled && Array.isArray(json.results) && json.results.length > 0) {
          setSuggestions(json.results);
          setHighlightIndex(0);
        }
      } catch {
        // Keep full local district catalog on network error
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, open]);

  const choose = (item: ApiSuggestion) => {
    onChange(item.name);
    onSelect?.({
      name: item.name,
      state: item.state,
      region: item.region,
      lat: item.lat,
      lng: item.lng,
      source: item.source,
    });
    setOpen(false);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 160) {
      setVisibleCount((prev) => (prev < suggestions.length ? prev + LOAD_MORE_STEP : prev));
    }
  };

  const displayed = suggestions.slice(0, visibleCount);
  const remaining = Math.max(0, suggestions.length - displayed.length);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((i) => (displayed.length ? (i + 1) % displayed.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((i) =>
        displayed.length ? (i - 1 + displayed.length) % displayed.length : 0
      );
    } else if (e.key === "Enter" && displayed[highlightIndex]) {
      e.preventDefault();
      choose(displayed[highlightIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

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
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          aria-autocomplete="list"
          className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] pl-3 pr-8 text-sm text-[var(--to-text)] placeholder-[var(--to-text-subtle)] focus:outline-none focus:border-[var(--to-accent-text)] transition-colors"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((o) => !o)}
          aria-label={`Browse ${label} locations`}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--to-text-muted)] hover:text-[var(--to-text)] cursor-pointer"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--to-cyan)]" />
          ) : (
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          )}
        </button>
      </div>

      {open && (
        <div
          ref={listRef}
          onScroll={handleScroll}
          className="absolute left-0 right-0 top-[62px] z-[70] max-h-72 overflow-y-auto bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[6px] shadow-[var(--to-shadow-panel)] animate-fade-in"
        >
          <div className="px-3 py-1.5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)] font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)] flex items-center justify-between sticky top-0 z-10">
            <span className="flex items-center gap-1.5">
              <Globe2 className="h-3 w-3 text-[var(--to-cyan)]" />
              All India · A–Z
            </span>
            <span>{loading ? "Searching…" : `${suggestions.length} districts`}</span>
          </div>

          {suggestions.length === 0 ? (
            <div className="px-3 py-3 text-[11px] text-[var(--to-text-muted)]">
              {loading
                ? "Searching OpenStreetMap India…"
                : `No instant match for "${value}" — distance will try live geocoding.`}
            </div>
          ) : (
            <div className="divide-y divide-[var(--to-border)]/50">
              {displayed.map((item, idx) => {
                const isActive = idx === highlightIndex;
                return (
                  <button
                    key={`${item.source}-${item.name}-${item.state}-${idx}`}
                    type="button"
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => choose(item)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--to-accent-soft)]"
                        : "hover:bg-[var(--to-surface-hover)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--to-text)] truncate">
                        {item.name}
                      </span>
                      <span className="block text-[10px] font-mono-tech text-[var(--to-text-muted)] truncate">
                        {item.state} · {item.region}
                      </span>
                    </div>
                    <span
                      className={`font-mono-tech text-[8.5px] uppercase px-1.5 py-0.5 rounded-[3px] border shrink-0 ${
                        item.source === "osm"
                          ? "border-[var(--to-cyan)]/35 text-[var(--to-cyan)] bg-[var(--to-cyan-soft)]"
                          : "border-[var(--to-border)] text-[var(--to-text-subtle)]"
                      }`}
                    >
                      {item.source === "osm" ? "Live" : item.kind === "Metro / Capital" ? "Metro" : item.state === "Gujarat" ? "GJ" : "Dist"}
                    </span>
                  </button>
                );
              })}

              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + LOAD_MORE_STEP)}
                  className="w-full py-2.5 text-center font-mono-tech text-[10px] uppercase text-[var(--to-cyan)] hover:bg-[var(--to-surface-hover)] cursor-pointer"
                >
                  Scroll or click to load more ({remaining} remaining)
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
