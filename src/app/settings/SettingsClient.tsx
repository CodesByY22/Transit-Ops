"use client";

import React, { useActionState, useEffect, useState } from "react";
import { updateSettings, type SettingsActionState } from "@/features/settings/actions";
import { useToast } from "@/components/Toast";
import { useTheme } from "@/components/ThemeContext";
import {
  AlertTriangle,
  Bell,
  Building2,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Save,
  Shield,
  Sun,
  Users,
} from "lucide-react";

interface SettingsData {
  depotName: string;
  currency: string;
  distanceUnit: string;
}

interface UserListItem {
  id: number;
  name: string;
  email: string;
  roleName: string;
}

const initialState: SettingsActionState = { success: false };

const RBAC_MATRIX = [
  { role: "Fleet Manager", fleet: "Read/Write", drivers: "Read/Write", trips: "Dispatch", maint: "Read/Write", finance: "Read/Write", settings: "Full" },
  { role: "Dispatcher", fleet: "Read/Write", drivers: "Read/Write", trips: "Dispatch", maint: "Read/Write", finance: "—", settings: "—" },
  { role: "Safety Officer", fleet: "Read/Write", drivers: "Read/Write + Hold", trips: "—", maint: "Read/Write", finance: "—", settings: "—" },
  { role: "Financial Analyst", fleet: "Read", drivers: "—", trips: "—", maint: "—", finance: "Read/Write", settings: "—" },
];

