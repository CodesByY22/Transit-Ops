"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Truck, User } from "lucide-react";
import { normalizeTripStatus } from "@/lib/domain";
import { findIndiaLocation } from "@/lib/india-locations";
import { StatusBadge } from "@/components/StatusBadge";

export interface NetworkTripItem {
  id: number;
  source: string;
  destination: string;
  status: string;
  cargoWeight: number;
  plannedDistance: number;
  eta: string | null;
  vehicleLabel: string | null;
  driverName: string | null;
}

interface NodePoint {
  x: number;
  y: number;
  label: string;
  hub?: boolean;
  isGujarat?: boolean;
}

// Accurate projection of real India lat/lng onto viewBox 0 0 680 390
// Bounds: lat [7.5 .. 35.8], lng [67.0 .. 96.5]
function projectIndia(lat: number, lng: number): { x: number; y: number } {
  const minLng = 66.5;
  const maxLng = 96.8;
  const minLat = 7.2;
  const maxLat = 36.2;
  // Aspect-balanced horizontal box inside 680x390 centered nicely
  const x = 148 + ((lng - minLng) / (maxLng - minLng)) * 384;
  const y = 374 - ((lat - minLat) / (maxLat - minLat)) * 356;
  return { x, y };
}

// Accurate projection of Gujarat lat/lng onto viewBox 0 0 680 360
function projectGujarat(lat: number, lng: number): { x: number; y: number } {
  const minLng = 68.1;
  const maxLng = 74.6;
  const minLat = 20.0;
  const maxLat = 24.75;
  const x = 48 + ((lng - minLng) / (maxLng - minLng)) * 584;
  const y = 332 - ((lat - minLat) / (maxLat - minLat)) * 296;
  return { x, y };
}

