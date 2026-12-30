"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Truck, User } from "lucide-react";
import { normalizeTripStatus } from "@/lib/domain";
import { findIndiaLocation } from "@/lib/india-locations";
import {
  GUJARAT_OUTLINE_PATH,
  GUJARAT_VIEWBOX,
  INDIA_OUTLINE_PATH,
  INDIA_STATE_PATHS,
  INDIA_VIEWBOX,
  projectGujarat,
  projectIndia,
} from "@/lib/india-map-paths";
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
  isGujarat?: boolean;
}

// Quiet geometric reference dots only (NO static text labels to keep map ultra-clean!)
const INDIA_REFERENCE_HUBS: { name: string; lat: number; lng: number; hq?: boolean }[] = [
  { name: "New Delhi", lat: 28.6139, lng: 77.209 },
  { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { name: "Gandhinagar", lat: 23.2156, lng: 72.6369, hq: true },
  { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { name: "Hyderabad", lat: 17.385, lng: 78.4867 },
  { name: "Chennai", lat: 13.0827, lng: 80.2707 },
  { name: "Kolkata", lat: 22.5726, lng: 88.3639 },
  { name: "Guwahati", lat: 26.1445, lng: 91.7362 },
  { name: "Kochi", lat: 9.9312, lng: 76.2673 },
  { name: "Nagpur", lat: 21.1458, lng: 79.0882 },
];

const GUJARAT_REFERENCE_HUBS: { lat: number; lng: number; hq?: boolean }[] = [
  { lat: 23.242, lng: 69.6669 },
  { lat: 22.3039, lng: 70.8022 },
  { lat: 23.2156, lng: 72.6369, hq: true },
  { lat: 23.0225, lng: 72.5714 },
  { lat: 22.3072, lng: 73.1812 },
  { lat: 21.1702, lng: 72.8311 },
  { lat: 20.888, lng: 70.4012 },
  { lat: 21.7645, lng: 72.1519 },
  { lat: 22.2442, lng: 68.9685 },
];

const INDIA_BACKBONE: [string, string][] = [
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

function shortCityName(raw: string): string {
  // Keep floating pill labels sleek & concise (e.g. "Somnath (Gir Somnath)" -> "Somnath")
  return raw.split("(")[0].split(",")[0].trim();
}

function resolveTripPoint(name: string, mode: "india" | "gujarat", seed: number): NodePoint {
  const loc = findIndiaLocation(name);
  if (loc) {
    const p = mode === "india" ? projectIndia(loc.lat, loc.lng) : projectGujarat(loc.lat, loc.lng);
    return { ...p, label: shortCityName(loc.name), isGujarat: loc.state === "Gujarat" };
  }
  const fallbackLat = mode === "india" ? 20.5 + ((seed * 37) % 10) : 22.1 + ((seed * 11) % 2) * 0.4;
  const fallbackLng = mode === "india" ? 74.5 + ((seed * 41) % 10) : 71.2 + ((seed * 13) % 2) * 0.7;
  const p = mode === "india" ? projectIndia(fallbackLat, fallbackLng) : projectGujarat(fallbackLat, fallbackLng);
  return { ...p, label: shortCityName(name), isGujarat: mode === "gujarat" };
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

// Compute smart non-overlapping floating SVG pill position for an endpoint
function computeLabelBox(
  pt: NodePoint,
  otherPt: NodePoint,
  svgWidth: number,
  svgHeight: number
) {
  const text = pt.label;
  const boxW = Math.max(58, text.length * 6.4 + 20);
  const boxH = 22;

  // Push away horizontally from the opposite endpoint so labels never collide on short corridors
  let placeLeft = pt.x < otherPt.x;
  if (Math.abs(pt.x - otherPt.x) < 12) {
    placeLeft = pt.x > svgWidth / 2;
  }

  let bx = placeLeft ? pt.x - boxW - 11 : pt.x + 11;
  let by = pt.y - boxH / 2;

  // Keep comfortably within SVG viewport edges
  if (bx < 8) bx = pt.x + 11;
  if (bx + boxW > svgWidth - 8) bx = pt.x - boxW - 11;
  if (by < 8) by = 8;
  if (by + boxH > svgHeight - 8) by = svgHeight - boxH - 8;

  return { bx, by, boxW, boxH, text };
}

interface GujaratNetworkMapProps {
  trips: NetworkTripItem[];
  compact?: boolean;
  onSelectTrip?: (tripId: number) => void;
}

export function GujaratNetworkMap({ trips, compact = false, onSelectTrip }: GujaratNetworkMapProps) {
  const [mapScope, setMapScope] = useState<"india" | "gujarat">("india");
  const [filterMode, setFilterMode] = useState<"active" | "all">("all");
  const [hoveredId, setHoveredId] = useState<number | null>(null);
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

  // Focused trip = hovered trip if hovering, otherwise selected/clicked trip
  const focusedId = hoveredId ?? selectedId;
  const focusedTrip = useMemo(
    () =>
      visibleTrips.find((t) => t.id === focusedId) ??
      visibleTrips.find((t) => t.id === selectedId) ??
      visibleTrips[0] ??
      null,
    [focusedId, selectedId, visibleTrips]
  );

  const activeCount = trips.filter((t) => {
    const s = normalizeTripStatus(t.status);
    return s === "In Transit" || s === "Dispatched";
  }).length;

  const isIndia = mapScope === "india";
  const viewBox = isIndia ? INDIA_VIEWBOX : GUJARAT_VIEWBOX;
  const svgW = 680;
  const svgH = isIndia ? 440 : 420;

  return (
    <div className="panel rounded-[8px] flex flex-col overflow-hidden h-full">
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-[var(--to-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--to-surface-elevated)]/60">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
              {isIndia ? "All-India Freight Corridor Map" : "Gujarat District Grid"}
            </h3>
            <span className="font-mono-tech text-[9px] uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-border-strong)] text-[var(--to-text-muted)]">
              Survey of India · Schematic
            </span>
          </div>
          <p className="text-[11px] text-[var(--to-text-muted)] mt-0.5">
            Hover or click any corridor to reveal both cities · {visibleTrips.length} route{visibleTrips.length === 1 ? "" : "s"} ({activeCount} active)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Map Scope Toggle */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-[5px] bg-[var(--to-bg)] border border-[var(--to-border)]">
            <button
              type="button"
              onClick={() => {
                setMapScope("india");
                setHoveredId(null);
              }}
              className={`px-2.5 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
                isIndia
                  ? "bg-[var(--to-cyan)] text-[#080D11] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              India
            </button>
            <button
              type="button"
              onClick={() => {
                setMapScope("gujarat");
                setHoveredId(null);
              }}
              className={`px-2.5 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
                !isIndia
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
      <div className="relative flex-1 bg-[var(--to-bg-subtle)] bg-highway-grid min-h-[290px] flex items-center justify-center overflow-hidden">
        <svg
          viewBox={viewBox}
          className="w-full h-full max-h-[410px]"
          role="img"
          aria-label={isIndia ? "Survey of India freight corridor map" : "Gujarat district map"}
        >
          <defs>
            <radialGradient id="indiaAmbient" cx="48%" cy="48%" r="52%">
              <stop offset="0%" stopColor="var(--to-cyan)" stopOpacity="0.14" />
              <stop offset="100%" stopColor="var(--to-bg-subtle)" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="landGrad" x1="0" y1="0" x2="0.2" y2="1">
              <stop offset="0%" stopColor="var(--to-surface-elevated)" stopOpacity="0.96" />
              <stop offset="100%" stopColor="var(--to-surface)" stopOpacity="0.94" />
            </linearGradient>
            <filter id="routeGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle ambient radial glow */}
          <ellipse cx={svgW / 2} cy={svgH / 2} rx="250" ry="185" fill="url(#indiaAmbient)" />

          {/* Exact Geographic Landmass + Internal State Borders */}
          {isIndia ? (
            <g>
              {/* Crisp Survey of India national fill */}
              <path
                d={INDIA_OUTLINE_PATH}
                fill="url(#landGrad)"
                stroke="var(--to-border-strong)"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Subtle internal Indian state boundaries */}
              <g fill="none" stroke="var(--to-border-strong)" strokeWidth="0.55" strokeOpacity="0.48">
                {INDIA_STATE_PATHS.map((st) => (
                  <path
                    key={st.name}
                    d={st.d}
                    fill={st.name === "Gujarat" ? "var(--to-accent-fill)" : "transparent"}
                    fillOpacity={st.name === "Gujarat" ? 0.045 : 0}
                  />
                ))}
              </g>
              {/* Subtle National Backbone Mesh (no labels!) */}
              <g stroke="var(--to-border-strong)" strokeOpacity="0.32" strokeWidth="0.85" strokeDasharray="2 5">
                {INDIA_BACKBONE.map(([a, b]) => {
                  const ca = INDIA_REFERENCE_HUBS.find((h) => h.name === a);
                  const cb = INDIA_REFERENCE_HUBS.find((h) => h.name === b);
                  if (!ca || !cb) return null;
                  const pa = projectIndia(ca.lat, ca.lng);
                  const pb = projectIndia(cb.lat, cb.lng);
                  return <line key={`${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} />;
                })}
              </g>
              {/* Outer crisp border highlight on top of state seams */}
              <path
                d={INDIA_OUTLINE_PATH}
                fill="none"
                stroke="var(--to-cyan)"
                strokeOpacity="0.32"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
            </g>
          ) : (
            <g>
              <path
                d={GUJARAT_OUTLINE_PATH}
                fill="url(#landGrad)"
                stroke="var(--to-cyan)"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </g>
          )}

          {/* Subtle Reference Hub Dots (Zero Text Clutter!) */}
          {(isIndia ? INDIA_REFERENCE_HUBS : GUJARAT_REFERENCE_HUBS).map((hub, i) => {
            const p = isIndia ? projectIndia(hub.lat, hub.lng) : projectGujarat(hub.lat, hub.lng);
            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={hub.hq ? 3 : 1.7}
                fill={hub.hq ? "var(--to-accent-text)" : "var(--to-text-subtle)"}
                fillOpacity={hub.hq ? 0.85 : 0.55}
              />
            );
          })}

          {/* Unfocused Route Arcs (Rendered underneath focused route) */}
          {visibleTrips.map((trip) => {
            if (focusedTrip?.id === trip.id) return null;
            const from = resolveTripPoint(trip.source, mapScope, trip.id * 3);
            const to = resolveTripPoint(trip.destination, mapScope, trip.id * 5);
            const st = normalizeTripStatus(trip.status);
            const isActive = st === "In Transit" || st === "Dispatched";
            const stroke = getStrokeColor(trip.status);
            const dist = Math.hypot(to.x - from.x, to.y - from.y);
            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2 - Math.min(44, Math.max(10, dist * 0.22));
            const d = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;

            return (
              <g
                key={trip.id}
                onMouseEnter={() => setHoveredId(trip.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  setSelectedId(trip.id);
                  onSelectTrip?.(trip.id);
                }}
                className="cursor-pointer transition-opacity duration-200"
              >
                {/* Wide invisible hover target */}
                <path d={d} fill="none" stroke="transparent" strokeWidth="16" />
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeOpacity={hoveredId !== null ? 0.16 : isActive ? 0.55 : 0.22}
                  strokeWidth={isActive ? 1.7 : 1.1}
                  strokeDasharray={st === "Draft" ? "4 5" : undefined}
                  className="transition-all duration-200"
                />
                {/* Tiny endpoint pins */}
                <circle cx={from.x} cy={from.y} r="2.2" fill={stroke} fillOpacity={hoveredId !== null ? 0.25 : 0.65} />
                <circle cx={to.x} cy={to.y} r="2.2" fill={stroke} fillOpacity={hoveredId !== null ? 0.25 : 0.65} />
              </g>
            );
          })}

          {/* Focused / Hovered Route Highlight with Smooth Animation & ONLY Its Two City Labels */}
          {focusedTrip && (() => {
            const from = resolveTripPoint(focusedTrip.source, mapScope, focusedTrip.id * 3);
            const to = resolveTripPoint(focusedTrip.destination, mapScope, focusedTrip.id * 5);
            const stroke = getStrokeColor(focusedTrip.status);
            const dist = Math.hypot(to.x - from.x, to.y - from.y);
            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2 - Math.min(44, Math.max(10, dist * 0.22));
            const d = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;

            const fromBox = computeLabelBox(from, to, svgW, svgH);
            const toBox = computeLabelBox(to, from, svgW, svgH);

            return (
              <g
                key={`focused-${focusedTrip.id}`}
                onMouseEnter={() => setHoveredId(focusedTrip.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  setSelectedId(focusedTrip.id);
                  onSelectTrip?.(focusedTrip.id);
                }}
                className="cursor-pointer animate-fade-in"
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth="18" />
                {/* Glowing arc */}
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="2.8"
                  filter="url(#routeGlow)"
                />
                {/* Crisp animated direction flow */}
                <path
                  d={d}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.88"
                  strokeWidth="1.5"
                  className="animate-route-dash"
                />
                {/* Smooth gliding directional beacon */}
                <circle r="3.6" fill="#FFFFFF" filter="url(#routeGlow)">
                  <animateMotion dur="3.6s" repeatCount="indefinite" path={d} />
                </circle>

                {/* Pulsing Origin Marker */}
                <circle cx={from.x} cy={from.y} r="10" fill="var(--to-accent-fill)" fillOpacity="0.28" className="animate-beacon" />
                <circle cx={from.x} cy={from.y} r="4.6" fill="var(--to-accent-fill)" stroke="#080D11" strokeWidth="1.6" />

                {/* Pulsing Destination Marker */}
                <circle cx={to.x} cy={to.y} r="10" fill="var(--to-cyan)" fillOpacity="0.28" className="animate-beacon" />
                <circle cx={to.x} cy={to.y} r="4.6" fill="var(--to-cyan)" stroke="#080D11" strokeWidth="1.6" />

                {/* Floating Pill Label: ORIGIN */}
                <g className="pointer-events-none animate-fade-in">
                  <rect
                    x={fromBox.bx}
                    y={fromBox.by}
                    width={fromBox.boxW}
                    height={fromBox.boxH}
                    rx="4"
                    fill="#080D11"
                    fillOpacity="0.93"
                    stroke="var(--to-accent-fill)"
                    strokeWidth="1"
                  />
                  <circle cx={fromBox.bx + 9} cy={fromBox.by + fromBox.boxH / 2} r="2.5" fill="var(--to-accent-fill)" />
                  <text
                    x={fromBox.bx + 16}
                    y={fromBox.by + 14.5}
                    fill="#EDF2F7"
                    fontSize="10"
                    className="font-mono-tech font-semibold"
                  >
                    {fromBox.text}
                  </text>
                </g>

                {/* Floating Pill Label: DESTINATION */}
                <g className="pointer-events-none animate-fade-in">
                  <rect
                    x={toBox.bx}
                    y={toBox.by}
                    width={toBox.boxW}
                    height={toBox.boxH}
                    rx="4"
                    fill="#080D11"
                    fillOpacity="0.93"
                    stroke="var(--to-cyan)"
                    strokeWidth="1"
                  />
                  <circle cx={toBox.bx + 9} cy={toBox.by + toBox.boxH / 2} r="2.5" fill="var(--to-cyan)" />
                  <text
                    x={toBox.bx + 16}
                    y={toBox.by + 14.5}
                    fill="#EDF2F7"
                    fontSize="10"
                    className="font-mono-tech font-semibold"
                  >
                    {toBox.text}
                  </text>
                </g>
              </g>
            );
          })()}

          {/* Subtle Corner Scale Label */}
          <text
            x={svgW - 14}
            y={svgH - 12}
            textAnchor="end"
            fontSize="8.5"
            fill="var(--to-text-subtle)"
            className="font-mono-tech uppercase tracking-wider select-none"
          >
            {isIndia ? "INDIA · 28 STATES & 8 UTs" : "GUJARAT · 33 DISTRICTS"}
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

      {/* Selected / Hovered Trip Inspector Footer */}
      {focusedTrip && !compact && (
        <div className="px-4 py-3 border-t border-[var(--to-border)] bg-[var(--to-surface)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <span className="font-mono-tech text-xs font-bold text-[var(--to-accent-text)]">
              TR{String(focusedTrip.id).padStart(3, "0")}
            </span>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--to-text)] truncate">
              <MapPin className="h-3.5 w-3.5 text-[var(--to-accent-text)] shrink-0" />
              <span className="truncate">{focusedTrip.source}</span>
              <ArrowRight className="h-3 w-3 text-[var(--to-text-subtle)] shrink-0" />
              <span className="truncate">{focusedTrip.destination}</span>
            </div>
            <StatusBadge status={focusedTrip.status} normalizeTrip />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono-tech text-[var(--to-text-muted)]">
            <span className="flex items-center gap-1">
              <Truck className="h-3.5 w-3.5" />
              {focusedTrip.vehicleLabel || "Unassigned"}
            </span>
            <span className="flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {focusedTrip.driverName || "Unassigned"}
            </span>
            <span>{focusedTrip.plannedDistance} km</span>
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
