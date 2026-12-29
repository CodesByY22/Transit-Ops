import React from "react";

interface VehicleSilhouetteProps {
  type: string;
  status?: string;
  className?: string;
}

function getAccentColor(status?: string): string {
  switch (status) {
    case "Available":
      return "var(--to-accent-text)";
    case "On Trip":
    case "In Transit":
      return "var(--to-cyan)";
    case "In Shop":
      return "var(--to-amber)";
    case "Retired":
      return "var(--to-red)";
    default:
      return "var(--to-text-muted)";
  }
}

export function VehicleSilhouette({ type, status, className = "w-full h-16" }: VehicleSilhouetteProps) {
  const accent = getAccentColor(status);
  const t = type.toLowerCase();

  if (t.includes("van")) {
    return (
      <svg viewBox="0 0 180 68" className={className} fill="none" aria-label="Cargo van silhouette">
        {/* Ground lane rule */}
        <line x1="6" y1="57" x2="174" y2="57" stroke="var(--to-border-strong)" strokeWidth="1.5" strokeDasharray="6 4" />
        {/* Van Body */}
        <path
          d="M22 48V24C22 19 26 15 31 15H106C110 15 113 17 116 20L132 31L152 34C157 35 160 39 160 44V48H22Z"
          fill="var(--to-surface-elevated)"
          stroke={accent}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Cargo bay panel lines */}
        <line x1="94" y1="15" x2="94" y2="48" stroke="var(--to-border-strong)" strokeWidth="1.2" />
        <line x1="30" y1="28" x2="88" y2="28" stroke="var(--to-border)" strokeWidth="1" strokeDasharray="3 3" />
        {/* Window */}
        <path d="M102 20H111L124 31H102V20Z" fill="var(--to-bg)" stroke="var(--to-border-strong)" strokeWidth="1.2" />
        {/* Headlight & accent strip */}
        <rect x="154" y="39" width="5" height="3" rx="1" fill={accent} />
        <rect x="28" y="36" width="58" height="2.5" rx="1" fill={accent} fillOpacity="0.45" />
        {/* Wheels */}
        <circle cx="54" cy="49" r="8.5" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
        <circle cx="54" cy="49" r="3" fill={accent} />
        <circle cx="132" cy="49" r="8.5" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
        <circle cx="132" cy="49" r="3" fill={accent} />
      </svg>
    );
  }

  if (t.includes("mini")) {
    return (
      <svg viewBox="0 0 180 68" className={className} fill="none" aria-label="Mini truck silhouette">
        <line x1="6" y1="57" x2="174" y2="57" stroke="var(--to-border-strong)" strokeWidth="1.5" strokeDasharray="6 4" />
        {/* Cargo Box */}
        <rect
          x="18"
          y="16"
          width="86"
          height="28"
          rx="2.5"
          fill="var(--to-surface-elevated)"
          stroke={accent}
          strokeWidth="1.8"
        />
        <line x1="26" y1="24" x2="96" y2="24" stroke="var(--to-border)" strokeWidth="1" />
        <line x1="26" y1="32" x2="96" y2="32" stroke="var(--to-border)" strokeWidth="1" />
        {/* Chassis Rail */}
        <rect x="18" y="44" width="136" height="5" rx="1" fill="var(--to-border-strong)" />
        {/* Cab */}
        <path
          d="M110 44V20H134C138 20 142 23 144 27L153 35C155 37 156 39 156 42V44H110Z"
          fill="var(--to-surface-elevated)"
          stroke={accent}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M118 24H132L141 33H118V24Z" fill="var(--to-bg)" stroke="var(--to-border-strong)" strokeWidth="1.2" />
        <rect x="150" y="38" width="5" height="3" rx="1" fill={accent} />
        {/* Wheels */}
        <circle cx="48" cy="49" r="8" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
        <circle cx="48" cy="49" r="2.8" fill={accent} />
        <circle cx="132" cy="49" r="8" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
        <circle cx="132" cy="49" r="2.8" fill={accent} />
      </svg>
    );
  }

  // Heavy Commercial Freight Truck
  return (
    <svg viewBox="0 0 180 68" className={className} fill="none" aria-label="Heavy freight truck silhouette">
      <line x1="6" y1="57" x2="174" y2="57" stroke="var(--to-border-strong)" strokeWidth="1.5" strokeDasharray="6 4" />
      {/* Trailer Container */}
      <rect
        x="10"
        y="10"
        width="108"
        height="34"
        rx="2"
        fill="var(--to-surface-elevated)"
        stroke={accent}
        strokeWidth="1.8"
      />
      {/* Vertical ribbing on container */}
      {[28, 46, 64, 82, 100].map((x) => (
        <line key={x} x1={x} y1="13" x2={x} y2="41" stroke="var(--to-border)" strokeWidth="1" />
      ))}
      <rect x="18" y="36" width="92" height="2.5" rx="1" fill={accent} fillOpacity="0.45" />
      {/* Coupling */}
      <rect x="118" y="40" width="8" height="4" fill="var(--to-border-strong)" />
      {/* Tractor Chassis */}
      <rect x="10" y="44" width="154" height="5" rx="1" fill="var(--to-border-strong)" />
      {/* Cab */}
      <path
        d="M124 44V16H147C151 16 154 18 156 22L162 32L166 36V44H124Z"
        fill="var(--to-surface-elevated)"
        stroke={accent}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M132 21H146L153 31H132V21Z" fill="var(--to-bg)" stroke="var(--to-border-strong)" strokeWidth="1.2" />
      <rect x="160" y="37" width="5" height="3" rx="1" fill={accent} />
      {/* Multi-axle Wheels */}
      <circle cx="32" cy="49" r="7.5" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
      <circle cx="32" cy="49" r="2.5" fill={accent} />
      <circle cx="50" cy="49" r="7.5" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
      <circle cx="50" cy="49" r="2.5" fill={accent} />
      <circle cx="110" cy="49" r="7.5" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
      <circle cx="110" cy="49" r="2.5" fill={accent} />
      <circle cx="147" cy="49" r="7.5" fill="var(--to-bg)" stroke="var(--to-text)" strokeWidth="2" />
      <circle cx="147" cy="49" r="2.5" fill={accent} />
    </svg>
  );
}