const INDIA_MAJOR_HUBS: { name: string; label: string; lat: number; lng: number; hq?: boolean }[] = [
  { name: "New Delhi", label: "Delhi", lat: 28.6139, lng: 77.2090 },
  { name: "Jaipur", label: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { name: "Gandhinagar", label: "Gandhinagar HQ", lat: 23.2156, lng: 72.6369, hq: true },
  { name: "Mumbai", label: "Mumbai", lat: 19.0760, lng: 72.8777 },
  { name: "Bengaluru", label: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { name: "Hyderabad", label: "Hyderabad", lat: 17.3850, lng: 78.4867 },
  { name: "Chennai", label: "Chennai", lat: 13.0827, lng: 80.2707 },
  { name: "Kolkata", label: "Kolkata", lat: 22.5726, lng: 88.3639 },
  { name: "Guwahati", label: "Guwahati", lat: 26.1445, lng: 91.7362 },
  { name: "Kochi", label: "Kochi", lat: 9.9312, lng: 76.2673 },
  { name: "Nagpur", label: "Nagpur", lat: 21.1458, lng: 79.0882 },
];

const GUJARAT_MAJOR_HUBS: { label: string; lat: number; lng: number; hq?: boolean }[] = [
  { label: "Bhuj", lat: 23.2420, lng: 69.6669 },
  { label: "Rajkot", lat: 22.3039, lng: 70.8022 },
  { label: "Gandhinagar HQ", lat: 23.2156, lng: 72.6369, hq: true },
  { label: "Ahmedabad", lat: 23.0225, lng: 72.5714 },
  { label: "Vadodara", lat: 22.3072, lng: 73.1812 },
  { label: "Surat", lat: 21.1702, lng: 72.8311 },
  { label: "Somnath", lat: 20.8880, lng: 70.4012 },
  { label: "Bhavnagar", lat: 21.7645, lng: 72.1519 },
  { label: "Dwarka", lat: 22.2442, lng: 68.9685 },
];

// Clean stylized national India outline polygon (geographic lat/lng points projected accurately!)
const INDIA_OUTLINE_LATLNG: [number, number][] = [
  [35.4, 74.5], [34.5, 76.2], [35.2, 77.9], [34.1, 79.0], [32.6, 78.6],
  [31.1, 78.8], [30.1, 80.5], [29.2, 80.0], [28.4, 81.2], [27.5, 83.2],
  [26.7, 85.4], [26.6, 87.9], [27.9, 88.2], [27.2, 89.2], [26.9, 91.5],
  [27.7, 93.4], [28.9, 95.3], [27.9, 96.4], [26.5, 95.2], [25.2, 94.6],
  [23.7, 93.3], [22.1, 92.8], [23.6, 91.6], [24.2, 90.2], [25.1, 89.8],
  [25.6, 88.9], [24.2, 88.4], [22.3, 89.0], [21.6, 87.4], [20.4, 86.7],
  [19.1, 84.8], [17.7, 83.3], [15.9, 80.9], [13.1, 80.3], [10.4, 79.9],
  [8.1, 77.5], [8.8, 76.5], [10.5, 76.1], [12.8, 74.8], [15.4, 73.8],
  [18.9, 72.8], [20.3, 72.8], [21.6, 72.6], [21.4, 71.7], [20.7, 70.6],
  [21.6, 69.5], [22.4, 68.9], [23.0, 69.1], [23.7, 68.5], [24.3, 70.8],
  [26.0, 70.0], [27.6, 70.2], [29.4, 73.4], [31.5, 74.5], [33.1, 73.9],
  [34.3, 73.8],
];

// Clean stylized Gujarat state outline polygon (geographic lat/lng points)
const GUJARAT_OUTLINE_LATLNG: [number, number][] = [
  [24.65, 71.15], [24.68, 72.42], [24.36, 73.32], [23.62, 73.58], [23.16, 74.08],
  [22.72, 74.42], [22.05, 74.16], [21.46, 73.96], [20.92, 73.82], [20.22, 73.38],
  [20.24, 72.78], [20.92, 72.82], [21.22, 72.62], [21.66, 72.58], [22.14, 72.34],
  [21.74, 72.22], [21.18, 72.02], [20.72, 71.18], [20.84, 70.34], [21.64, 69.54],
  [22.24, 68.92], [22.48, 69.92], [22.84, 70.28], [22.82, 69.62], [23.12, 68.56],
  [23.82, 68.62], [24.18, 69.56], [24.35, 70.55],
];

function buildPath(coords: [number, number][], projector: (lat: number, lng: number) => { x: number; y: number }): string {
  return (
    coords
      .map(([lat, lng], idx) => {
        const p = projector(lat, lng);
        return `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join(" ") + " Z"
  );
}

const INDIA_BACKBONE_CORRIDORS: [string, string][] = [
  ["New Delhi", "Jaipur"],
  ["Jaipur", "Gandhinagar"],
  ["Gandhinagar", "Mumbai"],
  ["Mumbai", "Bengaluru"],
  ["Bengaluru", "Chennai"],
  ["Chennai", "Kolkata"],
  ["Kolkata", "New Delhi"],
  ["Mumbai", "Nagpur"],
  ["Nagpur", "Kolkata"],
  ["Nagpur", "Hyderabad"],
  ["Hyderabad", "Bengaluru"],
  ["Kolkata", "Guwahati"],
];

function resolveTripPoint(name: string, mode: "india" | "gujarat", seed: number): NodePoint {
  const loc = findIndiaLocation(name);
  if (loc) {
    const p = mode === "india" ? projectIndia(loc.lat, loc.lng) : projectGujarat(loc.lat, loc.lng);
    return { ...p, label: loc.name, isGujarat: loc.state === "Gujarat" };
  }
  // Deterministic safe fallback inside central map area
  const fallbackLat = mode === "india" ? 20.5 + ((seed * 37) % 10) : 22.1 + ((seed * 11) % 2) * 0.4;
  const fallbackLng = mode === "india" ? 74.5 + ((seed * 41) % 10) : 71.2 + ((seed * 13) % 2) * 0.7;
  const p = mode === "india" ? projectIndia(fallbackLat, fallbackLng) : projectGujarat(fallbackLat, fallbackLng);
  return { ...p, label: name, isGujarat: mode === "gujarat" };
}

function getStrokeColor(status: string): string {
  const st = normalizeTripStatus(status);
  switch (st) {
    case "In Transit":
      return "var(--to-cyan)";
    case "Dispatched":
      return "var(--to-accent-fill)";
    case "Completed":
      return "var(--to-emerald)";
    case "Cancelled":
      return "var(--to-red)";
    default:
      return "var(--to-text-subtle)";
  }
}

interface GujaratNetworkMapProps {
  trips: NetworkTripItem[];
  compact?: boolean;
  onSelectTrip?: (tripId: number) => void;
}

export function GujaratNetworkMap({ trips, compact = false, onSelectTrip }: GujaratNetworkMapProps) {
  // Automatically default to India view if any trip leaves Gujarat
  const hasPanIndiaTrip = useMemo(
    () =>
      trips.some((t) => {
        const s = findIndiaLocation(t.source);
        const d = findIndiaLocation(t.destination);
        return (s && s.state !== "Gujarat") || (d && d.state !== "Gujarat");
      }),
    [trips]
  );

  const [mapScope, setMapScope] = useState<"india" | "gujarat">(
    hasPanIndiaTrip ? "india" : "india"
  );
  const [filterMode, setFilterMode] = useState<"active" | "all">("all");
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const firstActive = trips.find((t) => {
      const s = normalizeTripStatus(t.status);
      return s === "In Transit" || s === "Dispatched";
    });
    return firstActive?.id ?? trips[0]?.id ?? null;
  });

  const visibleTrips = useMemo(() => {
    const pool =
      filterMode === "active"
        ? trips.filter((t) => {
            const s = normalizeTripStatus(t.status);
            return s === "In Transit" || s === "Dispatched" || s === "Draft";
          })
        : trips;
    if (mapScope === "gujarat") {
      return pool.filter((t) => {
        const s = findIndiaLocation(t.source);
        const d = findIndiaLocation(t.destination);
        return (!s || s.state === "Gujarat") && (!d || d.state === "Gujarat");
      });
    }
    return pool;
  }, [trips, filterMode, mapScope]);

  const selectedTrip = useMemo(
    () => visibleTrips.find((t) => t.id === selectedId) ?? visibleTrips[0] ?? trips[0] ?? null,
    [trips, selectedId, visibleTrips]
  );

  const activeCount = trips.filter((t) => {
    const s = normalizeTripStatus(t.status);
    return s === "In Transit" || s === "Dispatched";
  }).length;

  const viewBox = mapScope === "india" ? "0 0 680 390" : "0 0 680 360";
  const indiaPath = useMemo(() => buildPath(INDIA_OUTLINE_LATLNG, projectIndia), []);
  const gujaratPath = useMemo(() => buildPath(GUJARAT_OUTLINE_LATLNG, projectGujarat), []);

  return (
    <div className="panel rounded-[8px] flex flex-col overflow-hidden h-full">
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-[var(--to-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--to-surface-elevated)]/60">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
              {mapScope === "india" ? "All-India Freight Corridor Map" : "Gujarat District Grid"}
            </h3>
            <span className="font-mono-tech text-[9px] uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-border-strong)] text-[var(--to-text-muted)]">
              Schematic · Not Live GPS
            </span>
          </div>
          <p className="text-[11px] text-[var(--to-text-muted)] mt-0.5">
            {mapScope === "india"
              ? `National hub network plotting ${visibleTrips.length} route${visibleTrips.length === 1 ? "" : "s"} (${activeCount} active)`
              : `Regional view of ${visibleTrips.length} Gujarat route${visibleTrips.length === 1 ? "" : "s"}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Map Scope Toggle */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-[5px] bg-[var(--to-bg)] border border-[var(--to-border)]">
            <button
              type="button"
              onClick={() => setMapScope("india")}
              className={`px-2.5 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
                mapScope === "india"
                  ? "bg-[var(--to-cyan)] text-[#080D11] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              India
            </button>
            <button
              type="button"
              onClick={() => setMapScope("gujarat")}
              className={`px-2.5 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
                mapScope === "gujarat"
                  ? "bg-[var(--to-cyan)] text-[#080D11] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              Gujarat
            </button>
          </div>

          {/* Route Filter Toggle */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-[5px] bg-[var(--to-bg)] border border-[var(--to-border)]">
            <button
              type="button"
              onClick={() => setFilterMode("active")}
              className={`px-2 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
                filterMode === "active"
                  ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`px-2 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
                filterMode === "all"
                  ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              All
            </button>
          </div>
        </div>
      </div>

      {/* SVG Map Surface */}
      <div className="relative flex-1 bg-[var(--to-bg-subtle)] bg-highway-grid min-h-[260px] flex items-center justify-center overflow-hidden">
        <svg
          viewBox={viewBox}
          className="w-full h-full max-h-[370px]"
          role="img"
          aria-label={mapScope === "india" ? "All-India freight corridor map" : "Gujarat corridor map"}
        >
          <defs>
            <radialGradient id="indiaGlow" cx="46%" cy="46%" r="54%">
              <stop offset="0%" stopColor="var(--to-cyan)" stopOpacity="0.14" />
              <stop offset="100%" stopColor="var(--to-surface)" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="landFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--to-surface-elevated)" stopOpacity="0.92" />
              <stop offset="100%" stopColor="var(--to-surface)" stopOpacity="0.88" />
            </linearGradient>
          </defs>

          {/* Subtle ambient radial halo behind map */}
          <ellipse cx="340" cy="195" rx="250" ry="165" fill="url(#indiaGlow)" />

          {/* Geographic latitude / longitude reticle lines */}
          <g stroke="var(--to-border)" strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="2 6">
            <line x1="0" y1="100" x2="680" y2="100" />
            <line x1="0" y1="195" x2="680" y2="195" />
            <line x1="0" y1="290" x2="680" y2="290" />
            <line x1="170" y1="0" x2="170" y2="390" />
            <line x1="340" y1="0" x2="340" y2="390" />
            <line x1="510" y1="0" x2="510" y2="390" />
          </g>

          {/* Landmass Outline */}
          {mapScope === "india" ? (
            <>
              <path
                d={indiaPath}
                fill="url(#landFill)"
                stroke="var(--to-border-strong)"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Golden Quadrilateral / National Freight Backbone */}
              <g stroke="var(--to-border-strong)" strokeOpacity="0.55" strokeWidth="1.1">
                {INDIA_BACKBONE_CORRIDORS.map(([a, b]) => {
                  const ca = INDIA_MAJOR_HUBS.find((h) => h.name === a);
                  const cb = INDIA_MAJOR_HUBS.find((h) => h.name === b);
                  if (!ca || !cb) return null;
                  const pa = projectIndia(ca.lat, ca.lng);
                  const pb = projectIndia(cb.lat, cb.lng);
                  return (
                    <line
                      key={`${a}-${b}`}
                      x1={pa.x}
                      y1={pa.y}
                      x2={pb.x}
                      y2={pb.y}
                      strokeDasharray="3 4"
                    />
                  );
                })}
              </g>
            </>
          ) : (
            <path
              d={gujaratPath}
              fill="url(#landFill)"
              stroke="var(--to-border-strong)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          )}

          {/* Recorded / Planned Trip Route Arcs */}
          {visibleTrips.map((trip) => {
            const from = resolveTripPoint(trip.source, mapScope, trip.id * 3);
            const to = resolveTripPoint(trip.destination, mapScope, trip.id * 5);
            const st = normalizeTripStatus(trip.status);
            const isActive = st === "In Transit" || st === "Dispatched";
            const isSelected = selectedTrip?.id === trip.id;
            const stroke = getStrokeColor(trip.status);

            const mx = (from.x + to.x) / 2;
            const my =
              (from.y + to.y) / 2 -
              Math.min(36, Math.max(8, Math.hypot(to.x - from.x, to.y - from.y) * 0.2));
            const d = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;

            return (
              <g
                key={trip.id}
                onClick={() => {
                  setSelectedId(trip.id);
                  onSelectTrip?.(trip.id);
                }}
                className="cursor-pointer"
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth="14" />
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeOpacity={isSelected ? 0.95 : isActive ? 0.78 : 0.28}
                  strokeWidth={isSelected ? 2.8 : isActive ? 2 : 1.2}
                  strokeDasharray={st === "Draft" ? "4 5" : undefined}
                />
                {(isActive || isSelected) && (
                  <path
                    d={d}
                    fill="none"
                    stroke={isSelected ? "#FFFFFF" : stroke}
                    strokeOpacity={isSelected ? 0.85 : 0.9}
                    strokeWidth={isSelected ? 1.7 : 1.5}
                    className="animate-route-dash"
                  />
                )}
              </g>
            );
          })}

          {/* Major Hub Markers */}
          {(mapScope === "india" ? INDIA_MAJOR_HUBS : GUJARAT_MAJOR_HUBS).map((hub) => {
            const p =
              mapScope === "india"
                ? projectIndia(hub.lat, hub.lng)
                : projectGujarat(hub.lat, hub.lng);
            return (
              <g key={hub.label}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hub.hq ? 8 : 4.5}
                  fill={hub.hq ? "var(--to-accent-fill)" : "var(--to-surface)"}
                  fillOpacity={hub.hq ? 0.22 : 1}
                  stroke={hub.hq ? "var(--to-accent-text)" : "var(--to-text-muted)"}
                  strokeWidth="1.3"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hub.hq ? 3.2 : 1.9}
                  fill={hub.hq ? "var(--to-accent-text)" : "var(--to-cyan)"}
                />
                <text
                  x={p.x + (hub.label === "Dwarka" || hub.label === "Mumbai" ? -7 : 7)}
                  y={p.y + 3}
                  textAnchor={hub.label === "Dwarka" || hub.label === "Mumbai" ? "end" : "start"}
                  fontSize="8.8"
                  fill={hub.hq ? "var(--to-accent-text)" : "var(--to-text-muted)"}
                  className="font-mono-tech select-none"
                >
                  {hub.label}
                </text>
              </g>
            );
          })}

          {/* Selected Trip Glowing Endpoints */}
          {selectedTrip && (() => {
            const from = resolveTripPoint(selectedTrip.source, mapScope, selectedTrip.id * 3);
            const to = resolveTripPoint(selectedTrip.destination, mapScope, selectedTrip.id * 5);
            return (
              <g>
                <circle cx={from.x} cy={from.y} r="9" fill="var(--to-accent-fill)" fillOpacity="0.3" className="animate-beacon" />
                <circle cx={from.x} cy={from.y} r="4.2" fill="var(--to-accent-fill)" stroke="#080D11" strokeWidth="1.5" />
                <circle cx={to.x} cy={to.y} r="9" fill="var(--to-cyan)" fillOpacity="0.3" className="animate-beacon" />
                <circle cx={to.x} cy={to.y} r="4.2" fill="var(--to-cyan)" stroke="#080D11" strokeWidth="1.5" />
              </g>
            );
          })()}

          {/* Corner Scale Stamp */}
          <text x="664" y={mapScope === "india" ? 378 : 348} textAnchor="end" fontSize="8.5" fill="var(--to-text-subtle)" className="font-mono-tech uppercase tracking-wider">
            {mapScope === "india" ? "INDIA · 28 STATES & 8 UTs" : "GUJARAT · 33 DISTRICTS"}
          </text>
        </svg>

        {/* Legend */}
        <div className="absolute bottom-2.5 left-3 flex flex-wrap items-center gap-3 px-2.5 py-1 rounded-[4px] bg-[var(--to-surface)]/90 border border-[var(--to-border)] text-[9px] font-mono-tech uppercase text-[var(--to-text-muted)]">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-[var(--to-cyan)]" /> In Transit
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-[var(--to-accent-fill)]" /> Dispatched
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-[var(--to-emerald)]" /> Completed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 border-t border-dashed border-[var(--to-text-subtle)]" /> Draft
          </span>
        </div>
      </div>

      {/* Selected Trip Inspector Footer */}
      {selectedTrip && !compact && (
        <div className="px-4 py-3 border-t border-[var(--to-border)] bg-[var(--to-surface)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <span className="font-mono-tech text-xs font-bold text-[var(--to-accent-text)]">
              TR{String(selectedTrip.id).padStart(3, "0")}
            </span>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--to-text)] truncate">
              <MapPin className="h-3.5 w-3.5 text-[var(--to-accent-text)] shrink-0" />
              <span className="truncate">{selectedTrip.source}</span>
              <ArrowRight className="h-3 w-3 text-[var(--to-text-subtle)] shrink-0" />
              <span className="truncate">{selectedTrip.destination}</span>
            </div>
            <StatusBadge status={selectedTrip.status} normalizeTrip />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono-tech text-[var(--to-text-muted)]">
            <span className="flex items-center gap-1">
              <Truck className="h-3.5 w-3.5" />
              {selectedTrip.vehicleLabel || "Unassigned"}
            </span>
            <span className="flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {selectedTrip.driverName || "Unassigned"}
            </span>
            <span>{selectedTrip.plannedDistance} km</span>
            <Link
              href="/trips"
              className="text-[var(--to-accent-text)] hover:underline font-semibold flex items-center gap-1"
            >
              Open Dispatch <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
