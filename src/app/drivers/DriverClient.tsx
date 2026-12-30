"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createDriver,
  deleteDriver,
  toggleDriverSuspension,
  updateDriver,
} from "@/features/drivers/actions";
import { isActiveTripStatus, maskPhoneNumber } from "@/lib/domain";
import { PARIVAHAN_STATUS_URL, validateIndianDlFormat } from "@/lib/dl-validator";
import { useToast } from "@/components/Toast";
import { StatusBadge } from "@/components/StatusBadge";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

interface DriverItem {
  id: number;
  name: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiry: string;
  contactNumber: string;
  tripCompletionRate: number;
  safetyComplianceStatus: string;
  activeStatus: string;
  trips: {
    id: number;
    source: string;
    destination: string;
    plannedDistance: number;
    status: string;
  }[];
}

function getCompliance(d: DriverItem) {
  const daysLeft = Math.ceil(
    (new Date(d.licenseExpiry).getTime() - Date.now()) / (1000 * 3600 * 24)
  );
  const expired = daysLeft < 0;
  const expiringSoon = !expired && daysLeft <= 45;
  const suspended = d.safetyComplianceStatus === "Suspended";
  const hasActiveTrip = d.trips.some((t) => isActiveTripStatus(t.status));
  const eligible =
    d.activeStatus === "Available" && !expired && !suspended && !hasActiveTrip;

  let blockReason: string | null = null;
  if (expired) blockReason = "Expired licence";
  else if (suspended) blockReason = "Suspended hold";
  else if (d.activeStatus !== "Available") blockReason = d.activeStatus;
  else if (hasActiveTrip) blockReason = "Active trip linked";

  return { daysLeft, expired, expiringSoon, suspended, eligible, blockReason };
}

