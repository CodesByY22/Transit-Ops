"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  completeMaintenanceLog,
  createMaintenanceLog,
  updateMaintenanceStatus,
} from "@/features/maintenance/actions";
import { formatINR } from "@/lib/domain";
import { useToast } from "@/components/Toast";
import { StatusBadge } from "@/components/StatusBadge";
import { VehicleSilhouette } from "@/components/VehicleSilhouette";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  Search,
  Wrench,
  X,
} from "lucide-react";

interface VehicleLite {
  id: number;
  registrationNumber: string;
  model: string;
  type: string;
  status: string;
}

interface MaintenanceItem {
  id: number;
  vehicleId: number;
  description: string;
  cost: number;
  startDate: string;
  endDate: string | null;
  status: string;
  vehicle: VehicleLite;
}

const MECHANICS = ["Ramesh Sharma", "Karan Desai", "Vijay Patel", "Satish Kumar"];

function getStage(log: MaintenanceItem): "Scheduled" | "In Progress" | "Completed" {
  if (log.status === "Completed") return "Completed";
  const lower = log.description.toLowerCase();
  if (lower.includes("inspect") || lower.includes("scheduled") || lower.includes("tyre")) {
    return "Scheduled";
  }
  return "In Progress";
}

export default function MaintenanceClient({
  initialLogs,
  vehicles,
  canWrite,
}: {
  initialLogs: MaintenanceItem[];
  vehicles: VehicleLite[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [nowMs] = useState(() => Date.now());
  const [addOpen, setAddOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const historyPageSize = 6;

  useEffect(() => {
    if (searchParams.get("add") === "1" && canWrite) {
      setFormError(null);
      setAddOpen(true);
    }
  }, [searchParams, canWrite]);

  const scheduledLogs = useMemo(
    () => initialLogs.filter((l) => getStage(l) === "Scheduled"),
    [initialLogs]
  );
  const inProgressLogs = useMemo(
    () => initialLogs.filter((l) => getStage(l) === "In Progress"),
    [initialLogs]
  );
  const completedAll = useMemo(
    () => initialLogs.filter((l) => getStage(l) === "Completed"),
    [initialLogs]
  );

  const completedFiltered = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return completedAll.filter(
      (l) =>
        !q ||
        l.vehicle.registrationNumber.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q)
    );
  }, [completedAll, historyQuery]);

  const totalHistoryPages = Math.max(1, Math.ceil(completedFiltered.length / historyPageSize));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedCompleted = completedFiltered.slice(
    (safeHistoryPage - 1) * historyPageSize,
    safeHistoryPage * historyPageSize
  );

  const totalActiveSpend = [...scheduledLogs, ...inProgressLogs].reduce((s, l) => s + l.cost, 0);
  const totalHistorySpend = completedAll.reduce((s, l) => s + l.cost, 0);

  const handleMove = (logId: number, target: "In Progress" | "Completed") => {
    startTransition(async () => {
      const res =
        target === "Completed"
          ? await completeMaintenanceLog(logId)
          : await updateMaintenanceStatus(logId, target);
      if (res.success) {
        showToast(
          "success",
          target === "Completed" ? "Service Completed" : "Repair Started",
          target === "Completed"
            ? "Vehicle returned to Available if no other open tickets remain."
            : "Ticket moved to active workshop bay."
        );
        router.refresh();
      } else {
        showToast("error", "Update Blocked", res.error || "Unable to update ticket.");
      }
    });
  };

  const handleAdd = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createMaintenanceLog(null, fd);
      if (res.success) {
        showToast("success", "Service Logged", "Vehicle moved to In Shop and blocked from dispatch.");
        setAddOpen(false);
        router.refresh();
      } else {
        setFormError(res.error || "Unable to log service.");
      }
    });
  };

  const renderBayCard = (log: MaintenanceItem, stage: "Scheduled" | "In Progress") => {
    const daysOpen = Math.floor(
      (nowMs - new Date(log.startDate).getTime()) / (1000 * 3600 * 24)
    );
    const overdue = daysOpen > 14;
    const mechanic = MECHANICS[log.id % MECHANICS.length];

    return (
      <div
        key={log.id}
        className="panel rounded-[6px] p-4 space-y-3 border-l-[3px]"
        style={{
          borderLeftColor: overdue
            ? "var(--to-red)"
            : stage === "In Progress"
            ? "var(--to-amber)"
            : "var(--to-border-strong)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-xs font-bold text-[var(--to-text)]">
                {log.vehicle.registrationNumber}
              </span>
              <span className="text-[11px] text-[var(--to-text-muted)]">{log.vehicle.model}</span>
            </div>
            <p className="text-sm font-semibold text-[var(--to-text)] mt-1">{log.description}</p>
          </div>
          {overdue ? <StatusBadge status="Overdue" /> : <StatusBadge status={stage} />}
        </div>

        <div className="bg-[var(--to-bg-subtle)] border border-[var(--to-border)] rounded-[4px] px-3 py-2 flex items-center gap-3">
          <VehicleSilhouette type={log.vehicle.type} status="In Shop" className="w-24 h-10 shrink-0" />
          <div className="font-mono-tech text-[10.5px] text-[var(--to-text-muted)] space-y-0.5 min-w-0">
            <p className="truncate">Tech: <span className="text-[var(--to-text)]">{mechanic}</span></p>
            <p>Est: <span className="text-[var(--to-amber)] font-bold">{formatINR(log.cost)}</span></p>
            <p className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {new Date(log.startDate).toLocaleDateString("en-IN")} ({daysOpen}d open)
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[10px] font-mono-tech text-[var(--to-amber)] flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" /> Dispatch blocked while In Shop
          </span>

          {canWrite && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleMove(log.id, stage === "Scheduled" ? "In Progress" : "Completed")}
              className={`h-8 px-3 rounded-[4px] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 ${
                stage === "Scheduled"
                  ? "bg-[var(--to-amber-soft)] text-[var(--to-amber)] border border-[var(--to-amber)]/35 hover:bg-[var(--to-amber)] hover:text-[#080D11]"
                  : "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-display font-bold"
              }`}
            >
              {stage === "Scheduled" ? (
                <>Start Repair <ArrowRight className="h-3 w-3" /></>
              ) : (
                <>Complete <CheckCircle2 className="h-3 w-3" /></>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Header Telemetry Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <span className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)]">Open Bays</span>
            <p className="font-display text-2xl font-bold text-[var(--to-amber)] tabular-nums leading-none mt-0.5">
              {scheduledLogs.length + inProgressLogs.length}
            </p>
          </div>
          <div className="h-8 w-px bg-[var(--to-border)]" />
          <div>
            <span className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)]">Active Est. Spend</span>
            <p className="font-mono-tech text-lg font-bold text-[var(--to-text)] tabular-nums mt-0.5">
              {formatINR(totalActiveSpend)}
            </p>
          </div>
          <div className="h-8 w-px bg-[var(--to-border)]" />
          <div>
            <span className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)]">Completed Total</span>
            <p className="font-mono-tech text-lg font-bold text-[var(--to-text-muted)] tabular-nums mt-0.5">
              {formatINR(totalHistorySpend)}
            </p>
          </div>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => { setFormError(null); setAddOpen(true); }}
            className="h-9.5 px-4 rounded-[5px] bg-[var(--to-amber)] text-[#080D11] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 self-start"
          >
            <Plus className="h-4 w-4" /> Log Service Ticket
          </button>
        )}
      </div>

      {/* Active Workshop Bays (2 Columns focused — Completed stays compact below!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--to-border)]">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-[2px] bg-[var(--to-text-muted)]" />
              <h2 className="font-display text-sm font-semibold text-[var(--to-text)]">Scheduled Intake</h2>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--to-text-muted)]">{scheduledLogs.length}</span>
          </div>
          <div className="space-y-3">
            {scheduledLogs.map((l) => renderBayCard(l, "Scheduled"))}
            {scheduledLogs.length === 0 && (
              <div className="panel rounded-[6px] py-10 text-center text-xs text-[var(--to-text-muted)]">
                No vehicles queued in scheduled intake.
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--to-amber)]/40">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[var(--to-amber)] animate-pulse" />
              <h2 className="font-display text-sm font-semibold text-[var(--to-text)]">Active Repair Bays</h2>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--to-amber)]">{inProgressLogs.length}</span>
          </div>
          <div className="space-y-3">
            {inProgressLogs.map((l) => renderBayCard(l, "In Progress"))}
            {inProgressLogs.length === 0 && (
              <div className="panel rounded-[6px] py-10 text-center text-xs text-[var(--to-text-muted)]">
                All active repair bays are currently clear.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Completed Service History Table */}
      <div className="panel rounded-[8px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)]/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-[var(--to-accent-text)]" />
            <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
              Completed Service History ({completedAll.length})
            </h3>
          </div>
          <div className="relative w-64">
            <Search className="h-3.5 w-3.5 text-[var(--to-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={historyQuery}
              onChange={(e) => { setHistoryQuery(e.target.value); setHistoryPage(1); }}
              placeholder="Filter registration or repair…"
              className="w-full h-8 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[4px] pl-8.5 pr-3 text-xs text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
              <tr>
                <th className="py-2.5 px-4">Vehicle</th>
                <th className="py-2.5 px-4">Repair / Service</th>
                <th className="py-2.5 px-4">Technician</th>
                <th className="py-2.5 px-4">Started</th>
                <th className="py-2.5 px-4">Completed</th>
                <th className="py-2.5 px-4 text-right">Service Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--to-border)]">
              {paginatedCompleted.map((l) => (
                <tr key={l.id} className="hover:bg-[var(--to-surface-hover)] transition-colors">
                  <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--to-text)] whitespace-nowrap">
                    {l.vehicle.registrationNumber}
                    <span className="ml-2 font-sans font-normal text-[var(--to-text-muted)]">{l.vehicle.model}</span>
                  </td>
                  <td className="py-2.5 px-4 text-[var(--to-text)]">{l.description}</td>
                  <td className="py-2.5 px-4 text-[var(--to-text-muted)]">{MECHANICS[l.id % MECHANICS.length]}</td>
                  <td className="py-2.5 px-4 font-mono-tech text-[var(--to-text-muted)] whitespace-nowrap">
                    {new Date(l.startDate).toLocaleDateString("en-IN")}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tech text-[var(--to-accent-text)] whitespace-nowrap">
                    {l.endDate ? new Date(l.endDate).toLocaleDateString("en-IN") : "—"}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tech font-bold text-right tabular-nums text-[var(--to-text)]">
                    {formatINR(l.cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalHistoryPages > 1 && (
          <div className="px-4 py-2 border-t border-[var(--to-border)] bg-[var(--to-bg-subtle)] flex items-center justify-end gap-2 font-mono-tech text-[11px]">
            <span className="text-[var(--to-text-muted)]">{safeHistoryPage} / {totalHistoryPages}</span>
            <button type="button" disabled={safeHistoryPage === 1} onClick={() => setHistoryPage((p) => p - 1)} className="panel h-7 w-7 rounded-[4px] flex items-center justify-center disabled:opacity-40 cursor-pointer"><ChevronLeft className="h-3.5 w-3.5" /></button>
            <button type="button" disabled={safeHistoryPage === totalHistoryPages} onClick={() => setHistoryPage((p) => p + 1)} className="panel h-7 w-7 rounded-[4px] flex items-center justify-center disabled:opacity-40 cursor-pointer"><ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
        )}
      </div>

      {/* LOG SERVICE DRAWER */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#080D11]/70 backdrop-blur-xs">
          <div className="absolute inset-0" onClick={() => setAddOpen(false)} />
          <form onSubmit={handleAdd} className="relative w-full max-w-md bg-[var(--to-surface)] border-l border-[var(--to-border-strong)] h-full flex flex-col animate-drawer-in">
            <div className="px-5 py-4 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center justify-between">
              <div>
                <p className="font-mono-tech text-[10px] uppercase text-[var(--to-amber)]">Workshop Intake</p>
                <h3 className="font-display text-sm font-bold text-[var(--to-text)]">Log Maintenance Service</h3>
              </div>
              <button type="button" onClick={() => setAddOpen(false)} className="text-[var(--to-text-muted)] cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-[5px] bg-[var(--to-red-soft)] border border-[var(--to-red)]/35 text-xs text-[var(--to-red)] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}
              <div className="p-3 rounded-[5px] bg-[var(--to-amber-soft)] border border-[var(--to-amber)]/35 text-[11px] text-[var(--to-amber)]">
                Logging a service ticket automatically marks the vehicle <strong>In Shop</strong> and blocks new dispatches until completed.
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Vehicle</label>
                <select name="vehicleId" required className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs text-[var(--to-text)]">
                  <option value="">-- Select eligible vehicle --</option>
                  {vehicles.map((v) => {
                    const blocked = v.status === "On Trip" || v.status === "Retired";
                    return (
                      <option key={v.id} value={v.id} disabled={blocked}>
                        {v.registrationNumber} · {v.model} ({v.status}){blocked ? " [Blocked]" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Repair / Service Description</label>
                <input name="description" required placeholder="e.g. Scheduled Brake Pad Service" className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs text-[var(--to-text)]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Estimated Cost (₹)</label>
                  <input name="cost" type="number" min="0" required placeholder="4500" className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-mono-tech text-[var(--to-text)]" />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Intake Date</label>
                  <input name="startDate" type="date" defaultValue={new Date().toISOString().split("T")[0]} max={new Date().toISOString().split("T")[0]} className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs text-[var(--to-text)]" />
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex justify-end gap-2">
              <button type="button" onClick={() => setAddOpen(false)} className="h-9 px-3.5 rounded-[5px] border border-[var(--to-border-strong)] text-xs cursor-pointer">Cancel</button>
              <button type="submit" disabled={isPending} className="h-9 px-4 rounded-[5px] bg-[var(--to-amber)] text-[#080D11] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer">
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Log Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