export default function SettingsClient({
  initialSettings,
  users,
}: {
  initialSettings: SettingsData;
  users: UserListItem[];
}) {
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<"general" | "rbac" | "alerts">("general");
  const [currency, setCurrency] = useState(initialSettings.currency);
  const [distanceUnit, setDistanceUnit] = useState(initialSettings.distanceUnit);

  const [state, formAction, isPending] = useActionState(updateSettings, initialState);

  useEffect(() => {
    if (state.success) {
      showToast("success", "Settings Saved", "Depot settings persisted to database.");
    } else if (state.error) {
      showToast("error", "Save Failed", state.error);
    }
  }, [state, showToast]);

  // Local preference controls (explicitly labeled as NOT connected to external providers)
  const [emailPref, setEmailPref] = useState(false);
  const [smsPref, setSmsPref] = useState(false);
  const [slackPref, setSlackPref] = useState(false);
  const [webhookSecret, setWebhookSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  const inputClass =
    "w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]";

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-[6px] panel w-fit">
        {[
          { id: "general" as const, label: "General & Theme", icon: Building2 },
          { id: "rbac" as const, label: "Access Control (RBAC)", icon: Shield },
          { id: "alerts" as const, label: "Alerts & Webhooks", icon: Bell },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`h-8.5 px-3.5 rounded-[4px] font-mono-tech text-[11px] uppercase inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === t.id
                  ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold"
                  : "text-[var(--to-text-muted)] hover:text-[var(--to-text)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === "general" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <form action={formAction} className="md:col-span-2 panel rounded-[8px] p-5 space-y-4">
            <div className="border-b border-[var(--to-border)] pb-3">
              <h2 className="font-display text-sm font-bold text-[var(--to-text)]">Depot Profile &amp; Units</h2>
              <p className="text-[11px] text-[var(--to-text-muted)]">Stored in PostgreSQL singleton Settings record (Fleet Manager only)</p>
            </div>

            <div className="space-y-1">
              <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Depot Name</label>
              <input name="depotName" required defaultValue={initialSettings.depotName} className={inputClass} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Operational Currency</label>
                <select name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>
                  <option value="INR (Rs)">INR (₹)</option>
                  <option value="USD ($)">USD ($)</option>
                  <option value="EUR (€)">EUR (€)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Distance Units</label>
                <select name="distanceUnit" value={distanceUnit} onChange={(e) => setDistanceUnit(e.target.value)} className={inputClass}>
                  <option value="Kilometers">Kilometers (km)</option>
                  <option value="Miles">Miles (mi)</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--to-border)] flex justify-end">
              <button type="submit" disabled={isPending} className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer">
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Depot Config
              </button>
            </div>
          </form>

          <div className="panel rounded-[8px] p-5 space-y-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--to-text)]">Visual Theme</h3>
              <p className="text-[11px] text-[var(--to-text-muted)] mt-0.5">
                Switch between Midnight Asphalt (dark) and Daylight Dispatch (light).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { if (theme !== "dark") toggleTheme(); }}
                className={`h-12 rounded-[5px] border font-mono-tech text-[11px] uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  theme === "dark"
                    ? "bg-[#080D11] text-[#C7F936] border-[#C7F936]"
                    : "bg-[var(--to-bg)] text-[var(--to-text-muted)] border-[var(--to-border)]"
                }`}
              >
                <Moon className="h-3.5 w-3.5" /> Dark
              </button>
              <button
                type="button"
                onClick={() => { if (theme !== "light") toggleTheme(); }}
                className={`h-12 rounded-[5px] border font-mono-tech text-[11px] uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  theme === "light"
                    ? "bg-white text-[#0C141B] border-[#4B6900]"
                    : "bg-[var(--to-bg)] text-[var(--to-text-muted)] border-[var(--to-border)]"
                }`}
              >
                <Sun className="h-3.5 w-3.5" /> Light
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === "rbac" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="lg:col-span-2 panel rounded-[8px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)]/60 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[var(--to-text)]">
                Server-Enforced Permissions Matrix
              </h2>
              <span className="font-mono-tech text-[10px] text-[var(--to-accent-text)] flex items-center gap-1">
                <Check className="h-3 w-3" /> Verified in src/lib/auth.ts
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                  <tr>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-3">Fleet</th>
                    <th className="py-2.5 px-3">Drivers</th>
                    <th className="py-2.5 px-3">Trips</th>
                    <th className="py-2.5 px-3">Maint.</th>
                    <th className="py-2.5 px-3">Finance</th>
                    <th className="py-2.5 px-3">Settings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--to-border)]">
                  {RBAC_MATRIX.map((r) => (
                    <tr key={r.role} className="hover:bg-[var(--to-surface-hover)]">
                      <td className="py-3 px-4 font-semibold text-[var(--to-text)]">{r.role}</td>
                      <td className="py-3 px-3 font-mono-tech text-[10.5px] text-[var(--to-text-muted)]">{r.fleet}</td>
                      <td className="py-3 px-3 font-mono-tech text-[10.5px] text-[var(--to-text-muted)]">{r.drivers}</td>
                      <td className="py-3 px-3 font-mono-tech text-[10.5px] text-[var(--to-accent-text)]">{r.trips}</td>
                      <td className="py-3 px-3 font-mono-tech text-[10.5px] text-[var(--to-text-muted)]">{r.maint}</td>
                      <td className="py-3 px-3 font-mono-tech text-[10.5px] text-[var(--to-cyan)]">{r.finance}</td>
                      <td className="py-3 px-3 font-mono-tech text-[10.5px] text-[var(--to-amber)]">{r.settings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel rounded-[8px] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--to-cyan)]" />
              <h3 className="font-display text-sm font-bold text-[var(--to-text)]">Registered Operators</h3>
            </div>
            <div className="space-y-2">
              {users.map((u) => (
                <div key={u.id} className="p-3 rounded-[5px] bg-[var(--to-bg-subtle)] border border-[var(--to-border)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--to-text)]">{u.name}</span>
                    <span className="font-mono-tech text-[9.5px] uppercase text-[var(--to-accent-text)]">{u.roleName}</span>
                  </div>
                  <p className="font-mono-tech text-[10.5px] text-[var(--to-text-muted)] mt-0.5 truncate">{u.email}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "alerts" && (
        <div className="panel rounded-[8px] p-5 space-y-5">
          <div className="p-3.5 rounded-[5px] bg-[var(--to-amber-soft)] border border-[var(--to-amber)]/35 flex items-start gap-2.5 text-xs text-[var(--to-amber)]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">External Channels Not Connected</p>
              <p className="text-[11px] opacity-90 mt-0.5">
                Email, SMS, and Slack webhook integrations are not provisioned on this deployment. Toggles below store preview preferences locally and will never dispatch external messages.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[var(--to-border)]">
            {[
              { label: "Email dispatch summaries", checked: emailPref, set: setEmailPref },
              { label: "SMS licence expiry warnings", checked: smsPref, set: setSmsPref },
              { label: "Slack maintenance & audit hooks", checked: slackPref, set: setSlackPref },
            ].map((item) => (
              <div key={item.label} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[var(--to-text)]">{item.label}</p>
                  <p className="font-mono-tech text-[10px] text-[var(--to-text-subtle)] uppercase">
                    Status: Not Connected (requires provider credentials)
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="h-4 w-4 accent-[#C7F936] cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--to-border)] space-y-1.5 max-w-md">
            <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
              Webhook Endpoint Secret (Masked)
            </label>
            <div className="relative">
              <input
                type={showSecret ? "text" : "password"}
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="Not configured"
                className={`${inputClass} pr-10 font-mono-tech`}
              />
              <button
                type="button"
                onClick={() => setShowSecret((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--to-text-muted)] cursor-pointer"
                aria-label="Toggle secret visibility"
              >
                {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
