"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextType {
  toasts: ToastMessage[];
  showToast: (type: ToastType, title: string, message?: string) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, title: string, message?: string) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ toasts, showToast, dismissToast }}>
      {children}
      <div
        className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          let accent = "var(--to-cyan)";
          let icon = <Info className="h-4 w-4 shrink-0" style={{ color: accent }} />;

          if (toast.type === "success") {
            accent = "var(--to-accent-text)";
            icon = <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: accent }} />;
          } else if (toast.type === "error") {
            accent = "var(--to-red)";
            icon = <XCircle className="h-4 w-4 shrink-0" style={{ color: accent }} />;
          } else if (toast.type === "warning") {
            accent = "var(--to-amber)";
            icon = <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: accent }} />;
          }

          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-start gap-3 px-3.5 py-3 rounded-[6px] bg-[var(--to-surface)] border border-[var(--to-border-strong)] shadow-[var(--to-shadow-panel)] animate-slide-in relative overflow-hidden"
            >
              <div
                className="w-0.5 absolute left-0 top-0 bottom-0"
                style={{ backgroundColor: accent }}
              />
              <div className="mt-0.5 pl-1">{icon}</div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-semibold text-[var(--to-text)]">{toast.title}</h4>
                {toast.message && (
                  <p className="text-[11px] text-[var(--to-text-muted)] leading-relaxed mt-0.5">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 p-1 text-[var(--to-text-subtle)] hover:text-[var(--to-text)] rounded cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