interface CargoBayVisualizerProps {
  cargoWeight: number;
  maxCapacity: number;
  vehicleLabel?: string;
}

export function CargoBayVisualizer({ cargoWeight, maxCapacity, vehicleLabel }: CargoBayVisualizerProps) {
  const safeMax = Math.max(1, maxCapacity);
  const pct = Math.round((Math.max(0, cargoWeight) / safeMax) * 100);
  const clampedPct = Math.min(100, Math.max(0, pct));
  const overloaded = cargoWeight > maxCapacity;
  const tight = !overloaded && pct >= 88;
  const fillColor = overloaded
    ? "var(--to-red)"
    : tight
    ? "var(--to-amber)"
    : "var(--to-accent-fill)";

  return (
    <div className="panel-elevated rounded-[6px] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
            Cargo Bay Load Visualizer
          </p>
          {vehicleLabel && (
            <p className="text-xs font-semibold text-[var(--to-text)] mt-0.5">{vehicleLabel}</p>
          )}
        </div>
        <div className="text-right">
          <span
            className={`font-mono-tech text-lg font-bold tabular-nums ${
              overloaded
                ? "text-[var(--to-red)]"
                : tight
                ? "text-[var(--to-amber)]"
                : "text-[var(--to-accent-text)]"
            }`}
          >
            {pct}%
          </span>
          <p className="font-mono-tech text-[10px] text-[var(--to-text-muted)]">
            {cargoWeight.toLocaleString("en-IN")} / {maxCapacity.toLocaleString("en-IN")} kg
          </p>
        </div>
      </div>

      {/* Cutaway Freight Bay SVG */}
      <div className="flex items-end gap-1.5">
        <div
          className="relative flex-1 h-12 rounded-[4px] border-[1.5px] bg-[var(--to-bg)] overflow-hidden"
          style={{
            borderColor: overloaded ? "var(--to-red)" : "var(--to-border-strong)",
          }}
        >
          {/* Container guide ticks */}
          <div className="absolute inset-0 grid grid-cols-5 pointer-events-none">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="border-r border-[var(--to-border)]/60 last:border-r-0" />
            ))}
          </div>
          {/* Dynamic fill */}
          <div
            className="h-full transition-all duration-300 ease-out relative"
            style={{
              width: `${clampedPct}%`,
              backgroundColor: fillColor,
              opacity: overloaded ? 0.85 : 0.9,
            }}
          >
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-45deg, transparent, transparent 6px, rgba(8,13,17,0.7) 6px, rgba(8,13,17,0.7) 10px)",
              }}
            />
          </div>
        </div>
        {/* Stylized truck cab end */}
        <svg viewBox="0 0 36 44" className="h-12 w-9 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M2 40V6H19C23 6 26 9 28 13L34 25V40H2Z"
            fill="var(--to-surface)"
            stroke={overloaded ? "var(--to-red)" : "var(--to-border-strong)"}
            strokeWidth="1.6"
          />
          <path d="M9 11H19L26 23H9V11Z" fill="var(--to-bg)" stroke="var(--to-border-strong)" strokeWidth="1.2" />
          <rect x="29" y="31" width="4" height="3" rx="0.5" fill={overloaded ? "var(--to-red)" : "var(--to-cyan)"} />
        </svg>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono-tech">
        {overloaded ? (
          <span className="text-[var(--to-red)] font-semibold">
            OVERLOAD: +{(cargoWeight - maxCapacity).toLocaleString("en-IN")} kg above limit — Dispatch blocked
          </span>
        ) : (
          <span className="text-[var(--to-text-muted)]">
            Remaining: <strong className="text-[var(--to-text)]">{(maxCapacity - cargoWeight).toLocaleString("en-IN")} kg</strong>
          </span>
        )}
        <span className="text-[var(--to-text-subtle)]">
          {overloaded ? "BLOCKED" : tight ? "NEAR MAX" : "OPTIMAL"}
        </span>
      </div>
    </div>
  );
}
