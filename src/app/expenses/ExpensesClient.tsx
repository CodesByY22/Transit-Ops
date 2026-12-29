"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createExpenseLog, createFuelLog } from "@/features/expenses/actions";
import { formatCurrency } from "@/lib/domain";
import { useToast } from "@/components/Toast";
import { StatusBadge } from "@/components/StatusBadge";
import {
  AlertCircle,
  CreditCard,
  Fuel,
  Loader2,
  Search,
  Wrench,
  X,
} from "lucide-react";

interface VehicleLite {
  id: number;
  registrationNumber: string;
  model: string;
}

interface TripLite {
  id: number;
  source: string;
  destination: string;
}

interface FuelItem {
  id: number;
  vehicleId: number;
  liters: number;
  cost: number;
  date: string;
  vehicle: VehicleLite;
}

interface ExpenseItem {
  id: number;
  tripId: number;
  toll: number;
  other: number;
  maintenanceLinked: number;
  total: number;
  date: string;
  trip: TripLite & { vehicle?: VehicleLite | null };
}

interface MaintItem {
  id: number;
  description: string;
  cost: number;
  date: string;
  status: string;
  vehicle: VehicleLite;
}

export default function ExpensesClient({
  fuelLogs,
  expenses,
  maintenanceLogs,
  vehicles,
  trips,
  totals,
  currency,
  canWrite,
}: {
  fuelLogs: FuelItem[];
  expenses: ExpenseItem[];
  maintenanceLogs: MaintItem[];
  vehicles: VehicleLite[];
  trips: TripLite[];
  totals: { fuel: number; liters: number; maintenance: number; other: number; total: number };
  currency: string;
  canWrite: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [tab, setTab] = useState<"fuel" | "expense" | "maintenance">("fuel");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [modal, setModal] = useState<"none" | "fuel" | "expense">("none");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const addParam = searchParams.get("add");
    if (canWrite && (addParam === "fuel" || addParam === "expense")) {
      setFormError(null);
      setModal(addParam);
    }
  }, [searchParams, canWrite]);

  const avgFuelPrice = totals.liters > 0 ? totals.fuel / totals.liters : null;
  const totalBase = Math.max(1, totals.total);

  const inRange = useCallback(
    (iso: string) => {
      const d = new Date(iso);
      if (startDate && d < new Date(startDate)) return false;
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (d > end) return false;
      }
      return true;
    },
    [startDate, endDate]
  );

  const filteredFuel = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fuelLogs.filter(
      (l) =>
        inRange(l.date) &&
        (!q ||
          l.vehicle.registrationNumber.toLowerCase().includes(q) ||
          l.vehicle.model.toLowerCase().includes(q))
    );
  }, [fuelLogs, searchQuery, inRange]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter(
      (e) =>
        inRange(e.date) &&
        (!q ||
          `tr${String(e.tripId).padStart(3, "0")}`.includes(q) ||
          e.trip.source.toLowerCase().includes(q) ||
          e.trip.destination.toLowerCase().includes(q) ||
          (e.trip.vehicle?.registrationNumber.toLowerCase().includes(q) ?? false))
    );
  }, [expenses, searchQuery, inRange]);

  const filteredMaint = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return maintenanceLogs.filter(
      (m) =>
        inRange(m.date) &&
        (!q ||
          m.vehicle.registrationNumber.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q))
    );
  }, [maintenanceLogs, searchQuery, inRange]);

  const handleSubmitFuel = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createFuelLog(null, fd);
      if (res.success) {
        showToast("success", "Fuel Receipt Logged", "Ledger updated.");
        setModal("none");
        router.refresh();
      } else {
        setFormError(res.error || "Unable to save fuel log.");
      }
    });
  };

  const handleSubmitExpense = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createExpenseLog(null, fd);
      if (res.success) {
        showToast("success", "Expense Logged", "Trip expense recorded.");
        setModal("none");
        router.refresh();
      } else {
        setFormError(res.error || "Unable to save expense.");
      }
    });
  };

  const fmt = (n: number) => formatCurrency(n, currency);

  return (
    <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-4">
      {/* Primary Operational Cost Hero Ledger */}
      <div className="panel rounded-[8px] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--to-text-muted)]">
              Fleet-Wide Total Operating Outlay (No Double-Counting)
            </p>
            <div className="flex flex-wrap items-baseline gap-3 mt-1">
              <span className="font-display text-3xl md:text-4xl font-bold text-[var(--to-text)] tabular-nums">
                {fmt(totals.total)}
              </span>
              {avgFuelPrice !== null && (
                <span className="font-mono-tech text-xs px-2 py-0.5 rounded-[4px] bg-[var(--to-cyan-soft)] text-[var(--to-cyan)] border border-[var(--to-cyan)]/30">
                  Avg Fuel: {fmt(avgFuelPrice)}/L
                </span>
              )}
            </div>
          </div>

          {canWrite && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => { setFormError(null); setModal("fuel"); }}
                className="btn-lime h-9.5 px-3.5 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Fuel className="h-3.5 w-3.5" /> Log Fuel
              </button>
              <button
                type="button"
                onClick={() => { setFormError(null); setModal("expense"); }}
                className="panel-elevated h-9.5 px-3.5 rounded-[5px] text-xs font-semibold text-[var(--to-text)] hover:border-[var(--to-border-strong)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="h-3.5 w-3.5 text-[var(--to-cyan)]" /> Log Expense
              </button>
            </div>
          )}
        </div>

        {/* Segmented Cost Breakdown Bar */}
        <div className="space-y-2">
          <div className="h-4 w-full rounded-[4px] bg-[var(--to-bg)] border border-[var(--to-border)] overflow-hidden flex">
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${(totals.fuel / totalBase) * 100}%`, backgroundColor: "var(--to-cyan)" }}
              title={`Fuel: ${fmt(totals.fuel)}`}
            />
            <div
              className="h-full transition-all duration-500 border-l border-[var(--to-bg)]"
              style={{ width: `${(totals.maintenance / totalBase) * 100}%`, backgroundColor: "var(--to-amber)" }}
              title={`Maintenance: ${fmt(totals.maintenance)}`}
            />
            <div
              className="h-full transition-all duration-500 border-l border-[var(--to-bg)]"
              style={{ width: `${(totals.other / totalBase) * 100}%`, backgroundColor: "var(--to-accent-fill)" }}
              title={`Tolls & Misc: ${fmt(totals.other)}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 font-mono-tech text-xs">
            <div className="flex items-center justify-between px-3 py-2 rounded-[5px] bg-[var(--to-bg-subtle)] border border-[var(--to-border)]">
              <span className="flex items-center gap-2 text-[var(--to-text-muted)]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--to-cyan)]" /> Fuel ({totals.liters.toFixed(0)} L)
              </span>
              <span className="font-bold text-[var(--to-text)] tabular-nums">
                {fmt(totals.fuel)} ({Math.round((totals.fuel / totalBase) * 100)}%)
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-[5px] bg-[var(--to-bg-subtle)] border border-[var(--to-border)]">
              <span className="flex items-center gap-2 text-[var(--to-text-muted)]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--to-amber)]" /> Maintenance
              </span>
              <span className="font-bold text-[var(--to-text)] tabular-nums">
                {fmt(totals.maintenance)} ({Math.round((totals.maintenance / totalBase) * 100)}%)
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-[5px] bg-[var(--to-bg-subtle)] border border-[var(--to-border)]">
              <span className="flex items-center gap-2 text-[var(--to-text-muted)]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--to-accent-fill)]" /> Tolls &amp; Misc
              </span>
              <span className="font-bold text-[var(--to-text)] tabular-nums">
                {fmt(totals.other)} ({Math.round((totals.other / totalBase) * 100)}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Ledger Panel */}
      <div className="panel rounded-[8px] overflow-hidden">
        <div className="p-3 border-b border-[var(--to-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[var(--to-surface-elevated)]/60">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: "fuel" as const, label: "Fuel Receipts", count: filteredFuel.length, icon: Fuel },
              { id: "expense" as const, label: "Tolls & Misc", count: filteredExpenses.length, icon: CreditCard },
              { id: "maintenance" as const, label: "Workshop Tickets", count: filteredMaint.length, icon: Wrench },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`h-8 px-3 rounded-[4px] font-mono-tech text-[11px] uppercase inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    tab === item.id
                      ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold"
                      : "text-[var(--to-text-muted)] hover:bg-[var(--to-surface-hover)] hover:text-[var(--to-text)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {item.label} ({item.count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52">
              <Search className="h-3.5 w-3.5 text-[var(--to-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reg / trip…"
                className="w-full h-8 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[4px] pl-8 pr-2.5 text-xs text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]"
              />
            </div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-8 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[4px] px-2 text-xs text-[var(--to-text)]"
              aria-label="Start date"
            />
            <span className="text-[11px] text-[var(--to-text-subtle)]">→</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-8 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[4px] px-2 text-xs text-[var(--to-text)]"
              aria-label="End date"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === "fuel" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
                <tr>
                  <th className="py-2.5 px-4">Vehicle</th>
                  <th className="py-2.5 px-4">Model</th>
                  <th className="py-2.5 px-4 text-right">Litres</th>
                  <th className="py-2.5 px-4 text-right">Rate / L</th>
                  <th className="py-2.5 px-4 text-right">Cost</th>
                  <th className="py-2.5 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--to-border)]">
                {filteredFuel.map((f) => (
                  <tr key={f.id} className="hover:bg-[var(--to-surface-hover)]">
                    <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--to-text)]">{f.vehicle.registrationNumber}</td>
                    <td className="py-2.5 px-4 text-[var(--to-text-muted)]">{f.vehicle.model}</td>
                    <td className="py-2.5 px-4 font-mono-tech text-right tabular-nums">{f.liters} L</td>
                    <td className="py-2.5 px-4 font-mono-tech text-right text-[var(--to-cyan)] tabular-nums">
                      {f.liters > 0 ? fmt(f.cost / f.liters) : "—"}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tech font-bold text-right tabular-nums">{fmt(f.cost)}</td>
                    <td className="py-2.5 px-4 font-mono-tech text-right text-[var(--to-text-muted)]">{new Date(f.date).toLocaleDateString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "expense" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
                <tr>
                  <th className="py-2.5 px-4">Trip</th>
                  <th className="py-2.5 px-4">Route</th>
                  <th className="py-2.5 px-4 text-right">Toll</th>
                  <th className="py-2.5 px-4 text-right">Misc</th>
                  <th className="py-2.5 px-4 text-right">Legacy Maint Link*</th>
                  <th className="py-2.5 px-4 text-right">Direct Total</th>
                  <th className="py-2.5 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--to-border)]">
                {filteredExpenses.map((e) => (
                  <tr key={e.id} className="hover:bg-[var(--to-surface-hover)]">
                    <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--to-text)]">TR{String(e.tripId).padStart(3, "0")}</td>
                    <td className="py-2.5 px-4 text-[var(--to-text-muted)]">{e.trip.source} → {e.trip.destination}</td>
                    <td className="py-2.5 px-4 font-mono-tech text-right tabular-nums">{fmt(e.toll)}</td>
                    <td className="py-2.5 px-4 font-mono-tech text-right tabular-nums">{fmt(e.other)}</td>
                    <td className="py-2.5 px-4 font-mono-tech text-right text-[var(--to-text-subtle)] tabular-nums">
                      {e.maintenanceLinked > 0 ? fmt(e.maintenanceLinked) : "—"}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tech font-bold text-right tabular-nums text-[var(--to-accent-text)]">
                      {fmt(e.toll + e.other)}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tech text-right text-[var(--to-text-muted)]">{new Date(e.date).toLocaleDateString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "maintenance" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
                <tr>
                  <th className="py-2.5 px-4">Vehicle</th>
                  <th className="py-2.5 px-4">Service</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Cost</th>
                  <th className="py-2.5 px-4 text-right">Start Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--to-border)]">
                {filteredMaint.map((m) => (
                  <tr key={m.id} className="hover:bg-[var(--to-surface-hover)]">
                    <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--to-text)]">{m.vehicle.registrationNumber}</td>
                    <td className="py-2.5 px-4 text-[var(--to-text)]">{m.description}</td>
                    <td className="py-2.5 px-4"><StatusBadge status={m.status} /></td>
                    <td className="py-2.5 px-4 font-mono-tech font-bold text-right text-[var(--to-amber)] tabular-nums">{fmt(m.cost)}</td>
                    <td className="py-2.5 px-4 font-mono-tech text-right text-[var(--to-text-muted)]">{new Date(m.date).toLocaleDateString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--to-border)] bg-[var(--to-bg-subtle)] text-[10px] font-mono-tech text-[var(--to-text-subtle)]">
          *Legacy maintenanceLinked amounts on Expense rows are excluded from fleet totals because Workshop Tickets are counted directly.
        </div>
      </div>

      {/* LOG FUEL MODAL */}
      {modal === "fuel" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080D11]/70 backdrop-blur-xs">
          <form onSubmit={handleSubmitFuel} className="w-full max-w-sm bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] overflow-hidden shadow-2xl animate-slide-in">
            <div className="px-5 py-3.5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Log Fuel Receipt</h3>
              <button type="button" onClick={() => setModal("none")} className="text-[var(--to-text-muted)] cursor-pointer"><X className="h-4.5 w-4.5" /></button>
            </div>
            <div className="p-5 space-y-3.5">
              {formError && <div className="p-2.5 rounded bg-[var(--to-red-soft)] text-xs text-[var(--to-red)] flex gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{formError}</div>}
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Vehicle</label>
                <select name="vehicleId" required className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs">
                  <option value="">-- Select vehicle --</option>
                  {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registrationNumber} · {v.model}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Litres</label>
                  <input name="liters" type="number" step="0.1" min="0.1" required placeholder="45" className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-mono-tech" />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Total Cost</label>
                  <input name="cost" type="number" min="1" required placeholder="4275" className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-mono-tech" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Receipt Date</label>
                <input name="date" type="date" defaultValue={new Date().toISOString().split("T")[0]} max={new Date().toISOString().split("T")[0]} className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs" />
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex justify-end gap-2">
              <button type="button" onClick={() => setModal("none")} className="h-8.5 px-3 rounded-[5px] border border-[var(--to-border-strong)] text-xs cursor-pointer">Cancel</button>
              <button type="submit" disabled={isPending} className="btn-lime h-8.5 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer">
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LOG EXPENSE MODAL */}
      {modal === "expense" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080D11]/70 backdrop-blur-xs">
          <form onSubmit={handleSubmitExpense} className="w-full max-w-sm bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] overflow-hidden shadow-2xl animate-slide-in">
            <div className="px-5 py-3.5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Log Trip Expense</h3>
              <button type="button" onClick={() => setModal("none")} className="text-[var(--to-text-muted)] cursor-pointer"><X className="h-4.5 w-4.5" /></button>
            </div>
            <div className="p-5 space-y-3.5">
              {formError && <div className="p-2.5 rounded bg-[var(--to-red-soft)] text-xs text-[var(--to-red)] flex gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{formError}</div>}
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Trip</label>
                <select name="tripId" required className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs">
                  <option value="">-- Select trip --</option>
                  {trips.map((t) => <option key={t.id} value={t.id}>TR{String(t.id).padStart(3, "0")} · {t.source} → {t.destination}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Toll Fees</label>
                  <input name="toll" type="number" min="0" defaultValue="0" className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-mono-tech" />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Other Misc</label>
                  <input name="other" type="number" min="0" defaultValue="0" className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-mono-tech" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Date</label>
                <input name="date" type="date" defaultValue={new Date().toISOString().split("T")[0]} max={new Date().toISOString().split("T")[0]} className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs" />
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex justify-end gap-2">
              <button type="button" onClick={() => setModal("none")} className="h-8.5 px-3 rounded-[5px] border border-[var(--to-border-strong)] text-xs cursor-pointer">Cancel</button>
              <button type="submit" disabled={isPending} className="btn-lime h-8.5 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer">
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
