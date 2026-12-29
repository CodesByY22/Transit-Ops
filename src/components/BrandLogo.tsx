import React from "react";

interface BrandLogoProps {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function BrandLogo({ compact = false, size = "md", subtitle = "MISSION CONTROL" }: BrandLogoProps) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const textSize = size === "sm" ? "text-sm" : size === "lg" ? "text-2xl" : "text-[15px]";

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} shrink-0 rounded-[7px] bg-[#080D11] border border-[#23303D] flex items-center justify-center relative overflow-hidden`}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M11 18H53L46 29H37V49L27 54V29H18L11 18Z" fill="#C7F936" />
          <path
            d="M32 31V48"
            stroke="#080D11"
            strokeWidth="2.8"
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
          <circle cx="15" cy="18" r="3.2" fill="#22D3EE" />
          <circle cx="49" cy="18" r="3.2" fill="#22D3EE" />
        </svg>
      </div>

      {!compact && (
        <div className="min-w-0 leading-none">
          <div className={`font-display font-bold tracking-tight text-[var(--to-text)] ${textSize}`}>
            Transit<span className="text-[var(--to-accent-text)]">Ops</span>
          </div>
          {subtitle && (
            <p className="font-mono-tech text-[9px] tracking-[0.18em] uppercase text-[var(--to-text-muted)] mt-1 truncate">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
