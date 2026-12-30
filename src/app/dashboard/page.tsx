import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import SidebarLayout from "@/components/SidebarLayout";
import DashboardFilters from "@/components/DashboardFilters";
import { UtilizationGauge } from "@/components/UtilizationGauge";
import { GujaratNetworkMap, type NetworkTripItem } from "@/components/GujaratNetworkMap";
import { StatusBadge } from "@/components/StatusBadge";
import { getActivityTimeline, getOperationalAlerts } from "@/lib/ops-data";
import { isActiveTripStatus, normalizeTripStatus } from "@/lib/domain";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Fuel,
  Info,
  Plus,
  Route,
  Truck,
  UserPlus,
  Wrench,
  XCircle,
} from "lucide-react";

interface DashboardPageProps {
  searchParams: Promise<{
    type?: string;
    status?: string;
    region?: string;
  }>;
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DashboardPage(props: DashboardPageProps) {
  const searchParams = await props.searchParams;
  const typeFilter = searchParams.type || "All";
  const statusFilter = searchParams.status || "All";
  const regionFilter = searchParams.region || "All";

  const [rawVehicles, rawDrivers, allTrips, alerts, activity] = await Promise.all([
    prisma.vehicle.findMany({ orderBy: { registrationNumber: "asc" } }),
    prisma.driver.findMany(),
    prisma.trip.findMany({
      include: { vehicle: true, driver: true },
      orderBy: { id: "desc" },
    }),
    getOperationalAlerts(),
    getActivityTimeline(7),
  ]);

  // Apply scope filters consistently
  const filteredVehicles = rawVehicles.filter((v) => {
    const matchType = typeFilter === "All" || v.type === typeFilter;
    const matchStatus = statusFilter === "All" || v.status === statusFilter;
    const matchRegion = regionFilter === "All" || v.region === regionFilter;
    return matchType && matchStatus && matchRegion;
  });

  const filteredTrips = allTrips.filter((t) => {
    const matchType = typeFilter === "All" || t.vehicle?.type === typeFilter;
    const matchStatus =
      statusFilter === "All" ||
      t.status === statusFilter ||
      (statusFilter === "On Trip" && normalizeTripStatus(t.status) === "In Transit") ||
      t.vehicle?.status === statusFilter;
    const matchRegion = regionFilter === "All" || t.vehicle?.region === regionFilter;
    return matchType && matchStatus && matchRegion;
  });

  // Prioritize active operations over historical records in the live board
  const statusPriority = (status: string) => {
    const s = normalizeTripStatus(status);
    if (s === "In Transit") return 0;
    if (s === "Dispatched") return 1;
    if (s === "Draft") return 2;
    if (s === "Completed") return 3;
    return 4;
  };
  const prioritizedTrips = [...filteredTrips].sort(
    (a, b) => statusPriority(a.status) - statusPriority(b.status) || b.id - a.id
  );

  // Core fleet metrics (all real DB values)
  const serviceableCount = filteredVehicles.filter((v) => v.status !== "Retired").length;
  const availableCount = filteredVehicles.filter((v) => v.status === "Available").length;
  const onTripCount = filteredVehicles.filter((v) => v.status === "On Trip").length;
  const inShopCount = filteredVehicles.filter((v) => v.status === "In Shop").length;
  const retiredCount = filteredVehicles.filter((v) => v.status === "Retired").length;
  const utilizationPct =
    serviceableCount > 0 ? Math.round((onTripCount / serviceableCount) * 100) : 0;

  const activeTripsCount = filteredTrips.filter((t) => isActiveTripStatus(t.status)).length;
  const pendingDraftsCount = filteredTrips.filter((t) => normalizeTripStatus(t.status) === "Draft").length;
  const driversOnDutyCount = rawDrivers.filter((d) => d.activeStatus === "On Trip").length;
  const criticalAlertCount = alerts.filter((a) => a.severity === "critical").length;

  const mapTrips: NetworkTripItem[] = filteredTrips.map((t) => ({
    id: t.id,
    source: t.source,
    destination: t.destination,
    status: t.status,
    cargoWeight: t.cargoWeight,
    plannedDistance: t.plannedDistance,
    eta: t.eta,
    vehicleLabel: t.vehicle ? `${t.vehicle.model} · ${t.vehicle.registrationNumber}` : null,
    driverName: t.driver ? t.driver.name : null,
  }));

  const statusDistribution = [
    { label: "Available", count: availableCount, color: "var(--to-accent-fill)" },
    { label: "On Trip", count: onTripCount, color: "var(--to-cyan)" },
    { label: "In Shop", count: inShopCount, color: "var(--to-amber)" },
    { label: "Retired", count: retiredCount, color: "var(--to-red)" },
  ];
  const maxStatusBase = Math.max(filteredVehicles.length, 1);

  return (
    <SidebarLayout activeTab="dashboard">
      <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-4">
        {/* Top Scope Strip + Quick Actions */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <DashboardFilters />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/trips?plan=1"
              className="btn-lime h-10 px-3.5 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" /> Plan Trip
            </Link>
            <Link
              href="/fleet?add=1"
              className="panel h-10 px-3 rounded-[5px] text-xs font-medium text-[var(--to-text)] hover:border-[var(--to-border-strong)] inline-flex items-center gap-1.5 transition-colors"
            >
              <Truck className="h-3.5 w-3.5 text-[var(--to-text-muted)]" /> Vehicle
            </Link>
            <Link
              href="/drivers?add=1"
              className="panel h-10 px-3 rounded-[5px] text-xs font-medium text-[var(--to-text)] hover:border-[var(--to-border-strong)] inline-flex items-center gap-1.5 transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5 text-[var(--to-text-muted)]" /> Driver
            </Link>
            <Link
              href="/maintenance?add=1"
              className="panel h-10 px-3 rounded-[5px] text-xs font-medium text-[var(--to-text)] hover:border-[var(--to-amber)]/50 inline-flex items-center gap-1.5 transition-colors"
            >
              <Wrench className="h-3.5 w-3.5 text-[var(--to-amber)]" /> Service
            </Link>
            <Link
              href="/expenses?add=fuel"
              className="panel h-10 px-3 rounded-[5px] text-xs font-medium text-[var(--to-text)] hover:border-[var(--to-cyan)]/50 inline-flex items-center gap-1.5 transition-colors"
            >
              <Fuel className="h-3.5 w-3.5 text-[var(--to-cyan)]" /> Fuel
            </Link>
          </div>
        </div>

        {/* Compact Operational Status Telemetry Strip (Not 7 identical rounded cards!) */}
        <div className="panel rounded-[6px] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[var(--to-border)] overflow-hidden">
          {[
            { label: "Dispatch Ready", value: availableCount, sub: "Available vehicles", color: "var(--to-accent-text)" },
            { label: "Active Trips", value: activeTripsCount, sub: "Dispatched & transit", color: "var(--to-cyan)" },
            { label: "Pending Drafts", value: pendingDraftsCount, sub: "Awaiting dispatch", color: "var(--to-text)" },
            { label: "In Workshop", value: inShopCount, sub: "Unavailable", color: "var(--to-amber)" },
            { label: "Drivers On Duty", value: driversOnDutyCount, sub: `of ${rawDrivers.length} registered`, color: "var(--to-emerald)" },
            { label: "Critical Alerts", value: criticalAlertCount, sub: `${alerts.length} total flags`, color: criticalAlertCount > 0 ? "var(--to-red)" : "var(--to-text-muted)" },
          ].map((stat) => (
            <div key={stat.label} className="px-4 py-3 flex flex-col justify-between bg-[var(--to-surface)]">
              <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                {stat.label}
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  className="font-display text-2xl font-bold tabular-nums leading-none"
                  style={{ color: stat.color }}
                >
                  {stat.value}
                </span>
                <span className="text-[10.5px] text-[var(--to-text-subtle)] truncate">{stat.sub}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Asymmetric Hero Row: Instrument Cluster + Interactive Gujarat Network Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-4">
            <UtilizationGauge
              percentage={utilizationPct}
              activeCount={onTripCount}
              serviceableCount={serviceableCount}
              availableCount={availableCount}
              inShopCount={inShopCount}
            />
          </div>
          <div className="lg:col-span-8">
            <GujaratNetworkMap trips={mapTrips} />
          </div>
        </div>

        {/* Operational Live Board + Actionable Alerts Rail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Live Dispatch Board */}
          <div className="lg:col-span-8 panel rounded-[8px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--to-border)] flex items-center justify-between gap-2 bg-[var(--to-surface-elevated)]/60">
              <div>
                <h2 className="font-display text-sm font-semibold text-[var(--to-text)]">
                  Operational Live Board
                </h2>
                <p className="text-[11px] text-[var(--to-text-muted)] mt-0.5">
                  Prioritizing active &amp; pending dispatches before completed history
                </p>
              </div>
              <Link
                href="/trips"
                className="font-mono-tech text-[11px] text-[var(--to-accent-text)] hover:underline inline-flex items-center gap-1"
              >
                All {filteredTrips.length} trips <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
                  <tr>
                    <th className="py-2.5 px-4">Trip</th>
                    <th className="py-2.5 px-4">Corridor</th>
                    <th className="py-2.5 px-4">Vehicle</th>
                    <th className="py-2.5 px-4">Driver</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">ETA / Dist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--to-border)]">
                  {prioritizedTrips.slice(0, 8).map((trip) => {
                    const tripCode = `TR${String(trip.id).padStart(3, "0")}`;
                    const canonical = normalizeTripStatus(trip.status);
                    return (
                      <tr
                        key={trip.id}
                        className="hover:bg-[var(--to-surface-hover)] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono-tech font-semibold text-[var(--to-text)] whitespace-nowrap">
                          {tripCode}
                        </td>
                        <td className="py-3 px-4 min-w-[180px]">
                          <div className="font-medium text-[var(--to-text)]">{trip.source}</div>
                          <div className="text-[11px] text-[var(--to-text-muted)] flex items-center gap-1 mt-0.5">
                            <ArrowRight className="h-2.5 w-2.5 text-[var(--to-cyan)]" />
                            {trip.destination}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {trip.vehicle ? (
                            <div>
                              <div className="font-medium text-[var(--to-text)]">{trip.vehicle.model}</div>
                              <div className="font-mono-tech text-[10.5px] text-[var(--to-text-muted)]">
                                {trip.vehicle.registrationNumber}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[var(--to-text-subtle)] font-mono-tech text-[11px]">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {trip.driver ? (
                            <div>
                              <div className="font-medium text-[var(--to-text)]">{trip.driver.name}</div>
                              <div className="font-mono-tech text-[10.5px] text-[var(--to-text-muted)]">
                                {trip.driver.licenseCategory} · {trip.driver.licenseNumber}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[var(--to-text-subtle)] font-mono-tech text-[11px]">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={trip.status} normalizeTrip />
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tech tabular-nums whitespace-nowrap">
                          <div className="text-[var(--to-text)] font-medium">
                            {canonical === "Completed" ? "Done" : trip.eta || "Pending"}
                          </div>
                          <div className="text-[10.5px] text-[var(--to-text-subtle)]">
                            {trip.plannedDistance} km
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {prioritizedTrips.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-[var(--to-text-muted)]">
                        No trips match the active scope filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Rail: Actionable Operational Alerts */}
          <div className="lg:col-span-4 space-y-4">
            <div className="panel rounded-[8px] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]/60">
                <h2 className="font-display text-sm font-semibold text-[var(--to-text)]">
                  Operational Alerts
                </h2>
                <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-border)] text-[var(--to-text-muted)]">
                  {alerts.length} OPEN
                </span>
              </div>

              <div className="divide-y divide-[var(--to-border)] max-h-[290px] overflow-y-auto">
                {alerts.length === 0 ? (
                  <div className="py-8 px-4 text-center space-y-1.5">
                    <CheckCircle2 className="h-5 w-5 text-[var(--to-accent-text)] mx-auto" />
                    <p className="text-xs font-medium text-[var(--to-text)]">All systems nominal</p>
                    <p className="text-[11px] text-[var(--to-text-muted)]">
                      No licence expiries, conflicts, or pending drafts detected.
                    </p>
                  </div>
                ) : (
                  alerts.slice(0, 6).map((alert) => (
                    <Link
                      key={alert.id}
                      href={alert.href}
                      className="flex items-start gap-2.5 px-4 py-3 hover:bg-[var(--to-surface-hover)] transition-colors"
                    >
                      {alert.severity === "critical" ? (
                        <XCircle className="h-4 w-4 text-[var(--to-red)] shrink-0 mt-0.5" />
                      ) : alert.severity === "warning" ? (
                        <AlertTriangle className="h-4 w-4 text-[var(--to-amber)] shrink-0 mt-0.5" />
                      ) : (
                        <Info className="h-4 w-4 text-[var(--to-cyan)] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[var(--to-text)] leading-snug">
                          {alert.title}
                        </p>
                        <p className="text-[11px] text-[var(--to-text-muted)] mt-0.5 leading-relaxed">
                          {alert.detail}
                        </p>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* Fleet Status Segmented Bar */}
            <div className="panel rounded-[8px] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
                  Fleet Distribution
                </h3>
                <span className="font-mono-tech text-[10px] text-[var(--to-text-muted)] tabular-nums">
                  {filteredVehicles.length} TOTAL
                </span>
              </div>

              {/* Segmented distribution rail */}
              <div className="h-3 w-full rounded-[3px] bg-[var(--to-bg)] border border-[var(--to-border)] overflow-hidden flex">
                {statusDistribution.map((s) =>
                  s.count > 0 ? (
                    <div
                      key={s.label}
                      className="h-full transition-all duration-500 border-r border-[var(--to-bg)] last:border-r-0"
                      style={{
                        width: `${(s.count / maxStatusBase) * 100}%`,
                        backgroundColor: s.color,
                      }}
                      title={`${s.label}: ${s.count}`}
                    />
                  ) : null
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                {statusDistribution.map((s) => (
                  <div
                    key={s.label}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-[4px] bg-[var(--to-bg-subtle)] border border-[var(--to-border)]"
                  >
                    <span className="flex items-center gap-1.5 text-[11px] text-[var(--to-text-muted)]">
                      <span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: s.color }} />
                      {s.label}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[var(--to-text)] tabular-nums">
                      {s.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Recorded Activity Timeline */}
        <div className="panel rounded-[8px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]/60">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--to-cyan)]" />
              <h2 className="font-display text-sm font-semibold text-[var(--to-text)]">
                Recorded Activity Timeline
              </h2>
            </div>
            <span className="font-mono-tech text-[10px] text-[var(--to-text-muted)]">
              Derived from live Trips, Service, Fuel &amp; Expense records
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--to-border)]">
            {activity.slice(0, 4).map((ev) => {
              const Icon =
                ev.type === "maintenance"
                  ? Wrench
                  : ev.type === "fuel"
                  ? Fuel
                  : ev.type === "trip_done"
                  ? CheckCircle2
                  : ev.type === "trip_cancelled"
                  ? XCircle
                  : Route;
              const color =
                ev.type === "maintenance"
                  ? "var(--to-amber)"
                  : ev.type === "fuel"
                  ? "var(--to-cyan)"
                  : ev.type === "trip_done"
                  ? "var(--to-accent-text)"
                  : ev.type === "trip_cancelled"
                  ? "var(--to-red)"
                  : "var(--to-emerald)";

              return (
                <Link
                  key={ev.id}
                  href={ev.href}
                  className="p-4 hover:bg-[var(--to-surface-hover)] transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      {ev.timestamp}
                    </span>
                    <span
                      className="font-mono-tech text-[11px] font-semibold tabular-nums"
                      style={{ color }}
                    >
                      {ev.meta}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--to-text)] truncate">{ev.title}</p>
                    <p className="text-[11px] text-[var(--to-text-muted)] truncate mt-0.5">{ev.subtitle}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
