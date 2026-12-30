"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Truck, User } from "lucide-react";
import { normalizeTripStatus } from "@/lib/domain";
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

interface NodeCoord {
  x: number;
  y: number;
  label: string;
  hub?: boolean;
}

// Schematic relative positions of Gujarat hubs/cities (viewBox 0 0 680 330)
const GUJARAT_NODES: Record<string, NodeCoord> = {
  bhuj: { x: 82, y: 112, label: "Bhuj", hub: true },
  gandhidham: { x: 112, y: 128, label: "Gandhidham" },
  mundra: { x: 102, y: 150, label: "Mundra" },
  dwarka: { x: 76, y: 196, label: "Dwarka" },
  jamnagar: { x: 152, y: 194, label: "Jamnagar" },
  porbandar: { x: 102, y: 242, label: "Porbandar" },
  somnath: { x: 162, y: 288, label: "Somnath" },
  veraval: { x: 162, y: 288, label: "Veraval" },
  junagadh: { x: 178, y: 254, label: "Junagadh" },
  jetpur: { x: 204, y: 234, label: "Jetpur" },
  rajkot: { x: 222, y: 196, label: "Rajkot", hub: true },
  morbi: { x: 220, y: 156, label: "Morbi" },
  surendranagar: { x: 294, y: 166, label: "Surendranagar" },
  botad: { x: 274, y: 210, label: "Botad" },
  amreli: { x: 244, y: 256, label: "Amreli" },
  pipavav: { x: 258, y: 290, label: "Pipavav" },
  bhavnagar: { x: 300, y: 244, label: "Bhavnagar" },
  alang: { x: 318, y: 266, label: "Alang" },
  patan: { x: 344, y: 74, label: "Patan" },
  palanpur: { x: 382, y: 44, label: "Palanpur" },
  himatnagar: { x: 438, y: 74, label: "Himatnagar" },
  himmatnagar: { x: 438, y: 74, label: "Himmatnagar" },
  idar: { x: 462, y: 50, label: "Idar" },
  modasa: { x: 482, y: 88, label: "Modasa" },
  mehsana: { x: 384, y: 84, label: "Mehsana" },
  kadi: { x: 374, y: 106, label: "Kadi" },
  mansa: { x: 404, y: 100, label: "Mansa" },
  kalol: { x: 392, y: 118, label: "Kalol" },
  gandhinagar: { x: 416, y: 120, label: "Gandhinagar HQ", hub: true },
  sanand: { x: 376, y: 148, label: "Sanand" },
  ahmedabad: { x: 410, y: 146, label: "Ahmedabad", hub: true },
  vatva: { x: 422, y: 158, label: "Vatva" },
  nadiad: { x: 452, y: 162, label: "Nadiad" },
  anand: { x: 464, y: 178, label: "Anand" },
  lunawada: { x: 514, y: 114, label: "Lunawada" },
  godhra: { x: 526, y: 152, label: "Godhra" },
  dahod: { x: 582, y: 146, label: "Dahod" },
  chhota: { x: 562, y: 194, label: "Chhota Udaipur" },
  baroda: { x: 486, y: 196, label: "Vadodara", hub: true },
  rajpipla: { x: 518, y: 230, label: "Rajpipla" },
  bharuch: { x: 472, y: 238, label: "Bharuch" },
  ankleshwar: { x: 482, y: 250, label: "Ankleshwar" },
  hazira: { x: 444, y: 274, label: "Hazira" },
  surat: { x: 462, y: 274, label: "Surat", hub: true },
  vyara: { x: 516, y: 274, label: "Vyara" },
  navsari: { x: 466, y: 290, label: "Navsari" },
  ahwa: { x: 534, y: 300, label: "Ahwa" },
  valsad: { x: 468, y: 304, label: "Valsad" },
  vapi: { x: 476, y: 318, label: "Vapi" },
};