export default function DriverClient({
  initialDrivers,
  canEdit,
  canSuspend,
  canDelete,
}: {
  initialDrivers: DriverItem[];
  canEdit: boolean;
  canSuspend: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [maskContacts, setMaskContacts] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [selected, setSelected] = useState<DriverItem | null>(null);
  const [drawerMode, setDrawerMode] = useState<"none" | "detail" | "add" | "edit">("none");
  const [licenseDraft, setLicenseDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const liveDlCheck = useMemo(() => validateIndianDlFormat(licenseDraft), [licenseDraft]);

  useEffect(() => {
    if (searchParams.get("add") === "1" && canEdit) {
      setFormError(null);
      setDrawerMode("add");
    }
  }, [searchParams, canEdit]);

  const overview = useMemo(() => {
    let eligible = 0;
    let onDuty = 0;
    let expired = 0;
    let expiring = 0;
    let suspended = 0;
    for (const d of initialDrivers) {
      const c = getCompliance(d);
      if (c.eligible) eligible++;
      if (d.activeStatus === "On Trip") onDuty++;
      if (c.expired) expired++;
      if (c.expiringSoon) expiring++;
      if (c.suspended) suspended++;
    }
    return { eligible, onDuty, expired, expiring, suspended };
  }, [initialDrivers]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialDrivers.filter((d) => {
      const c = getCompliance(d);
      const matchQ =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.licenseNumber.toLowerCase().includes(q);
      const matchCat = categoryFilter === "All" || d.licenseCategory === categoryFilter;
      const matchStatus =
        statusFilter === "All"
          ? true
          : statusFilter === "Eligible"
          ? c.eligible
          : statusFilter === "NonCompliant"
          ? c.expired || c.suspended
          : d.activeStatus === statusFilter;
      return matchQ && matchCat && matchStatus;
    });
  }, [initialDrivers, searchQuery, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleAdd = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createDriver(null, fd);
      if (res.success) {
        showToast("success", "Driver Registered", `${fd.get("name")} added.`);
        setDrawerMode("none");
        router.refresh();
      } else {
        setFormError(res.error || "Unable to register driver.");
      }
    });
  };

  const handleEdit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected) return;
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateDriver(selected.id, fd);
      if (res.success) {
        showToast("success", "Driver Updated", `${selected.name} saved.`);
        setDrawerMode("none");
        router.refresh();
      } else {
        setFormError(res.error || "Unable to update driver.");
      }
    });
  };

  const handleToggleSuspend = (d: DriverItem, suspend: boolean) => {
    startTransition(async () => {
      const res = await toggleDriverSuspension(d.id, suspend);
      if (res.success) {
        showToast("info", suspend ? "Compliance Hold Applied" : "Hold Lifted", d.name);
        setDrawerMode("none");
        router.refresh();
      } else {
        showToast("error", "Action Blocked", res.error || "Error updating compliance.");
      }
    });
  };

  const handleDelete = (d: DriverItem) => {
    startTransition(async () => {
      const res = await deleteDriver(d.id);
      if (res.success) {
        showToast("success", "Driver Deleted", `${d.name} removed.`);
        setDrawerMode("none");
        router.refresh();
      } else {
        showToast("error", "Delete Blocked", res.error || "Historical trips exist.");
      }
    });
  };

  const inputClass =
    "w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]";

  return (
    <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-4">
      {/* Compliance Overview Strip */}
      <div className="panel rounded-[6px] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--to-border)] overflow-hidden">
        {[
          { label: "Eligible to Dispatch", value: overview.eligible, color: "var(--to-accent-text)" },
          { label: "On Duty (Trip)", value: overview.onDuty, color: "var(--to-cyan)" },
          { label: "Expired Licences", value: overview.expired, color: overview.expired > 0 ? "var(--to-red)" : "var(--to-text-muted)" },
          { label: "Expiring ≤ 45d", value: overview.expiring, color: overview.expiring > 0 ? "var(--to-amber)" : "var(--to-text-muted)" },
          { label: "Suspended", value: overview.suspended, color: overview.suspended > 0 ? "var(--to-red)" : "var(--to-text-muted)" },
        ].map((item) => (
          <div key={item.label} className="px-4 py-3 bg-[var(--to-surface)]">
            <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
              {item.label}
            </span>
            <p className="font-display text-2xl font-bold tabular-nums mt-0.5" style={{ color: item.color }}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Actions */}
      <div className="panel rounded-[6px] p-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[210px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-[var(--to-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            placeholder="Search driver name or licence…"
            className="w-full h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] pl-8.5 pr-3 text-xs text-[var(--to-text)] placeholder-[var(--to-text-subtle)] focus:outline-none focus:border-[var(--to-accent-text)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className="h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-2.5 text-xs">
            <option value="All">All Licences</option>
            <option value="HMV">HMV (Heavy)</option>
            <option value="LMV">LMV (Light)</option>
          </select>

          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-2.5 text-xs">
            <option value="All">All Status</option>
            <option value="Eligible">Dispatch Eligible</option>
            <option value="Available">Duty: Available</option>
            <option value="On Trip">Duty: On Trip</option>
            <option value="Off Duty">Duty: Off Duty</option>
            <option value="NonCompliant">Expired / Suspended</option>
          </select>

          <button
            type="button"
            onClick={() => setMaskContacts((m) => !m)}
            className="h-8.5 px-2.5 rounded-[5px] border border-[var(--to-border)] text-[11px] font-mono-tech text-[var(--to-text-muted)] hover:text-[var(--to-text)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {maskContacts ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {maskContacts ? "Show Phone" : "Mask Phone"}
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => { setSelected(null); setLicenseDraft(""); setFormError(null); setDrawerMode("add"); }}
              className="btn-lime h-8.5 px-3.5 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Driver
            </button>
          )}
        </div>
      </div>

      {/* Table distinguishing Duty Status vs Dispatch Eligibility */}
      <div className="panel rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
              <tr>
                <th className="py-3 px-4">Driver</th>
                <th className="py-3 px-4">Licence &amp; Class</th>
                <th className="py-3 px-4">Expiry</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Recorded Score*</th>
                <th className="py-3 px-4">Duty Status</th>
                <th className="py-3 px-4">Dispatch Eligibility</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--to-border)]">
              {paginated.map((d) => {
                const c = getCompliance(d);
                const initials = d.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
                return (
                  <tr
                    key={d.id}
                    onClick={() => { setSelected(d); setDrawerMode("detail"); }}
                    className="hover:bg-[var(--to-surface-hover)] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="h-7.5 w-7.5 rounded-[5px] bg-[var(--to-surface-elevated)] border border-[var(--to-border-strong)] font-display font-bold text-[11px] flex items-center justify-center shrink-0 text-[var(--to-text)]">
                          {initials}
                        </div>
                        <span className="font-semibold text-[var(--to-text)] whitespace-nowrap">{d.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-tech whitespace-nowrap">
                      {(() => {
                        const dl = validateIndianDlFormat(d.licenseNumber);
                        return (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[var(--to-text)]">{d.licenseNumber}</span>
                            <span
                              className={`px-1.5 py-0.5 text-[9.5px] rounded-[3px] border font-bold ${
                                d.licenseCategory === "HMV"
                                  ? "border-[var(--to-cyan)]/40 text-[var(--to-cyan)] bg-[var(--to-cyan-soft)]"
                                  : "border-[var(--to-border-strong)] text-[var(--to-text-muted)]"
                              }`}
                            >
                              {d.licenseCategory}
                            </span>
                            <span
                              title={dl.summary}
                              className={`px-1 py-0.5 text-[8.5px] uppercase rounded-[2px] border ${
                                dl.formatStatus === "morth-valid"
                                  ? "border-[var(--to-accent-border)] text-[var(--to-accent-text)] bg-[var(--to-accent-soft)]"
                                  : dl.formatStatus === "legacy-short"
                                  ? "border-[var(--to-amber)]/35 text-[var(--to-amber)] bg-[var(--to-amber-soft)]"
                                  : "border-[var(--to-red)]/35 text-[var(--to-red)] bg-[var(--to-red-soft)]"
                              }`}
                            >
                              {dl.formatStatus === "morth-valid"
                                ? "RTO ✓"
                                : dl.formatStatus === "legacy-short"
                                ? "Legacy"
                                : "Check"}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-4 font-mono-tech whitespace-nowrap">
                      {c.expired ? (
                        <span className="text-[var(--to-red)] font-semibold">
                          Expired ({Math.abs(c.daysLeft)}d ago)
                        </span>
                      ) : c.expiringSoon ? (
                        <span className="text-[var(--to-amber)] font-semibold">
                          {c.daysLeft}d left
                        </span>
                      ) : (
                        <span className="text-[var(--to-text-muted)]">
                          {new Date(d.licenseExpiry).toLocaleDateString("en-IN")}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-[var(--to-text-muted)] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {maskContacts ? maskPhoneNumber(d.contactNumber) : d.contactNumber}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-tech font-bold tabular-nums">
                      <span
                        style={{
                          color:
                            d.tripCompletionRate >= 92
                              ? "var(--to-accent-text)"
                              : d.tripCompletionRate >= 85
                              ? "var(--to-amber)"
                              : "var(--to-red)",
                        }}
                      >
                        {d.tripCompletionRate}/100
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={d.activeStatus} />
                    </td>
                    <td className="py-3 px-4">
                      {c.eligible ? (
                        <StatusBadge status="Eligible" />
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          <StatusBadge status="Blocked" />
                          <span className="font-mono-tech text-[10px] text-[var(--to-text-muted)]">
                            {c.blockReason}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => { setSelected(d); setLicenseDraft(d.licenseNumber); setFormError(null); setDrawerMode("edit"); }}
                          className="p-1.5 rounded-[4px] border border-[var(--to-border)] text-[var(--to-text-muted)] hover:text-[var(--to-accent-text)] cursor-pointer"
                          title="Edit Driver"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--to-border)] bg-[var(--to-bg-subtle)] flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-tech text-[10px] text-[var(--to-text-subtle)]">
            *Recorded score is a manually entered operator metric stored in the database — not an AI prediction.
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5 font-mono-tech text-[11px]">
              <span className="text-[var(--to-text-muted)] mr-1">
                {safePage} / {totalPages}
              </span>
              <button type="button" disabled={safePage === 1} onClick={() => setPage((p) => p - 1)} className="panel h-7 w-7 rounded-[4px] flex items-center justify-center disabled:opacity-40 cursor-pointer">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button type="button" disabled={safePage === totalPages} onClick={() => setPage((p) => p + 1)} className="panel h-7 w-7 rounded-[4px] flex items-center justify-center disabled:opacity-40 cursor-pointer">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* DRIVER DETAIL DRAWER */}
      {drawerMode === "detail" && selected && (() => {
        const c = getCompliance(selected);
        return (
          <div className="fixed inset-0 z-50 flex justify-end bg-[#080D11]/70 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setDrawerMode("none")} />
            <div className="relative w-full max-w-md bg-[var(--to-surface)] border-l border-[var(--to-border-strong)] h-full flex flex-col animate-drawer-in">
              <div className="px-5 py-4 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]">
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--to-text)]">{selected.name}</h3>
                  <p className="font-mono-tech text-[11px] text-[var(--to-text-muted)] mt-0.5">
                    {selected.licenseCategory} · {selected.licenseNumber}
                  </p>
                </div>
                <button type="button" onClick={() => setDrawerMode("none")} className="p-1 text-[var(--to-text-muted)] cursor-pointer"><X className="h-5 w-5" /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="panel-elevated rounded-[6px] p-3">
                    <p className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)] mb-1">Duty Status</p>
                    <StatusBadge status={selected.activeStatus} size="md" />
                  </div>
                  <div className="panel-elevated rounded-[6px] p-3">
                    <p className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)] mb-1">Dispatch Check</p>
                    <StatusBadge status={c.eligible ? "Eligible" : "Blocked"} size="md" />
                    {c.blockReason && (
                      <p className="text-[10.5px] text-[var(--to-red)] mt-1 font-mono-tech">{c.blockReason}</p>
                    )}
                  </div>
                </div>

                {/* RTO Format & Compliance Verification Card */}
                {(() => {
                  const dl = validateIndianDlFormat(selected.licenseNumber);
                  return (
                    <div className="panel-elevated rounded-[6px] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                          DL Format &amp; Policy Audit
                        </p>
                        <span
                          className={`font-mono-tech text-[9px] uppercase px-1.5 py-0.5 rounded-[3px] border font-bold ${
                            dl.formatStatus === "morth-valid"
                              ? "border-[var(--to-accent-border)] text-[var(--to-accent-text)] bg-[var(--to-accent-soft)]"
                              : dl.formatStatus === "legacy-short"
                              ? "border-[var(--to-amber)]/35 text-[var(--to-amber)] bg-[var(--to-amber-soft)]"
                              : "border-[var(--to-red)]/35 text-[var(--to-red)] bg-[var(--to-red-soft)]"
                          }`}
                        >
                          {dl.formatStatus === "morth-valid"
                            ? "MoRTH Valid"
                            : dl.formatStatus === "legacy-short"
                            ? "Legacy Seed ID"
                            : "Needs Review"}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[var(--to-text)]">
                            {dl.formatStatus === "morth-valid" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--to-accent-text)]" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 text-[var(--to-amber)]" />
                            )}
                            RTO Structure
                          </span>
                          <span className="font-mono-tech text-[var(--to-text-muted)] text-right">
                            {dl.rtoOffice
                              ? `${dl.stateCode}-${dl.rtoCode} · ${dl.rtoOffice}`
                              : dl.stateName || dl.normalized}
                          </span>
                        </div>
                        {dl.issueYear && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[var(--to-text)]">
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--to-accent-text)]" />
                              Decoded Issue Year
                            </span>
                            <span className="font-mono-tech text-[var(--to-text-muted)]">{dl.issueYear}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[var(--to-text)]">
                            {!c.expired ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--to-accent-text)]" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 text-[var(--to-red)]" />
                            )}
                            Expiry Check
                          </span>
                          <span className={`font-mono-tech ${c.expired ? "text-[var(--to-red)]" : "text-[var(--to-text-muted)]"}`}>
                            {c.expired ? `Expired (${Math.abs(c.daysLeft)}d ago)` : `${c.daysLeft}d remaining`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[var(--to-text)]">
                            {!c.suspended ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--to-accent-text)]" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 text-[var(--to-red)]" />
                            )}
                            Safety Compliance Hold
                          </span>
                          <span className={`font-mono-tech ${c.suspended ? "text-[var(--to-red)]" : "text-[var(--to-accent-text)]"}`}>
                            {c.suspended ? "Suspended" : "Clear"}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--to-border)] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[9.5px] font-mono-tech text-[var(--to-text-subtle)]">
                          Local format check (not live Parivahan API)
                        </span>
                        <a
                          href={PARIVAHAN_STATUS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono-tech text-[10px] text-[var(--to-cyan)] hover:underline inline-flex items-center gap-1"
                        >
                          Verify on Parivahan <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  );
                })()}

                <div className="panel-elevated rounded-[6px] p-4 space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-[var(--to-border)]">
                    <span className="text-[var(--to-text-muted)]">Licence Expiry</span>
                    <span className="font-mono-tech font-semibold">{new Date(selected.licenseExpiry).toLocaleDateString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[var(--to-border)]">
                    <span className="text-[var(--to-text-muted)]">Contact</span>
                    <span className="font-mono-tech">{maskContacts ? maskPhoneNumber(selected.contactNumber) : selected.contactNumber}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[var(--to-text-muted)]">Recorded Safety Score</span>
                    <span className="font-mono-tech font-bold text-[var(--to-accent-text)]">{selected.tripCompletionRate}/100</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                    Assigned Trip History ({selected.trips.length})
                  </p>
                  <div className="divide-y divide-[var(--to-border)] border border-[var(--to-border)] rounded-[6px] overflow-hidden">
                    {selected.trips.length === 0 ? (
                      <p className="p-3 text-xs text-[var(--to-text-subtle)]">No assigned trips.</p>
                    ) : (
                      selected.trips.map((t) => (
                        <div key={t.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-[var(--to-surface-elevated)]">
                          <div className="min-w-0">
                            <span className="font-mono-tech font-bold mr-2">TR{String(t.id).padStart(3, "0")}</span>
                            <span className="text-[var(--to-text-muted)] truncate">{t.source} → {t.destination}</span>
                          </div>
                          <StatusBadge status={t.status} normalizeTrip />
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {(canEdit || canSuspend || canDelete) && (
                <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center gap-2">
                  {canEdit && (
                    <button type="button" onClick={() => { setLicenseDraft(selected.licenseNumber); setFormError(null); setDrawerMode("edit"); }} className="btn-lime flex-1 h-9 rounded-[5px] text-xs font-display font-bold cursor-pointer">
                      Edit Record
                    </button>
                  )}
                  {canSuspend && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggleSuspend(selected, !c.suspended)}
                      className={`h-9 px-3 rounded-[5px] border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        c.suspended
                          ? "border-[var(--to-accent-border)] text-[var(--to-accent-text)]"
                          : "border-[var(--to-amber)]/40 text-[var(--to-amber)]"
                      }`}
                    >
                      {c.suspended ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                      {c.suspended ? "Reinstate" : "Suspend"}
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(selected)}
                      className="h-9 px-2.5 rounded-[5px] border border-[var(--to-red)]/35 text-[var(--to-red)] cursor-pointer"
                      title="Delete (only if zero trips)"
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

      {/* UNIFIED ADD / EDIT DRAWER */}
      {(drawerMode === "add" || (drawerMode === "edit" && selected)) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#080D11]/70 backdrop-blur-xs">
          <div className="absolute inset-0" onClick={() => setDrawerMode("none")} />
          <form
            onSubmit={drawerMode === "add" ? handleAdd : handleEdit}
            className="relative w-full max-w-md bg-[var(--to-surface)] border-l border-[var(--to-border-strong)] h-full flex flex-col animate-drawer-in"
          >
            <div className="px-5 py-4 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]">
              <div>
                <p className="font-mono-tech text-[10px] uppercase text-[var(--to-accent-text)]">
                  {drawerMode === "add" ? "New Personnel Record" : "Edit Driver"}
                </p>
                <h3 className="font-display text-sm font-bold text-[var(--to-text)]">
                  {drawerMode === "add" ? "Register Driver" : selected?.name}
                </h3>
              </div>
              <button type="button" onClick={() => setDrawerMode("none")} className="p-1 text-[var(--to-text-muted)] cursor-pointer"><X className="h-5 w-5" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-[5px] bg-[var(--to-red-soft)] border border-[var(--to-red)]/35 text-xs text-[var(--to-red)] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Full Name</label>
                <input name="name" required defaultValue={selected?.name || ""} placeholder="e.g. Suresh Raina" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Licence Number</label>
                  <input
                    name="licenseNumber"
                    required
                    value={licenseDraft}
                    onChange={(e) => setLicenseDraft(e.target.value)}
                    placeholder="GJ0120220014582"
                    className={`${inputClass} font-mono-tech uppercase`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Licence Class</label>
                  <select name="licenseCategory" defaultValue={selected?.licenseCategory || "LMV"} className={inputClass}>
                    <option value="LMV">LMV (Light)</option>
                    <option value="HMV">HMV (Heavy)</option>
                  </select>
                </div>
              </div>

              {/* Live Indian RTO Licence Decoder Preview */}
              {licenseDraft.trim().length > 0 && (
                <div
                  className={`p-3 rounded-[5px] border text-[11px] font-mono-tech space-y-1 ${
                    liveDlCheck.formatStatus === "morth-valid"
                      ? "bg-[var(--to-accent-soft)] border-[var(--to-accent-border)] text-[var(--to-accent-text)]"
                      : liveDlCheck.formatStatus === "legacy-short"
                      ? "bg-[var(--to-amber-soft)] border-[var(--to-amber)]/35 text-[var(--to-amber)]"
                      : "bg-[var(--to-red-soft)] border-[var(--to-red)]/35 text-[var(--to-red)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>{liveDlCheck.summary}</span>
                    {liveDlCheck.issueYear && <span>Issued {liveDlCheck.issueYear}</span>}
                  </div>
                  {liveDlCheck.issues.length > 0 && (
                    <p className="text-[10px] opacity-90">{liveDlCheck.issues[0]}</p>
                  )}
                  <p className="text-[9.5px] opacity-75">
                    Local MoRTH format check only — verify officially on parivahan.gov.in if needed.
                  </p>
                </div>
              )}
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Licence Expiry Date</label>
                <input
                  name="licenseExpiry"
                  type="date"
                  required
                  defaultValue={selected ? new Date(selected.licenseExpiry).toISOString().split("T")[0] : ""}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Contact Number</label>
                <input name="contactNumber" required defaultValue={selected?.contactNumber || ""} placeholder="9876543210" className={`${inputClass} font-mono-tech`} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Recorded Score (0–100)</label>
                  <input name="safetyScore" type="number" min="0" max="100" required defaultValue={selected?.tripCompletionRate ?? 95} className={`${inputClass} font-mono-tech`} />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Duty Status</label>
                  <select name="activeStatus" defaultValue={selected?.activeStatus || "Available"} className={inputClass}>
                    <option value="Available">Available</option>
                    {drawerMode === "edit" && selected?.activeStatus === "On Trip" && (
                      <option value="On Trip">On Trip</option>
                    )}
                    <option value="Off Duty">Off Duty</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex justify-end gap-2">
              <button type="button" onClick={() => setDrawerMode("none")} className="h-9 px-3.5 rounded-[5px] border border-[var(--to-border-strong)] text-xs cursor-pointer">Cancel</button>
              <button type="submit" disabled={isPending} className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer">
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {drawerMode === "add" ? "Register Driver" : "Save Record"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
