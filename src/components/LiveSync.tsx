"use client";

import React, { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

const SYNC_INTERVAL_MS = 12000;

export function LiveSync() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [lastSyncedLabel, setLastSyncedLabel] = useState("Live");

  const triggerSync = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
    const now = new Date();
    setLastSyncedLabel(
      now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
    );
  }, [router]);

  useEffect(() => {
    const id = setInterval(() => {
      // Only auto-refresh when the browser tab is visible so we stay light on Neon DB
      if (document.visibilityState === "visible") {
        // Avoid interrupting active typing inside modal/drawer forms
        const activeTag = document.activeElement?.tagName;
        if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
          return;
        }
        triggerSync();
      }
    }, SYNC_INTERVAL_MS);

    return () => clearInterval(id);
  }, [triggerSync]);

  return (
    <button
      type="button"
      onClick={triggerSync}
      title="Sync latest changes from PostgreSQL database (auto-syncs every 12s)"
      aria-label="Sync database now"
      className="h-8.5 px-2.5 rounded-[5px] border border-[var(--to-border)] bg-[var(--to-bg)] hover:border-[var(--to-accent-border)] text-[var(--to-text-muted)] hover:text-[var(--to-text)] inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase transition-colors cursor-pointer shrink-0"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--to-accent-fill)]" aria-hidden="true" />
      <span className="hidden xl:inline">{lastSyncedLabel}</span>
      <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin text-[var(--to-accent-text)]" : ""}`} />
    </button>
  );
}
