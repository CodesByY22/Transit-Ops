"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createVehicle,
  deleteVehicle,
  retireVehicle,
  updateVehicle,
} from "@/features/fleet/actions";
import {
  calculateTripEstimatedRevenue,
  computeTripMatchedFuelEfficiency,
  formatINR,
} from "@/lib/domain";
import { useToast } from "@/components/Toast";
import { StatusBadge } from "@/components/StatusBadge";
import { VehicleSilhouette } from "@/components/VehicleSilhouette";
import {
  AlertCircle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Fuel,
  Gauge,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Plus,
  Route,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

interface VehicleItem {
  id: number;
  registrationNumber: string;
  model: string;
  type: string;
  maxCapacity: number;
  odometer: number;
  acquisitionCost: number;
  status: string;
  region: string | null;
  fuelLogs: { id: number; liters: number; cost: number; date: string }[];
  maintenanceLogs: {
    id: number;
    description: string;
    cost: number;
    startDate: string;
    endDate: string | null;
    status: string;
  }[];
  trips: {
    id: number;
    source: string;
    destination: string;
    cargoWeight: number;
    plannedDistance: number;
    fuelConsumed: number | null;
    status: string;
  }[];
}

function getVehicleStats(v: VehicleItem) {
  const fuelCost = v.fuelLogs.reduce((s, f) => s + f.cost, 0);
  const maintCost = v.maintenanceLogs.reduce((s, m) => s + m.cost, 0);
  const completed = v.trips.filter((t) => t.status === "Completed");
  const revenue = completed.reduce(
    (s, t) => s + calculateTripEstimatedRevenue(t.cargoWeight, t.plannedDistance),
    0
  );
  const netProfit = revenue - (fuelCost + maintCost);
  const roi = v.acquisitionCost > 0 ? (netProfit / v.acquisitionCost) * 100 : 0;
  const eff = computeTripMatchedFuelEfficiency(completed);
  return { fuelCost, maintCost, revenue, netProfit, roi, efficiency: eff.kmPerLiter, completedCount: completed.length };
}

export default function FleetClient({
  initialVehicles,
  canEdit,
  canDelete,
}: {
  initialVehicles: VehicleItem[];
  canEdit: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [viewMode, setViewMode] = useState<"garage" | "table">("garage");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = viewMode === "garage" ? 6 : 8;

  const [selectedVehicle, setSelectedVehicle] = useState<VehicleItem | null>(null);
  const [drawerMode, setDrawerMode] = useState<"none" | "detail" | "add" | "edit">("none");
  const [retireTarget, setRetireTarget] = useState<VehicleItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VehicleItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("add") === "1" && canEdit) {
      setFormError(null);
      setDrawerMode("add");
    }
  }, [searchParams, canEdit]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialVehicles.filter((v) => {
      const matchQ =
        !q ||
        v.registrationNumber.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        (v.region?.toLowerCase().includes(q) ?? false);
      const matchT = typeFilter === "All" || v.type === typeFilter;
      const matchS = statusFilter === "All" || v.status === statusFilter;
      return matchQ && matchT && matchS;
    });
  }, [initialVehicles, searchQuery, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const summary = useMemo(() => ({
    total: initialVehicles.length,
    available: initialVehicles.filter((v) => v.status === "Available").length,
    onTrip: initialVehicles.filter((v) => v.status === "On Trip").length,
    inShop: initialVehicles.filter((v) => v.status === "In Shop").length,
    retired: initialVehicles.filter((v) => v.status === "Retired").length,
  }), [initialVehicles]);

  const handleAddSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createVehicle(null, fd);
      if (res.success) {
        showToast("success", "Vehicle Registered", `${fd.get("registrationNumber")} added to Digital Garage.`);
        setDrawerMode("none");
        router.refresh();
      } else {
        setFormError(res.error || "Unable to register vehicle.");
      }
    });
  };

  const handleEditSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateVehicle(selectedVehicle.id, fd);
      if (res.success) {
        showToast("success", "Vehicle Updated", `${selectedVehicle.registrationNumber} saved.`);
        setDrawerMode("none");
        router.refresh();
      } else {
        setFormError(res.error || "Unable to update vehicle.");
      }
    });
  };

  const handleRetire = () => {
    if (!retireTarget) return;
    startTransition(async () => {
      const res = await retireVehicle(retireTarget.id);
      if (res.success) {
        showToast("info", "Vehicle Retired", `${retireTarget.registrationNumber} archived with history intact.`);
        setRetireTarget(null);
        setDrawerMode("none");
        router.refresh();
      } else {
        showToast("error", "Cannot Retire", res.error || "Error retiring vehicle.");
      }
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteVehicle(deleteTarget.id);
      if (res.success) {
        showToast("success", "Vehicle Deleted", `${deleteTarget.registrationNumber} removed.`);
        setDeleteTarget(null);
        setDrawerMode("none");
        router.refresh();
      } else {
        showToast("error", "Delete Blocked", res.error || "Historical records exist.");
        setDeleteTarget(null);
      }
    });
  };

  const inputClass =
    "w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]";

  return (
    <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-4">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          {[
            { label: "Total Assets", value: summary.total, color: "var(--to-text)" },
            { label: "Available", value: summary.available, color: "var(--to-accent-text)" },
            { label: "On Trip", value: summary.onTrip, color: "var(--to-cyan)" },
            { label: "In Shop", value: summary.inShop, color: "var(--to-amber)" },
            { label: "Retired", value: summary.retired, color: "var(--to-red)" },
          ].map((s) => (
            <div key={s.label} className="flex items-baseline gap-1.5">
              <span className="font-display text-xl font-bold tabular-nums" style={{ color: s.color }}>
                {s.value}
              </span>
              <span className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                {s.label}
              </span>
            </div>
          ))}
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setSelectedVehicle(null);
              setDrawerMode("add");
            }}
            className="btn-lime h-9.5 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer self-start"
          >
            <Plus className="h-4 w-4" /> Register Vehicle
          </button>
        )}
      </div>

      {/* Controls Toolbar */}
      <div className="panel rounded-[6px] p-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-[var(--to-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search registration, model, region…"
            className="w-full h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] pl-8.5 pr-3 text-xs text-[var(--to-text)] placeholder-[var(--to-text-subtle)] focus:outline-none focus:border-[var(--to-accent-text)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-2.5 text-xs text-[var(--to-text)]"
          >
            <option value="All">All Types</option>
            <option value="Truck">Heavy Truck</option>
            <option value="Mini">Mini Truck</option>
            <option value="Van">Cargo Van</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-2.5 text-xs text-[var(--to-text)]"
          >
            <option value="All">All Statuses</option>
            <option value="Available">Available</option>
            <option value="On Trip">On Trip</option>
            <option value="In Shop">In Shop</option>
            <option value="Retired">Retired</option>
          </select>

          {/* View Mode Toggle */}
          <div className="flex items-center p-0.5 rounded-[5px] bg-[var(--to-bg)] border border-[var(--to-border)]">
            <button
              type="button"
              onClick={() => { setViewMode("garage"); setPage(1); }}
              className={`h-7.5 px-2.5 rounded-[3px] text-[11px] font-mono-tech uppercase inline-flex items-center gap-1 cursor-pointer ${
                viewMode === "garage"
                  ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Garage
            </button>
            <button
              type="button"
              onClick={() => { setViewMode("table"); setPage(1); }}
              className={`h-7.5 px-2.5 rounded-[3px] text-[11px] font-mono-tech uppercase inline-flex items-center gap-1 cursor-pointer ${
                viewMode === "table"
                  ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
          </div>
        </div>
      </div>

      {/* GARAGE VISUAL VIEW */}
      {viewMode === "garage" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginated.map((v) => {
            const st = getVehicleStats(v);
            return (
              <div
                key={v.id}
                onClick={() => {
                  setSelectedVehicle(v);
                  setDrawerMode("detail");
                }}
                className="panel rounded-[8px] overflow-hidden cursor-pointer hover:border-[var(--to-accent-border)] transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="px-4 py-3 border-b border-[var(--to-border)] flex items-center justify-between gap-2 bg-[var(--to-surface-elevated)]/60">
                    <div>
                      <span className="font-mono-tech text-sm font-bold text-[var(--to-text)] group-hover:text-[var(--to-accent-text)] transition-colors">
                        {v.registrationNumber}
                      </span>
                      <p className="text-[11px] text-[var(--to-text-muted)]">
                        {v.model} · {v.type}
                      </p>
                    </div>
                    <StatusBadge status={v.status} />
                  </div>

                  {/* Distinct Vehicle Silhouette Bay */}
                  <div className="px-5 py-4 bg-[var(--to-bg-subtle)] bg-topo-dots flex items-center justify-center border-b border-[var(--to-border)]">
                    <VehicleSilhouette type={v.type} status={v.status} className="w-full max-w-[230px] h-18" />
                  </div>
                </div>

                {/* Spec Readouts */}
                <div className="p-4 grid grid-cols-3 gap-2 font-mono-tech text-[11px]">
                  <div>
                    <p className="text-[9.5px] uppercase text-[var(--to-text-subtle)]">Payload</p>
                    <p className="font-bold text-[var(--to-text)] tabular-nums mt-0.5">
                      {v.maxCapacity.toLocaleString("en-IN")} kg
                    </p>
                  </div>
                  <div>
                    <p className="text-[9.5px] uppercase text-[var(--to-text-subtle)]">Odometer</p>
                    <p className="font-bold text-[var(--to-text)] tabular-nums mt-0.5">
                      {v.odometer.toLocaleString("en-IN")} km
                    </p>
                  </div>
                  <div>
                    <p className="text-[9.5px] uppercase text-[var(--to-text-subtle)]">ROI</p>
                    <p
                      className="font-bold tabular-nums mt-0.5"
                      style={{ color: st.roi >= 0 ? "var(--to-accent-text)" : "var(--to-red)" }}
                    >
                      {st.roi.toFixed(1)}%
                    </p>
                  </div>
                  <div className="col-span-3 pt-2 border-t border-[var(--to-border)] flex items-center justify-between text-[10.5px] text-[var(--to-text-muted)]">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {v.region || "Unassigned"}
                    </span>
                    <span>
                      Eff: {st.efficiency !== null ? `${st.efficiency} km/L` : "N/A"} · Maint {formatINR(st.maintCost)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
          {paginated.length === 0 && (
            <div className="col-span-full panel rounded-[8px] py-12 text-center text-xs text-[var(--to-text-muted)]">
              No vehicles match your search criteria.
            </div>
          )}
        </div>
      ) : (
        /* COMPACT OPERATIONAL TABLE */
        <div className="panel rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
                <tr>
                  <th className="py-3 px-4">Registration</th>
                  <th className="py-3 px-4">Model / Type</th>
                  <th className="py-3 px-4">Region</th>
                  <th className="py-3 px-4">Payload</th>
                  <th className="py-3 px-4">Odometer</th>
                  <th className="py-3 px-4">Acq. Cost</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--to-border)]">
                {paginated.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => { setSelectedVehicle(v); setDrawerMode("detail"); }}
                    className="hover:bg-[var(--to-surface-hover)] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono-tech font-bold text-[var(--to-text)]">
                      {v.registrationNumber}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-[var(--to-text)]">{v.model}</span>
                      <span className="ml-2 font-mono-tech text-[10px] text-[var(--to-text-muted)]">{v.type}</span>
                    </td>
                    <td className="py-3 px-4 text-[var(--to-text-muted)]">{v.region || "—"}</td>
                    <td className="py-3 px-4 font-mono-tech tabular-nums">{v.maxCapacity.toLocaleString("en-IN")} kg</td>
                    <td className="py-3 px-4 font-mono-tech tabular-nums">{v.odometer.toLocaleString("en-IN")} km</td>
                    <td className="py-3 px-4 font-mono-tech tabular-nums">{formatINR(v.acquisitionCost)}</td>
                    <td className="py-3 px-4"><StatusBadge status={v.status} /></td>
                    <td className="py-3 px-4 text-right space-x-1.5" onClick={(e) => e.stopPropagation()}>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => { setSelectedVehicle(v); setFormError(null); setDrawerMode("edit"); }}
                          className="p-1.5 rounded-[4px] border border-[var(--to-border)] text-[var(--to-text-muted)] hover:text-[var(--to-accent-text)] cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canEdit && v.status !== "Retired" && (
                        <button
                          type="button"
                          onClick={() => setRetireTarget(v)}
                          className="p-1.5 rounded-[4px] border border-[var(--to-border)] text-[var(--to-text-muted)] hover:text-[var(--to-amber)] cursor-pointer"
                          title="Retire Vehicle"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-1">
          <span className="font-mono-tech text-[11px] text-[var(--to-text-muted)]">
            Page {safePage} of {totalPages} · {filtered.length} vehicles
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => setPage((p) => p - 1)}
              className="panel h-8 w-8 rounded-[4px] flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="panel h-8 w-8 rounded-[4px] flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* DETAIL SLIDE-OVER DRAWER */}
      {drawerMode === "detail" && selectedVehicle && (() => {
        const st = getVehicleStats(selectedVehicle);
        return (
          <div className="fixed inset-0 z-50 flex justify-end bg-[#080D11]/70 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setDrawerMode("none")} />
            <div className="relative w-full max-w-lg bg-[var(--to-surface)] border-l border-[var(--to-border-strong)] h-full flex flex-col animate-drawer-in">
              <div className="px-5 py-4 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-base font-bold text-[var(--to-text)]">
                      {selectedVehicle.registrationNumber}
                    </span>
                    <StatusBadge status={selectedVehicle.status} />
                  </div>
                  <p className="text-xs text-[var(--to-text-muted)] mt-0.5">
                    {selectedVehicle.model} · {selectedVehicle.type} · {selectedVehicle.region || "Unassigned"}
                  </p>
                </div>
                <button type="button" onClick={() => setDrawerMode("none")} className="p-1 text-[var(--to-text-muted)] cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="panel-elevated rounded-[6px] p-4 bg-topo-dots">
                  <VehicleSilhouette type={selectedVehicle.type} status={selectedVehicle.status} className="w-full h-22" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-tech">
                  <div className="panel-elevated rounded-[5px] p-3">
                    <Gauge className="h-3.5 w-3.5 text-[var(--to-cyan)]" />
                    <p className="text-[9.5px] uppercase text-[var(--to-text-muted)] mt-1.5">Odometer</p>
                    <p className="text-xs font-bold text-[var(--to-text)]">{selectedVehicle.odometer.toLocaleString("en-IN")} km</p>
                  </div>
                  <div className="panel-elevated rounded-[5px] p-3">
                    <Fuel className="h-3.5 w-3.5 text-[var(--to-accent-text)]" />
                    <p className="text-[9.5px] uppercase text-[var(--to-text-muted)] mt-1.5">Efficiency*</p>
                    <p className="text-xs font-bold text-[var(--to-text)]">{st.efficiency !== null ? `${st.efficiency} km/L` : "N/A"}</p>
                  </div>
                  <div className="panel-elevated rounded-[5px] p-3">
                    <Route className="h-3.5 w-3.5 text-[var(--to-emerald)]" />
                    <p className="text-[9.5px] uppercase text-[var(--to-text-muted)] mt-1.5">Trips</p>
                    <p className="text-xs font-bold text-[var(--to-text)]">{selectedVehicle.trips.length} ({st.completedCount} done)</p>
                  </div>
                  <div className="panel-elevated rounded-[5px] p-3">
                    <Wrench className="h-3.5 w-3.5 text-[var(--to-amber)]" />
                    <p className="text-[9.5px] uppercase text-[var(--to-text-muted)] mt-1.5">ROI (Est.)</p>
                    <p className="text-xs font-bold" style={{ color: st.roi >= 0 ? "var(--to-accent-text)" : "var(--to-red)" }}>
                      {st.roi.toFixed(1)}%
                    </p>
                  </div>
                </div>

                {/* Financial Ledger */}
                <div className="panel-elevated rounded-[6px] p-4 space-y-2 text-xs">
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                    Financial Summary
                  </p>
                  <div className="flex justify-between py-1 border-b border-[var(--to-border)]">
                    <span className="text-[var(--to-text-muted)]">Acquisition Cost</span>
                    <span className="font-mono-tech font-semibold">{formatINR(selectedVehicle.acquisitionCost)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[var(--to-border)]">
                    <span className="text-[var(--to-text-muted)]">Estimated Trip Revenue</span>
                    <span className="font-mono-tech font-semibold text-[var(--to-accent-text)]">{formatINR(st.revenue)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[var(--to-border)]">
                    <span className="text-[var(--to-text-muted)]">Total Fuel Receipts ({selectedVehicle.fuelLogs.length})</span>
                    <span className="font-mono-tech text-[var(--to-red)]">-{formatINR(st.fuelCost)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[var(--to-border)]">
                    <span className="text-[var(--to-text-muted)]">Total Maintenance ({selectedVehicle.maintenanceLogs.length})</span>
                    <span className="font-mono-tech text-[var(--to-amber)]">-{formatINR(st.maintCost)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 font-semibold">
                    <span>Net Operating Return</span>
                    <span className="font-mono-tech" style={{ color: st.netProfit >= 0 ? "var(--to-accent-text)" : "var(--to-red)" }}>
                      {formatINR(st.netProfit)}
                    </span>
                  </div>
                </div>

                {/* Trip History */}
                <div className="space-y-2">
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                    Recent Trips ({selectedVehicle.trips.length})
                  </p>
                  {selectedVehicle.trips.length === 0 ? (
                    <p className="text-xs text-[var(--to-text-subtle)]">No recorded trips.</p>
                  ) : (
                    <div className="divide-y divide-[var(--to-border)] border border-[var(--to-border)] rounded-[6px] overflow-hidden">
                      {selectedVehicle.trips.slice(0, 5).map((t) => (
                        <div key={t.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-[var(--to-surface-elevated)]">
                          <div className="min-w-0">
                            <span className="font-mono-tech font-bold text-[var(--to-text)] mr-2">TR{String(t.id).padStart(3, "0")}</span>
                            <span className="text-[var(--to-text-muted)] truncate">{t.source} → {t.destination}</span>
                          </div>
                          <StatusBadge status={t.status} normalizeTrip />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Maintenance History */}
                <div className="space-y-2">
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                    Workshop History ({selectedVehicle.maintenanceLogs.length})
                  </p>
                  {selectedVehicle.maintenanceLogs.length === 0 ? (
                    <p className="text-xs text-[var(--to-text-subtle)]">No maintenance tickets logged.</p>
                  ) : (
                    <div className="divide-y divide-[var(--to-border)] border border-[var(--to-border)] rounded-[6px] overflow-hidden">
                      {selectedVehicle.maintenanceLogs.slice(0, 4).map((m) => (
                        <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-[var(--to-surface-elevated)]">
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--to-text)] truncate">{m.description}</p>
                            <p className="font-mono-tech text-[10px] text-[var(--to-text-muted)]">{formatINR(m.cost)}</p>
                          </div>
                          <StatusBadge status={m.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-[10px] font-mono-tech text-[var(--to-text-subtle)]">
                  *Efficiency calculated strictly from completed trips with matched fuelConsumed values.
                </p>
              </div>

              {canEdit && (
                <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setFormError(null); setDrawerMode("edit"); }}
                    className="btn-lime flex-1 h-9 rounded-[5px] text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit2 className="h-3.5 w-3.5" /> Edit Specs
                  </button>
                  {selectedVehicle.status !== "Retired" && (
                    <button
                      type="button"
                      onClick={() => setRetireTarget(selectedVehicle)}
                      className="h-9 px-3 rounded-[5px] border border-[var(--to-amber)]/40 text-[var(--to-amber)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" /> Retire
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(selectedVehicle)}
                      className="h-9 px-3 rounded-[5px] border border-[var(--to-red)]/35 text-[var(--to-red)] text-xs inline-flex items-center gap-1 cursor-pointer"
                      title="Delete (only allowed if no history)"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ADD / EDIT VEHICLE DRAWER */}
      {(drawerMode === "add" || (drawerMode === "edit" && selectedVehicle)) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#080D11]/70 backdrop-blur-xs">
          <div className="absolute inset-0" onClick={() => setDrawerMode("none")} />
          <form
            onSubmit={drawerMode === "add" ? handleAddSubmit : handleEditSubmit}
            className="relative w-full max-w-md bg-[var(--to-surface)] border-l border-[var(--to-border-strong)] h-full flex flex-col animate-drawer-in"
          >
            <div className="px-5 py-4 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]">
              <div>
                <p className="font-mono-tech text-[10px] uppercase text-[var(--to-accent-text)]">
                  {drawerMode === "add" ? "New Asset Entry" : `Edit ${selectedVehicle?.registrationNumber}`}
                </p>
                <h3 className="font-display text-sm font-bold text-[var(--to-text)]">
                  {drawerMode === "add" ? "Register Fleet Vehicle" : "Update Vehicle Specification"}
                </h3>
              </div>
              <button type="button" onClick={() => setDrawerMode("none")} className="p-1 text-[var(--to-text-muted)] cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-[5px] bg-[var(--to-red-soft)] border border-[var(--to-red)]/35 text-xs text-[var(--to-red)] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Registration Number</label>
                <input name="registrationNumber" required defaultValue={selectedVehicle?.registrationNumber || ""} placeholder="GJ01AB1234" className={`${inputClass} font-mono-tech uppercase`} />
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Vehicle Model</label>
                <input name="model" required defaultValue={selectedVehicle?.model || ""} placeholder="TRUCK-12" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Type</label>
                  <select name="type" defaultValue={selectedVehicle?.type || "Truck"} className={inputClass}>
                    <option value="Truck">Heavy Truck</option>
                    <option value="Mini">Mini Truck</option>
                    <option value="Van">Cargo Van</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Region</label>
                  <select name="region" defaultValue={selectedVehicle?.region || "West"} className={inputClass}>
                    <option value="North">North</option>
                    <option value="South">South</option>
                    <option value="East">East</option>
                    <option value="West">West</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Max Payload (kg)</label>
                  <input name="maxCapacity" type="number" min="1" required defaultValue={selectedVehicle?.maxCapacity || ""} className={`${inputClass} font-mono-tech`} />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Odometer (km)</label>
                  <input name="odometer" type="number" min="0" required defaultValue={selectedVehicle?.odometer ?? 0} className={`${inputClass} font-mono-tech`} />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Acquisition Cost (INR ₹)</label>
                <input name="acquisitionCost" type="number" min="1" required defaultValue={selectedVehicle?.acquisitionCost || ""} className={`${inputClass} font-mono-tech`} />
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Operational Status</label>
                <select name="status" defaultValue={selectedVehicle?.status || "Available"} className={inputClass}>
                  <option value="Available">Available</option>
                  {drawerMode === "edit" && selectedVehicle?.status === "On Trip" && (
                    <option value="On Trip">On Trip (managed by dispatch)</option>
                  )}
                  <option value="In Shop">In Shop</option>
                  <option value="Retired">Retired</option>
                </select>
                <p className="text-[10.5px] text-[var(--to-text-subtle)]">
                  Status changes conflicting with active trips or workshop tickets are blocked server-side.
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex justify-end gap-2">
              <button type="button" onClick={() => setDrawerMode("none")} className="h-9 px-3.5 rounded-[5px] border border-[var(--to-border-strong)] text-xs text-[var(--to-text-muted)] cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={isPending} className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer">
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {drawerMode === "add" ? "Register Vehicle" : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RETIRE CONFIRM */}
      {retireTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#080D11]/70 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] p-5 space-y-4 shadow-2xl">
            <h4 className="font-display text-sm font-bold text-[var(--to-text)]">Retire {retireTarget.registrationNumber}?</h4>
            <p className="text-xs text-[var(--to-text-muted)] leading-relaxed">
              Marks this vehicle Retired (blocked from future dispatch) while preserving all historical trips, fuel receipts, and maintenance records.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRetireTarget(null)} className="h-8.5 px-3 rounded-[5px] border border-[var(--to-border-strong)] text-xs cursor-pointer">Cancel</button>
              <button type="button" disabled={isPending} onClick={handleRetire} className="h-8.5 px-3.5 rounded-[5px] bg-[var(--to-amber)] text-[#080D11] text-xs font-bold cursor-pointer">
                Confirm Retire
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GUARDED DELETE CONFIRM */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#080D11]/70 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] p-5 space-y-4 shadow-2xl">
            <h4 className="font-display text-sm font-bold text-[var(--to-text)]">Delete {deleteTarget.registrationNumber}?</h4>
            <p className="text-xs text-[var(--to-text-muted)] leading-relaxed">
              Permanent deletion is only allowed when zero trips, fuel receipts, or service tickets reference this vehicle. Otherwise use <strong>Retire</strong>.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-8.5 px-3 rounded-[5px] border border-[var(--to-border-strong)] text-xs cursor-pointer">Cancel</button>
              <button type="button" disabled={isPending} onClick={handleDelete} className="h-8.5 px-3.5 rounded-[5px] bg-[var(--to-red)] text-white text-xs font-bold cursor-pointer">
                Try Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