function resolveNode(name: string, fallbackSeed: number): NodeCoord {
  const lower = name.toLowerCase();
  for (const key of Object.keys(GUJARAT_NODES)) {
    if (lower.includes(key)) return GUJARAT_NODES[key];
  }
  if (lower.includes("vadodara")) return GUJARAT_NODES.baroda;
  // Deterministic fallback inside central network
  const x = 320 + ((fallbackSeed * 47) % 180);
  const y = 90 + ((fallbackSeed * 31) % 160);
  return { x, y, label: name };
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
  const [filterMode, setFilterMode] = useState<"active" | "all">("all");
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const firstActive = trips.find((t) => {
      const s = normalizeTripStatus(t.status);
      return s === "In Transit" || s === "Dispatched";
    });
    return firstActive?.id ?? trips[0]?.id ?? null;
  });

  const visibleTrips = useMemo(() => {
    if (filterMode === "active") {
      return trips.filter((t) => {
        const s = normalizeTripStatus(t.status);
        return s === "In Transit" || s === "Dispatched" || s === "Draft";
      });
    }
    return trips;
  }, [trips, filterMode]);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedId) ?? visibleTrips[0] ?? null,
    [trips, selectedId, visibleTrips]
  );

  const activeCount = trips.filter((t) => {
    const s = normalizeTripStatus(t.status);
    return s === "In Transit" || s === "Dispatched";
  }).length;

  return (
    <div className="panel rounded-[8px] flex flex-col overflow-hidden h-full">
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-[var(--to-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--to-surface-elevated)]/60">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
              Gujarat Corridor Network
            </h3>
            <span className="font-mono-tech text-[9px] uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-border-strong)] text-[var(--to-text-muted)]">
              Schematic · Not Live GPS
            </span>
          </div>
          <p className="text-[11px] text-[var(--to-text-muted)] mt-0.5">
            Planned & recorded routes from DB ({activeCount} active corridor{activeCount === 1 ? "" : "s"})
          </p>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-[5px] bg-[var(--to-bg)] border border-[var(--to-border)]">
          <button
            type="button"
            onClick={() => setFilterMode("active")}
            className={`px-2.5 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
              filterMode === "active"
                ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-semibold"
                : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={`px-2.5 py-1 text-[10px] font-mono-tech uppercase rounded-[3px] transition-colors cursor-pointer ${
              filterMode === "all"
                ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-semibold"
                : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
            }`}
          >
            All ({trips.length})
          </button>
        </div>
      </div>

      {/* SVG Map Surface */}
      <div className="relative flex-1 bg-[var(--to-bg-subtle)] bg-highway-grid min-h-[240px]">
        <svg
          viewBox="0 0 680 330"
          className="w-full h-full max-h-[340px]"
          role="img"
          aria-label="Schematic Gujarat logistics route map"
        >
          {/* Stylized Gujarat peninsula silhouette */}
          <path
            d="M42 134L98 92L166 102L218 118L268 88L326 42L432 22L494 66L558 106L612 138L590 198L532 214L508 258L498 320L446 318L442 254L412 228L364 218L332 256L282 298L192 298L114 256L84 216L138 190L128 164L68 158Z"
            fill="var(--to-surface)"
            fillOpacity="0.65"
            stroke="var(--to-border-strong)"
            strokeWidth="1.2"
          />

          {/* Subtle backbone highway grid */}
          <path
            d="M382 44L384 84L416 120L410 146L464 178L486 196L472 238L462 274L476 316"
            fill="none"
            stroke="var(--to-border)"
            strokeWidth="2"
          />
          <path
            d="M112 122L220 156L222 196L376 148L410 146L526 152L582 146"
            fill="none"
            stroke="var(--to-border)"
            strokeWidth="1.5"
          />

          {/* Route arcs for trips */}
          {visibleTrips.map((trip) => {
            const from = resolveNode(trip.source, trip.id * 3);
            const to = resolveNode(trip.destination, trip.id * 5);
            const st = normalizeTripStatus(trip.status);
            const isActive = st === "In Transit" || st === "Dispatched";
            const isSelected = selectedTrip?.id === trip.id;
            const stroke = getStrokeColor(trip.status);

            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2 - Math.min(34, Math.hypot(to.x - from.x, to.y - from.y) * 0.18);
            const d = `M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`;

            return (
              <g
                key={trip.id}
                onClick={() => {
                  setSelectedId(trip.id);
                  onSelectTrip?.(trip.id);
                }}
                className="cursor-pointer"
              >
                {/* Invisible wider click target */}
                <path d={d} fill="none" stroke="transparent" strokeWidth="14" />
                {/* Base corridor */}
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeOpacity={isSelected ? 0.95 : isActive ? 0.72 : 0.25}
                  strokeWidth={isSelected ? 3 : isActive ? 2 : 1.3}
                  strokeDasharray={st === "Draft" ? "4 5" : undefined}
                />
                {/* Animated flow on active/selected corridors */}
                {(isActive || isSelected) && (
                  <path
                    d={d}
                    fill="none"
                    stroke={isSelected ? "#FFFFFF" : stroke}
                    strokeOpacity={isSelected ? 0.8 : 0.9}
                    strokeWidth={isSelected ? 1.8 : 1.6}
                    className="animate-route-dash"
                  />
                )}
              </g>
            );
          })}

          {/* Major Hub Markers */}
          {Object.entries(GUJARAT_NODES)
            .filter(([, node]) => node.hub)
            .map(([key, node]) => (
              <g key={key}>
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={key === "gandhinagar" ? 7 : 4.5}
                  fill={key === "gandhinagar" ? "var(--to-accent-fill)" : "var(--to-surface)"}
                  fillOpacity={key === "gandhinagar" ? 0.22 : 1}
                  stroke={key === "gandhinagar" ? "var(--to-accent-text)" : "var(--to-text-muted)"}
                  strokeWidth="1.4"
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={key === "gandhinagar" ? 3 : 2}
                  fill={key === "gandhinagar" ? "var(--to-accent-text)" : "var(--to-text-muted)"}
                />
                <text
                  x={node.x + 8}
                  y={node.y + 3}
                  fontSize="9"
                  fill="var(--to-text-muted)"
                  className="font-mono-tech select-none"
                >
                  {node.label}
                </text>
              </g>
            ))}

          {/* Highlighted Selected Route Endpoints */}
          {selectedTrip && (() => {
            const from = resolveNode(selectedTrip.source, selectedTrip.id * 3);
            const to = resolveNode(selectedTrip.destination, selectedTrip.id * 5);
            return (
              <g>
                <circle cx={from.x} cy={from.y} r="9" fill="var(--to-accent-fill)" fillOpacity="0.3" className="animate-beacon" />
                <circle cx={from.x} cy={from.y} r="4.5" fill="var(--to-accent-fill)" stroke="#080D11" strokeWidth="1.5" />
                <circle cx={to.x} cy={to.y} r="9" fill="var(--to-cyan)" fillOpacity="0.3" className="animate-beacon" />
                <circle cx={to.x} cy={to.y} r="4.5" fill="var(--to-cyan)" stroke="#080D11" strokeWidth="1.5" />
              </g>
            );
          })()}
        </svg>

        {/* Map Legend */}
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
