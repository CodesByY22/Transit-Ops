"use client";

import React from "react";

interface UtilizationGaugeProps {
  percentage: number;
  activeCount: number;
  serviceableCount: number;
  availableCount: number;
  inShopCount: number;
}

export function UtilizationGauge({
  percentage,
  activeCount,
  serviceableCount,
  availableCount,
  inShopCount,
}: UtilizationGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = 84;
  const cx = 110;
  const cy = 104;
  // Semi-circular arc from 180deg (left) to 0deg (right)
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamped / 100);

  // Tick marks along the 180° cluster dial
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const angle = Math.PI - (i / 10) * Math.PI;
    const isMajor = i % 2 === 0;
    const inner = radius - (isMajor ? 14 : 9);
    const outer = radius - 3;
    return {
      x1: cx + Math.cos(angle) * inner,
      y1: cy - Math.sin(angle) * inner,
      x2: cx + Math.cos(angle) * outer,
      y2: cy - Math.sin(angle) * outer,
      isMajor,
    };
  });

  // Needle position
  const needleAngle = Math.PI - (clamped / 100) * Math.PI;
  const nx = cx + Math.cos(needleAngle) * (radius - 20);
  const ny = cy - Math.sin(needleAngle) * (radius - 20);

  const gaugeColor =
    clamped >= 75
      ? "var(--to-accent-fill)"
      : clamped >= 40
      ? "var(--to-cyan)"
      : "var(--to-amber)";

  return (
    <div className="panel rounded-[8px] p-5 flex flex-col justify-between h-full relative overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--to-text-muted)]">
            Cluster · Fleet Utilization
          </p>
          <p className="text-xs text-[var(--to-text-subtle)] mt-0.5">
            On-trip vehicles ÷ active-in-service fleet
          </p>
        </div>
        <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-[4px] border border-[var(--to-border)] text-[var(--to-text-muted)]">
          LIVE DB
        </span>
      </div>

      {/* Semi-circular Automotive Instrument Gauge */}
      <div className="flex flex-col items-center justify-center my-2">
        <svg viewBox="0 0 220 120" className="w-full max-w-[260px]" role="img" aria-label={`Fleet utilization ${clamped}%`}>
          {/* Track */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="var(--to-border)"
            strokeWidth="12"
            strokeLinecap="butt"
          />
          {/* Progress arc */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke={gaugeColor}
            strokeWidth="12"
            strokeLinecap="butt"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-700 ease-out"
          />
          {/* Ticks */}
          {ticks.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.isMajor ? "var(--to-text-muted)" : "var(--to-border-strong)"}
              strokeWidth={t.isMajor ? 1.8 : 1}
            />
          ))}
          {/* Pointer dot on inner track */}
          <circle cx={nx} cy={ny} r="3.5" fill="var(--to-text)" />

          {/* Digital readout */}
          <text
            x={cx}
            y={cy - 18}
            textAnchor="middle"
            className="font-display font-bold tabular-nums"
            fill="var(--to-text)"
            fontSize="38"
          >
            {clamped}
            <tspan fontSize="18" fill="var(--to-text-muted)" dx="2">
              %
            </tspan>
          </text>
          <text
            x={cx}
            y={cy - 1}
            textAnchor="middle"
            className="font-mono-tech uppercase"
            fill="var(--to-text-muted)"
            fontSize="9"
            letterSpacing="1.8"
          >
            {activeCount} / {serviceableCount} Active Units
          </text>
          {/* Scale labels */}
          <text x={cx - radius} y={cy + 14} textAnchor="middle" className="font-mono-tech" fill="var(--to-text-subtle)" fontSize="9">
            0
          </text>
          <text x={cx} y={cy - radius - 10} textAnchor="middle" className="font-mono-tech" fill="var(--to-text-subtle)" fontSize="9">
            50
          </text>
          <text x={cx + radius} y={cy + 14} textAnchor="middle" className="font-mono-tech" fill="var(--to-text-subtle)" fontSize="9">
            100
          </text>
        </svg>
      </div>

      {/* Bottom Readout Strip */}
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--to-border)]">
        <div>
          <p className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">Ready</p>
          <p className="font-mono-tech text-base font-bold text-[var(--to-accent-text)] tabular-nums mt-0.5">
            {availableCount}
          </p>
        </div>
        <div>
          <p className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">On Route</p>
          <p className="font-mono-tech text-base font-bold text-[var(--to-cyan)] tabular-nums mt-0.5">
            {activeCount}
          </p>
        </div>
        <div>
          <p className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">In Shop</p>
          <p className="font-mono-tech text-base font-bold text-[var(--to-amber)] tabular-nums mt-0.5">
            {inShopCount}
          </p>
        </div>
      </div>
    </div>
  );
}
