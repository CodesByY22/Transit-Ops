"use client";

import React, { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { login, demoLogin, type AuthState } from "@/features/auth/actions";
import type { UserRole } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Route,
  ShieldAlert,
  ShieldCheck,
  Truck,
} from "lucide-react";

const initialState: AuthState = { success: false };

const DEMO_ROLES: {
  role: UserRole;
  code: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}[] = [
  {
    role: "Fleet Manager",
    code: "FULL ACCESS",
    desc: "Fleet, dispatch, compliance, finance & settings",
    icon: Truck,
    accent: "var(--to-accent-text)",
  },
  {
    role: "Dispatcher",
    code: "OPERATIONS",
    desc: "Trip planning, vehicle assignment & live board",
    icon: Route,
    accent: "var(--to-cyan)",
  },
  {
    role: "Safety Officer",
    code: "COMPLIANCE",
    desc: "Driver licences, suspension & workshop holds",
    icon: ShieldCheck,
    accent: "var(--to-amber)",
  },
  {
    role: "Financial Analyst",
    code: "INTELLIGENCE",
    desc: "Fuel ledger, cost center & ROI reporting",
    icon: BarChart3,
    accent: "var(--to-emerald)",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(login, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [demoPendingRole, setDemoPendingRole] = useState<UserRole | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (state.success) {
      router.push("/dashboard");
      router.refresh();
    }
  }, [state.success, router]);

  useEffect(() => {
    if (state.lockoutRemaining) setCountdown(state.lockoutRemaining);
  }, [state.lockoutRemaining]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((p) => p - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleDemoLogin = (role: UserRole) => {
    setDemoError(null);
    setDemoPendingRole(role);
    startTransition(async () => {
      const res = await demoLogin(role);
      if (res.success) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setDemoError(res.error || "Demo sign-in unavailable.");
        setDemoPendingRole(null);
      }
    });
  };

  const displayError = demoError || state.error;

  return (
    <div className="min-h-screen flex bg-[#080D11] text-[#EDF2F7] overflow-hidden">
      {/* LEFT PANEL: Clean 3-Zone Cinematic Transportation Layout (Zero Text Overlap) */}
      <section className="hidden lg:flex lg:w-[54%] xl:w-[58%] relative flex-col justify-between p-8 xl:p-11 overflow-hidden border-r border-[#23303D] bg-[#080D11]">
        {/* Subtle industrial atmosphere + highway grid background */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 75% 50% at 50% 42%, rgba(34,211,238,0.09), transparent 68%), radial-gradient(ellipse 55% 40% at 18% 18%, rgba(199,249,54,0.07), transparent 60%), linear-gradient(180deg, #080D11 0%, #0B1218 55%, #080D11 100%)",
          }}
        />
        <div className="absolute inset-0 bg-highway-grid opacity-70 pointer-events-none" />

        {/* Zone 1: Top Branding + Honest Label */}
        <div className="relative z-10 flex items-center justify-between gap-4 shrink-0">
          <BrandLogo size="md" subtitle="TRANSPORTATION COMMAND" />
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-[4px] bg-[#0C1319]/90 border border-[#23303D] text-[#8494A3]">
            Illustrative Network Visualization
          </span>
        </div>

        {/* Zone 2: Dedicated Center Stage — Corridor Network + Highway Semi */}
        <div className="relative z-10 flex-1 flex items-center justify-center my-6 min-h-[260px]">
          <div className="w-full max-w-[780px] rounded-[10px] border border-[#23303D]/90 bg-[#0A1117]/80 overflow-hidden shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]">
            {/* Compact stage status header */}
            <div className="px-4 py-2 border-b border-[#23303D]/80 flex items-center justify-between bg-[#0E171F]/80">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#C7F936] animate-pulse" />
                <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-[#8494A3]">
                  Corridor Network Schematic · Gujarat Grid
                </span>
              </div>
              <span className="font-mono-tech text-[9.5px] text-[#22D3EE] uppercase tracking-[0.1em]">
                4 Primary Hubs
              </span>
            </div>

            <svg
              viewBox="0 0 840 340"
              className="w-full h-auto block"
              preserveAspectRatio="xMidYMid meet"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="corridorCyan" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.25" />
                  <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#C7F936" stopOpacity="0.95" />
                </linearGradient>
                <linearGradient id="roadFade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#121B23" stopOpacity="0" />
                  <stop offset="100%" stopColor="#0D161E" stopOpacity="1" />
                </linearGradient>
                <linearGradient id="headlightBeam" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#C7F936" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#C7F936" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="horizonGlow" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0" />
                  <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#C7F936" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Subtle technical grid inside canvas */}
              <g stroke="#23303D" strokeOpacity="0.35" strokeWidth="1">
                {[70, 140, 210].map((y) => (
                  <line key={`h-${y}`} x1="0" y1={y} x2="840" y2={y} />
                ))}
                {[120, 240, 360, 480, 600, 720].map((x) => (
                  <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="235" />
                ))}
              </g>

              {/* Corridor arcs (all safely padded from left/right edges) */}
              <g fill="none">
                <path
                  d="M 88 184 Q 240 52 405 138 T 668 118"
                  stroke="#23303D"
                  strokeWidth="2.5"
                />
                <path
                  d="M 88 184 Q 240 52 405 138 T 668 118"
                  stroke="url(#corridorCyan)"
                  strokeWidth="2.2"
                  className="animate-route-dash"
                />
                <path
                  d="M 140 120 Q 320 218 525 78 T 745 162"
                  stroke="#22D3EE"
                  strokeOpacity="0.38"
                  strokeWidth="1.5"
                  className="animate-route-dash-slow"
                />
                <path
                  d="M 225 202 Q 395 165 595 198"
                  stroke="#C7F936"
                  strokeOpacity="0.32"
                  strokeWidth="1.4"
                  strokeDasharray="4 6"
                />
              </g>

              {/* Animated illustrative corridor beacons */}
              <circle r="4.5" fill="#C7F936">
                <animateMotion
                  dur="10s"
                  repeatCount="indefinite"
                  path="M 88 184 Q 240 52 405 138 T 668 118"
                />
              </circle>
              <circle r="3.5" fill="#22D3EE">
                <animateMotion
                  dur="13s"
                  begin="2s"
                  repeatCount="indefinite"
                  path="M 140 120 Q 320 218 525 78 T 745 162"
                />
              </circle>

              {/* Hub Markers (carefully placed so EVERY label has room inside viewBox) */}
              {[
                { x: 88, y: 184, label: "WEST HUB · RAJKOT", color: "#22D3EE", lx: 12, ly: -11 },
                { x: 405, y: 138, label: "HQ · GANDHINAGAR", color: "#C7F936", hq: true, lx: 14, ly: -11 },
                { x: 525, y: 78, label: "NORTH CORRIDOR", color: "#22D3EE", lx: 12, ly: -11 },
                { x: 668, y: 118, label: "EAST · GODHRA", color: "#22D3EE", lx: 12, ly: -11 },
              ].map((node) => {
                const boxW = node.label.length * 6.3 + 16;
                return (
                  <g key={node.label} transform={`translate(${node.x}, ${node.y})`}>
                    <circle
                      r={node.hq ? 14 : 9}
                      fill={node.color}
                      fillOpacity="0.2"
                      className="animate-beacon"
                    />
                    <circle
                      r={node.hq ? 6 : 4.2}
                      fill={node.color}
                      stroke="#080D11"
                      strokeWidth="2"
                    />
                    <rect
                      x={node.lx}
                      y={node.ly}
                      width={boxW}
                      height="20"
                      rx="3"
                      fill="#080D11"
                      fillOpacity="0.92"
                      stroke={node.hq ? "#C7F936" : "#23303D"}
                      strokeOpacity={node.hq ? 0.45 : 1}
                    />
                    <text
                      x={node.lx + 8}
                      y={node.ly + 13}
                      fill={node.hq ? "#C7F936" : "#EDF2F7"}
                      fontSize="9.5"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                      letterSpacing="0.7"
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}

              {/* Dedicated Lower Highway Deck with Clean Side-Profile Freight Semi */}
              <rect x="0" y="232" width="840" height="108" fill="url(#roadFade)" />
              <line x1="0" y1="236" x2="840" y2="236" stroke="url(#horizonGlow)" strokeWidth="1.5" />
              <line x1="0" y1="306" x2="840" y2="306" stroke="#23303D" strokeWidth="1.5" />
              <line
                x1="0"
                y1="322"
                x2="840"
                y2="322"
                stroke="#C7F936"
                strokeOpacity="0.55"
                strokeWidth="2"
                className="animate-route-dash"
              />

              {/* Subtle speed lines */}
              <g stroke="#22D3EE" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round">
                <line x1="80" y1="262" x2="175" y2="262" />
                <line x1="125" y1="280" x2="215" y2="280" />
                <line x1="60" y1="292" x2="135" y2="292" />
              </g>

              {/* Hero Freight Truck (cleanly centered inside its own highway band) */}
              <g transform="translate(275, 240)">
                {/* Headlight cone */}
                <polygon points="210,44 430,28 430,66 210,60" fill="url(#headlightBeam)" />
                {/* Trailer body */}
                <rect
                  x="0"
                  y="6"
                  width="148"
                  height="52"
                  rx="2.5"
                  fill="#121B23"
                  stroke="#22D3EE"
                  strokeWidth="1.6"
                />
                {/* Container vertical ribs */}
                {[24, 48, 72, 96, 120].map((rx) => (
                  <line key={rx} x1={rx} y1="10" x2={rx} y2="54" stroke="#23303D" strokeWidth="1" />
                ))}
                {/* Accent stripe */}
                <rect x="10" y="42" width="128" height="3.5" rx="1" fill="#C7F936" fillOpacity="0.78" />
                <text
                  x="14"
                  y="27"
                  fill="#8494A3"
                  fontSize="9"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                  letterSpacing="1.6"
                >
                  TRANSITOPS · FLT-01
                </text>
                {/* Trailer chassis & coupling */}
                <rect x="148" y="48" width="10" height="5" fill="#23303D" />
                {/* Cab */}
                <path
                  d="M156 58V14H186C191 14 195 17 198 22L208 38L212 42V58H156Z"
                  fill="#17232D"
                  stroke="#C7F936"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Windshield */}
                <path d="M165 20H184L196 35H165V20Z" fill="#080D11" stroke="#23303D" strokeWidth="1.1" />
                {/* Headlight */}
                <rect x="206" y="46" width="6" height="4" rx="1" fill="#C7F936" />
                {/* Axles / Wheels */}
                {[26, 48, 124, 184].map((wx) => (
                  <g key={wx}>
                    <circle cx={wx} cy="60" r="9.5" fill="#080D11" stroke="#EDF2F7" strokeWidth="2" />
                    <circle cx={wx} cy="60" r="3" fill="#C7F936" />
                  </g>
                ))}
              </g>
            </svg>
          </div>
        </div>

        {/* Zone 3: Unobstructed Editorial Statement */}
        <div className="relative z-10 max-w-xl space-y-4 pt-5 border-t border-[#23303D]/80 shrink-0">
          <div className="space-y-2">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.2em] text-[#C7F936]">
              TransitOps Mission Control · v2.0
            </p>
            <h1 className="font-display text-3xl xl:text-[42px] font-bold leading-[1.06] tracking-tight text-[#EDF2F7]">
              Every vehicle. Every route.
              <span className="block text-[#C7F936]">One command center.</span>
            </h1>
            <p className="text-[13px] text-[#8494A3] leading-relaxed max-w-lg pt-1">
              Coordinate fleet assets, validate cargo capacities, enforce driver licence compliance, and audit operational ROI from one unified industrial workspace.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#23303D]/60 max-w-lg">
            <div>
              <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] text-[#8494A3]">Dispatch</p>
              <p className="font-display text-[13px] font-semibold text-[#EDF2F7] mt-0.5">Atomic Tx Locks</p>
            </div>
            <div>
              <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] text-[#8494A3]">Compliance</p>
              <p className="font-display text-[13px] font-semibold text-[#EDF2F7] mt-0.5">Licence &amp; HMV Guard</p>
            </div>
            <div>
              <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] text-[#8494A3]">Security</p>
              <p className="font-display text-[13px] font-semibold text-[#EDF2F7] mt-0.5">Signed RBAC Sessions</p>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Industrial Operator Access Form */}
      <section className="w-full lg:w-[46%] xl:w-[42%] flex flex-col justify-center items-center p-6 sm:p-10 bg-[#0B1117] relative overflow-y-auto">
        <div className="w-full max-w-[420px] space-y-6 animate-slide-in">
          {/* Mobile Brand Header */}
          <div className="lg:hidden">
            <BrandLogo size="md" subtitle="TRANSPORTATION COMMAND" />
          </div>

          <div className="space-y-1.5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#22D3EE]">
              Secure Access Terminal
            </p>
            <h2 className="font-display text-2xl font-bold text-[#EDF2F7] tracking-tight">
              Sign in to Command Center
            </h2>
            <p className="text-xs text-[#8494A3]">
              Authenticate with your operator credentials or launch an isolated demo role below.
            </p>
          </div>

          {/* Auth Error */}
          {displayError && (
            <div
              role="alert"
              className="p-3 rounded-[6px] bg-[#FF5252]/10 border border-[#FF5252]/35 text-[#FF8A8A] text-xs flex items-start gap-2.5"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#FF5252]" />
              <div>
                <p className="font-semibold text-[#EDF2F7]">Authentication Blocked</p>
                <p className="mt-0.5 leading-relaxed">
                  {countdown > 0 ? `Account locked. Retry in ${countdown}s.` : displayError}
                </p>
              </div>
            </div>
          )}

          {/* Credentials Form */}
          <form action={formAction} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8494A3]"
              >
                Operator Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C6E7F]" />
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  placeholder="name@transitops.in"
                  disabled={isPending || countdown > 0}
                  className="w-full h-10 bg-[#121B23] border border-[#23303D] rounded-[5px] pl-10 pr-3 text-sm text-[#EDF2F7] placeholder-[#5C6E7F] focus:outline-none focus:border-[#C7F936] transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8494A3]"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C6E7F]" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter password"
                  disabled={isPending || countdown > 0}
                  className="w-full h-10 bg-[#121B23] border border-[#23303D] rounded-[5px] pl-10 pr-10 text-sm text-[#EDF2F7] placeholder-[#5C6E7F] focus:outline-none focus:border-[#C7F936] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C6E7F] hover:text-[#EDF2F7] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-[#8494A3] cursor-pointer select-none">
                <input
                  type="checkbox"
                  name="rememberMe"
                  className="h-4 w-4 rounded-[3px] border-[#23303D] bg-[#121B23] accent-[#C7F936]"
                />
                Keep session active (7 days)
              </label>
              <span className="font-mono-tech text-[10px] text-[#5C6E7F]">
                Resets via Fleet Admin
              </span>
            </div>

            <button
              type="submit"
              disabled={isPending || countdown > 0 || demoPendingRole !== null}
              className="btn-lime w-full h-10 rounded-[5px] text-xs font-display font-bold uppercase tracking-[0.08em] flex items-center justify-center gap-2 cursor-pointer group"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying Credentials…
                </>
              ) : countdown > 0 ? (
                `Terminal Locked (${countdown}s)`
              ) : (
                <>
                  Enter Command Center
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </button>
          </form>

          {/* Interactive Demo Role Selection Cards */}
          <div className="pt-5 border-t border-[#23303D] space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#8494A3]">
                Instant Demo Role Launch
              </p>
              <span className="font-mono-tech text-[9.5px] text-[#5C6E7F]">Server-signed · No PW in bundle</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DEMO_ROLES.map((item) => {
                const Icon = item.icon;
                const loading = demoPendingRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    disabled={demoPendingRole !== null || isPending}
                    onClick={() => handleDemoLogin(item.role)}
                    className="p-3 rounded-[6px] bg-[#121B23] border border-[#23303D] hover:border-[#C7F936]/60 hover:bg-[#17232D] text-left transition-all group cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="h-4 w-4 shrink-0" />
                      {loading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C7F936]" />
                      ) : (
                        <span className="font-mono-tech text-[8.5px] uppercase tracking-[0.1em] text-[#8494A3] group-hover:text-[#C7F936]">
                          {item.code}
                        </span>
                      )}
                    </div>
                    <p className="font-display text-xs font-semibold text-[#EDF2F7] mt-2">
                      {item.role}
                    </p>
                    <p className="text-[10.5px] text-[#8494A3] leading-snug mt-0.5">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
