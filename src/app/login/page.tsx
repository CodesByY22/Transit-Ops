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
      {/* LEFT PANEL: Cinematic Night-Highway Corridor Control Visual */}
      <section className="hidden lg:flex lg:w-[54%] xl:w-[58%] relative flex-col justify-between p-10 xl:p-12 overflow-hidden border-r border-[#23303D]">
        {/* Deep industrial atmosphere + highway grid */}
        <div
          className="absolute inset-0 bg-highway-grid opacity-80"
          style={{
            background:
              "radial-gradient(ellipse 80% 55% at 50% 88%, rgba(34,211,238,0.12), transparent 65%), radial-gradient(ellipse 60% 45% at 22% 18%, rgba(199,249,54,0.08), transparent 60%), linear-gradient(180deg, #080D11 0%, #0B131A 60%, #080D11 100%)",
          }}
        />
        <div className="absolute inset-0 bg-highway-grid pointer-events-none" />

        {/* Original Night-Highway & Corridor Network SVG Scene */}
        <svg
          viewBox="0 0 900 760"
          className="absolute inset-0 w-full h-full object-cover opacity-95 pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="asphaltRoad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#121B23" stopOpacity="0" />
              <stop offset="35%" stopColor="#121B23" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#0A1015" stopOpacity="1" />
            </linearGradient>
            <linearGradient id="corridorCyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#C7F936" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="headlight" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C7F936" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#C7F936" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizon Grid Perspective Lines */}
          <g stroke="#23303D" strokeOpacity="0.6" strokeWidth="1">
            <line x1="0" y1="360" x2="900" y2="360" />
            <line x1="450" y1="360" x2="-40" y2="760" />
            <line x1="450" y1="360" x2="210" y2="760" />
            <line x1="450" y1="360" x2="450" y2="760" />
            <line x1="450" y1="360" x2="690" y2="760" />
            <line x1="450" y1="360" x2="940" y2="760" />
          </g>

          {/* Perspective Highway Surface */}
          <polygon points="395,360 505,360 880,760 20,760" fill="url(#asphaltRoad)" />
          <line x1="395" y1="360" x2="20" y2="760" stroke="#C7F936" strokeOpacity="0.55" strokeWidth="2.5" />
          <line x1="505" y1="360" x2="880" y2="760" stroke="#22D3EE" strokeOpacity="0.55" strokeWidth="2.5" />

          {/* Animated Center Highway Lane Markings */}
          <line
            x1="450"
            y1="360"
            x2="450"
            y2="760"
            stroke="#C7F936"
            strokeOpacity="0.7"
            strokeWidth="3"
            className="animate-route-dash"
          />

          {/* Freight Corridor Network Overlay (Upper Canvas) */}
          <g fill="none">
            <path
              d="M 110 280 Q 300 110 470 215 T 790 190"
              stroke="#23303D"
              strokeWidth="2.5"
            />
            <path
              d="M 110 280 Q 300 110 470 215 T 790 190"
              stroke="url(#corridorCyan)"
              strokeWidth="2"
              className="animate-route-dash"
            />
            <path
              d="M 180 180 Q 390 290 610 140 T 820 290"
              stroke="#22D3EE"
              strokeOpacity="0.35"
              strokeWidth="1.5"
              className="animate-route-dash-slow"
            />
            <path
              d="M 280 320 Q 450 240 650 325"
              stroke="#C7F936"
              strokeOpacity="0.3"
              strokeWidth="1.4"
              strokeDasharray="4 6"
            />
          </g>

          {/* Moving Illustrative Vehicle Marker along Primary Corridor */}
          <circle r="4.5" fill="#C7F936">
            <animateMotion
              dur="11s"
              repeatCount="indefinite"
              path="M 110 280 Q 300 110 470 215 T 790 190"
            />
          </circle>
          <circle r="3.5" fill="#22D3EE">
            <animateMotion
              dur="14s"
              begin="2s"
              repeatCount="indefinite"
              path="M 180 180 Q 390 290 610 140 T 820 290"
            />
          </circle>

          {/* Stylized Freight Semi Silhouette on Highway Horizon */}
          <g transform="translate(362, 412)">
            <polygon points="150,42 290,74 150,74" fill="url(#headlight)" opacity="0.35" />
            <rect x="18" y="14" width="96" height="44" rx="2" fill="#121B23" stroke="#22D3EE" strokeWidth="1.5" />
            <line x1="28" y1="45" x2="104" y2="45" stroke="#C7F936" strokeWidth="2.2" strokeOpacity="0.7" />
            <path d="M118 58V22H142L156 38V58H118Z" fill="#17232D" stroke="#C7F936" strokeWidth="1.5" />
            <path d="M126 27H139L149 38H126V27Z" fill="#080D11" />
            <rect x="152" y="47" width="5" height="4" fill="#C7F936" />
            <circle cx="42" cy="59" r="7" fill="#080D11" stroke="#EDF2F7" strokeWidth="1.8" />
            <circle cx="96" cy="59" r="7" fill="#080D11" stroke="#EDF2F7" strokeWidth="1.8" />
            <circle cx="141" cy="59" r="7" fill="#080D11" stroke="#EDF2F7" strokeWidth="1.8" />
          </g>

          {/* Depot Hub Markers */}
          {[
            { x: 110, y: 280, label: "WEST HUB · RAJKOT", color: "#22D3EE" },
            { x: 470, y: 215, label: "HQ DEPOT · GANDHINAGAR", color: "#C7F936", hq: true },
            { x: 610, y: 140, label: "NORTH CORRIDOR", color: "#22D3EE" },
            { x: 790, y: 190, label: "EAST HUB · GODHRA", color: "#22D3EE" },
          ].map((node) => (
            <g key={node.label} transform={`translate(${node.x}, ${node.y})`}>
              <circle
                r={node.hq ? 14 : 9}
                fill={node.color}
                fillOpacity="0.22"
                className="animate-beacon"
              />
              <circle r={node.hq ? 6 : 4} fill={node.color} stroke="#080D11" strokeWidth="2" />
              <rect x="12" y="-11" width={node.label.length * 6.4 + 14} height="18" rx="3" fill="#080D11" fillOpacity="0.88" stroke="#23303D" />
              <text
                x="19"
                y="1"
                fill="#EDF2F7"
                fontSize="9.5"
                fontFamily="var(--font-jetbrains-mono), monospace"
                letterSpacing="0.8"
              >
                {node.label}
              </text>
            </g>
          ))}
        </svg>

        {/* Top Bar Branding + Honest Label */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandLogo size="md" subtitle="TRANSPORTATION COMMAND" />
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-[4px] bg-[#080D11]/80 border border-[#23303D] text-[#8494A3]">
            Illustrative Network Visualization
          </span>
        </div>

        {/* Bottom Editorial Statement */}
        <div className="relative z-10 max-w-xl space-y-5">
          <div className="space-y-2.5">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C7F936]">
              TransitOps Mission Control · v2.0
            </p>
            <h1 className="font-display text-4xl xl:text-[46px] font-bold leading-[1.06] tracking-tight text-[#EDF2F7]">
              Every vehicle. Every route.
              <span className="block text-[#C7F936]">One command center.</span>
            </h1>
            <p className="text-sm text-[#8494A3] leading-relaxed max-w-md pt-1">
              Coordinate fleet assets, validate cargo capacities, enforce driver licence compliance, and audit operational ROI from one unified industrial workspace.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#23303D]/90 max-w-lg">
            <div>
              <p className="font-mono-tech text-[10px] uppercase text-[#8494A3]">Dispatch</p>
              <p className="font-display text-sm font-semibold text-[#EDF2F7] mt-0.5">Atomic Tx Locks</p>
            </div>
            <div>
              <p className="font-mono-tech text-[10px] uppercase text-[#8494A3]">Compliance</p>
              <p className="font-display text-sm font-semibold text-[#EDF2F7] mt-0.5">Licence & HMV Guard</p>
            </div>
            <div>
              <p className="font-mono-tech text-[10px] uppercase text-[#8494A3]">Security</p>
              <p className="font-display text-sm font-semibold text-[#EDF2F7] mt-0.5">Signed RBAC Sessions</p>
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
