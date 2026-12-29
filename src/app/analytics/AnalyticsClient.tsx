"use client";

import React, { useState } from "react";
import { csvEscape, formatCurrency } from "@/lib/domain";
import {
  Activity,
  Award,
  Download,
  FileSpreadsheet,
  Info,
  Percent,
  Printer,
  TrendingUp,
} from "lucide-react";

interface VehicleMetric {
  registrationNumber: string;
  model: string;
  type: string;
  revenue: number;
  fuelCost: number;
  maintenanceCost: number;
  totalCost: number;
  netProfit: number;
  roi: number;
  fuelEfficiency: number | null;
  costPerKm: number | null;
  completedTrips: number;
}

interface MonthlyPoint {
  month: string;
  revenue: number;
  expenses: number;
  maintenance: number;
}

interface AnalyticsPayload {
  utilization: number;
  driverAvgSafety: number;
  realTripCompletionRate: number;
  completedCount: number;
  cancelledCount: number;
  totalRevenue: number;
  totalExpenses: number;
  roiChartData: VehicleMetric[];
  costliestVehicles: VehicleMetric[];
  monthlySeries: MonthlyPoint[];
  insight: string | null;
  depotName: string;
  currency: string;
}

export default function AnalyticsClient({ data }: { data: AnalyticsPayload }) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const fmt = (n: number) => formatCurrency(n, data.currency);

  const handleExportCSV = () => {
    const rows: string[] = [];
    rows.push(["TRANSITOPS BUSINESS INTELLIGENCE REPORT", data.depotName].map(csvEscape).join(","));
    rows.push(["Generated", new Date().toISOString()].map(csvEscape).join(","));
    rows.push("");
    rows.push("Metric,Value");
    rows.push(`Fleet Utilization,${data.utilization}%`);
    rows.push(`Avg Driver Safety Score,${data.driverAvgSafety.toFixed(1)}/100`);
    rows.push(`Closed Trip Completion Rate,${data.realTripCompletionRate.toFixed(1)}% (${data.completedCount}/${data.completedCount + data.cancelledCount})`);
    rows.push("");
    rows.push("Registration,Model,Revenue,Fuel Cost,Maintenance Cost,Total Cost,Net Profit,ROI (%),Fuel Efficiency (km/L),Cost per km");
    data.costliestVehicles.forEach((v) => {
      rows.push(
        [
          v.registrationNumber,
          v.model,
          v.revenue,
          v.fuelCost,
          v.maintenanceCost,
          v.totalCost,
          v.netProfit,
          `${v.roi}%`,
          v.fuelEfficiency === null ? "Insufficient Data" : v.fuelEfficiency,
          v.costPerKm === null ? "N/A" : v.costPerKm,
        ]
          .map(csvEscape)
          .join(",")
      );
    });

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transitops_bi_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Signed ROI chart baseline scale
  const maxAbsRoi = Math.max(
    10,
    ...data.roiChartData.map((v) => Math.abs(v.roi))
  );

  // Revenue vs Expenses SVG scale
  const chartW = 540;
  const chartH = 220;
  const padL = 62;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const maxRevExp = Math.max(
    1000,
    ...data.monthlySeries.flatMap((m) => [m.revenue, m.expenses])
  );
  const maxMaint = Math.max(1000, ...data.monthlySeries.map((m) => m.maintenance));

  return (
    <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Header & Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--to-accent-text)]">
            Financial Intelligence &amp; Unit Economics
          </p>
          <p className="text-xs text-[var(--to-text-muted)] mt-0.5">
            {data.insight || "All figures computed directly from recorded Trips, Fuel & Workshop logs."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="btn-lime h-9 px-3.5 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="panel h-9 px-3.5 rounded-[5px] text-xs font-medium text-[var(--to-text)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="panel rounded-[6px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[var(--to-border)] overflow-hidden">
        <div className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[var(--to-text-muted)]">
            <span className="font-mono-tech text-[10px] uppercase">Fleet Utilization</span>
            <Percent className="h-3.5 w-3.5 text-[var(--to-cyan)]" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[var(--to-text)]">
            {data.utilization}%
          </p>
          <p className="text-[10.5px] text-[var(--to-text-subtle)]">On-trip ÷ non-retired fleet</p>
        </div>

        <div className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[var(--to-text-muted)]">
            <span className="font-mono-tech text-[10px] uppercase">Reported Safety Avg</span>
            <Award className="h-3.5 w-3.5 text-[var(--to-amber)]" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[var(--to-text)]">
            {data.driverAvgSafety.toFixed(1)}
            <span className="text-sm text-[var(--to-text-muted)]">/100</span>
          </p>
          <p className="text-[10.5px] text-[var(--to-text-subtle)]">Mean of driver registry scores</p>
        </div>

        <div className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[var(--to-text-muted)]">
            <span className="font-mono-tech text-[10px] uppercase">Trip Completion Rate</span>
            <Activity className="h-3.5 w-3.5 text-[var(--to-accent-text)]" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[var(--to-accent-text)]">
            {data.realTripCompletionRate.toFixed(1)}%
          </p>
          <p className="text-[10.5px] text-[var(--to-text-subtle)]">
            {data.completedCount} completed / {data.completedCount + data.cancelledCount} closed
          </p>
        </div>

        <div className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[var(--to-text-muted)]">
            <span className="font-mono-tech text-[10px] uppercase">Net Fleet Return*</span>
            <TrendingUp className="h-3.5 w-3.5 text-[var(--to-emerald)]" />
          </div>
          <p
            className="font-display text-2xl font-bold tabular-nums"
            style={{
              color:
                data.totalRevenue - data.totalExpenses >= 0
                  ? "var(--to-accent-text)"
                  : "var(--to-red)",
            }}
          >
            {fmt(data.totalRevenue - data.totalExpenses)}
          </p>
          <p className="text-[10.5px] text-[var(--to-text-subtle)]">Est. revenue − fuel &amp; maint</p>
        </div>
      </div>

      {/* Charts Grid Row 1: Actual Monthly Series */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Revenue vs Expenses */}
        <div className="panel rounded-[8px] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
                Revenue vs Operating Expenses
              </h3>
              <p className="text-[11px] text-[var(--to-text-muted)]">
                Showing {data.monthlySeries.length} recorded month{data.monthlySeries.length === 1 ? "" : "s"} (no fabricated gaps)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono-tech uppercase text-[var(--to-text-muted)]">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--to-accent-fill)]" /> Rev</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--to-red)]" /> Exp</span>
            </div>
          </div>

          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full" role="img" aria-label="Monthly revenue versus expenses">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + (1 - t) * (chartH - padT - padB);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="var(--to-border)" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 4"} />
                  <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="9.5" fill="var(--to-text-subtle)" className="font-mono-tech">
                    {Math.round((maxRevExp * t) / 1000)}k
                  </text>
                </g>
              );
            })}

            {data.monthlySeries.map((m, idx) => {
              const slotW = (chartW - padL - padR) / Math.max(1, data.monthlySeries.length);
              const cx = padL + slotW * idx + slotW / 2;
              const barW = Math.min(28, slotW * 0.28);
              const hRev = ((chartH - padT - padB) * m.revenue) / maxRevExp;
              const hExp = ((chartH - padT - padB) * m.expenses) / maxRevExp;
              const active = hoveredMonth === m.month;

              return (
                <g
                  key={m.month}
                  onMouseEnter={() => setHoveredMonth(m.month)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="cursor-pointer"
                >
                  <rect x={cx - barW - 3} y={chartH - padB - hRev} width={barW} height={hRev} rx="2" fill="var(--to-accent-fill)" opacity={active ? 1 : 0.88} />
                  <rect x={cx + 3} y={chartH - padB - hExp} width={barW} height={hExp} rx="2" fill="var(--to-red)" opacity={active ? 1 : 0.85} />
                  <text x={cx} y={chartH - 12} textAnchor="middle" fontSize="10" fill="var(--to-text-muted)" className="font-mono-tech">
                    {m.month}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Maintenance Outlay Trend */}
        <div className="panel rounded-[8px] p-5 space-y-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
              Maintenance Outlay Trend
            </h3>
            <p className="text-[11px] text-[var(--to-text-muted)]">
              Monthly workshop spend from MaintenanceLog records
            </p>
          </div>

          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full" role="img" aria-label="Monthly maintenance outlay">
            {[0, 0.5, 1].map((t) => {
              const y = padT + (1 - t) * (chartH - padT - padB);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="var(--to-border)" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 4"} />
                  <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="9.5" fill="var(--to-text-subtle)" className="font-mono-tech">
                    {Math.round((maxMaint * t) / 1000)}k
                  </text>
                </g>
              );
            })}

            {(() => {
              const pts = data.monthlySeries.map((m, idx) => {
                const slotW = (chartW - padL - padR) / Math.max(1, data.monthlySeries.length);
                const x = padL + slotW * idx + slotW / 2;
                const y = chartH - padB - ((chartH - padT - padB) * m.maintenance) / maxMaint;
                return { x, y, ...m };
              });
              const path = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
              return (
                <g>
                  <path d={path} fill="none" stroke="var(--to-amber)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  {pts.map((p) => (
                    <g key={p.month}>
                      <circle cx={p.x} cy={p.y} r="4.5" fill="var(--to-amber)" stroke="var(--to-surface)" strokeWidth="2" />
                      <text x={p.x} y={p.y - 11} textAnchor="middle" fontSize="9.5" fill="var(--to-text)" className="font-mono-tech font-bold">
                        {fmt(p.maintenance)}
                      </text>
                      <text x={p.x} y={chartH - 12} textAnchor="middle" fontSize="10" fill="var(--to-text-muted)" className="font-mono-tech">
                        {p.month}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })()}
          </svg>
        </div>
      </div>

      {/* Charts Grid Row 2: Signed Zero-Baseline ROI & Honest Trip-Matched Fuel Efficiency */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Signed Horizontal ROI Chart */}
        <div className="panel rounded-[8px] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
                Signed Vehicle ROI (%)
              </h3>
              <p className="text-[11px] text-[var(--to-text-muted)]">
                Negative returns extend left of the 0% baseline; positive extend right.
              </p>
            </div>
            <span className="font-mono-tech text-[9.5px] text-[var(--to-text-subtle)] border border-[var(--to-border)] px-1.5 py-0.5 rounded-[3px]">
              0% BASELINE
            </span>
          </div>

          <div className="space-y-2.5">
            {data.roiChartData.map((v) => {
              const widthPct = Math.min(100, (Math.abs(v.roi) / maxAbsRoi) * 100);
              const isPos = v.roi >= 0;
              return (
                <div key={v.registrationNumber} className="grid grid-cols-[120px_1fr_64px] items-center gap-3 text-xs">
                  <div className="truncate">
                    <span className="font-mono-tech font-semibold text-[var(--to-text)]">{v.registrationNumber}</span>
                    <span className="block text-[10px] text-[var(--to-text-subtle)] truncate">{v.model}</span>
                  </div>

                  {/* Diverging Bar Track */}
                  <div className="relative h-5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[3px] grid grid-cols-2 overflow-hidden">
                    {/* Left half: Negative */}
                    <div className="flex justify-end items-center pr-px border-r border-[var(--to-text-subtle)]/60">
                      {!isPos && (
                        <div
                          className="h-3.5 rounded-l-[2px] bg-[var(--to-red)] transition-all duration-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      )}
                    </div>
                    {/* Right half: Positive */}
                    <div className="flex justify-start items-center pl-px">
                      {isPos && (
                        <div
                          className="h-3.5 rounded-r-[2px] bg-[var(--to-accent-fill)] transition-all duration-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      )}
                    </div>
                  </div>

                  <span
                    className="font-mono-tech font-bold text-right tabular-nums"
                    style={{ color: isPos ? "var(--to-accent-text)" : "var(--to-red)" }}
                  >
                    {v.roi > 0 ? `+${v.roi.toFixed(1)}%` : `${v.roi.toFixed(1)}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Trip-Matched Fuel Efficiency */}
        <div className="panel rounded-[8px] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
                Trip-Matched Fuel Efficiency (km/L)
              </h3>
              <p className="text-[11px] text-[var(--to-text-muted)]">
                Uses only completed trips with recorded fuel consumed (prevents distorted ratios).
              </p>
            </div>
            <Info className="h-4 w-4 text-[var(--to-cyan)] shrink-0 mt-0.5" />
          </div>

          <div className="space-y-2.5">
            {data.roiChartData.map((v) => {
              const hasData = v.fuelEfficiency !== null;
              const pct = hasData ? Math.min(100, (v.fuelEfficiency! / 10) * 100) : 0;
              return (
                <div key={v.registrationNumber} className="grid grid-cols-[120px_1fr_92px] items-center gap-3 text-xs">
                  <div className="truncate">
                    <span className="font-mono-tech font-semibold text-[var(--to-text)]">{v.registrationNumber}</span>
                    <span className="block text-[10px] text-[var(--to-text-subtle)] truncate">{v.model}</span>
                  </div>

                  <div className="h-4 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[3px] overflow-hidden flex items-center">
                    {hasData ? (
                      <div
                        className="h-full bg-[var(--to-cyan)] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    ) : (
                      <span className="px-2 font-mono-tech text-[9px] text-[var(--to-text-subtle)] uppercase">
                        Insufficient data
                      </span>
                    )}
                  </div>

                  <span className="font-mono-tech text-right tabular-nums font-semibold text-[var(--to-text)]">
                    {hasData ? `${v.fuelEfficiency} km/L` : "N/A"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Costliest Operational Vehicles Table */}
      <div className="panel rounded-[8px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)]/60">
          <h3 className="font-display text-sm font-semibold text-[var(--to-text)]">
            Costliest Operational Vehicles
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[var(--to-bg-subtle)] border-b border-[var(--to-border)] font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--to-text-muted)]">
              <tr>
                <th className="py-2.5 px-4">Registration</th>
                <th className="py-2.5 px-4">Model</th>
                <th className="py-2.5 px-4 text-right">Fuel Cost</th>
                <th className="py-2.5 px-4 text-right">Maintenance</th>
                <th className="py-2.5 px-4 text-right">Total Cost</th>
                <th className="py-2.5 px-4 text-right">Cost / km</th>
                <th className="py-2.5 px-4 text-right">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--to-border)]">
              {data.costliestVehicles.map((v) => (
                <tr key={v.registrationNumber} className="hover:bg-[var(--to-surface-hover)]">
                  <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--to-text)]">{v.registrationNumber}</td>
                  <td className="py-2.5 px-4 text-[var(--to-text-muted)]">{v.model} ({v.type})</td>
                  <td className="py-2.5 px-4 font-mono-tech text-right tabular-nums">{fmt(v.fuelCost)}</td>
                  <td className="py-2.5 px-4 font-mono-tech text-right text-[var(--to-amber)] tabular-nums">{fmt(v.maintenanceCost)}</td>
                  <td className="py-2.5 px-4 font-mono-tech font-bold text-right text-[var(--to-red)] tabular-nums">{fmt(v.totalCost)}</td>
                  <td className="py-2.5 px-4 font-mono-tech text-right tabular-nums text-[var(--to-text-muted)]">
                    {v.costPerKm !== null ? `${fmt(v.costPerKm)}/km` : "N/A"}
                  </td>
                  <td
                    className="py-2.5 px-4 font-mono-tech font-bold text-right tabular-nums"
                    style={{ color: v.roi >= 0 ? "var(--to-accent-text)" : "var(--to-red)" }}
                  >
                    {v.roi > 0 ? `+${v.roi}%` : `${v.roi}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2 border-t border-[var(--to-border)] bg-[var(--to-bg-subtle)] text-[10px] font-mono-tech text-[var(--to-text-subtle)] flex items-center gap-1.5">
          <Download className="h-3 w-3" />
          *Estimated revenue = (cargoWeight × ₹1.5) + (plannedDistance × ₹12) for Completed trips.
        </div>
      </div>
    </div>
  );
}
