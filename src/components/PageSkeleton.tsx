import React from "react";

interface PageSkeletonProps {
  layoutType?: "grid" | "split" | "table" | "form";
}

export default function PageSkeleton({ layoutType = "table" }: PageSkeletonProps) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--to-bg)] text-[var(--to-text)]">
      <aside className="hidden md:flex w-60 bg-[var(--to-surface)] border-r border-[var(--to-border)] flex-col justify-between shrink-0 p-3">
        <div className="space-y-4">
          <div className="h-9 bg-[var(--to-surface-elevated)] rounded-[6px] animate-pulse" />
          <div className="space-y-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="h-9 bg-[var(--to-surface-elevated)] rounded-[5px] animate-pulse" />
            ))}
          </div>
        </div>
        <div className="h-12 bg-[var(--to-surface-elevated)] rounded-[6px] animate-pulse" />
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b border-[var(--to-border)] bg-[var(--to-surface)] px-5 flex items-center justify-between shrink-0">
          <div className="h-5 w-44 bg-[var(--to-surface-elevated)] rounded animate-pulse" />
          <div className="h-8 w-56 bg-[var(--to-surface-elevated)] rounded-[5px] animate-pulse" />
        </header>

        <main className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
          <div className="h-10 w-64 bg-[var(--to-surface)] border border-[var(--to-border)] rounded-[6px] animate-pulse" />
          {layoutType === "split" ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 h-80 bg-[var(--to-surface)] border border-[var(--to-border)] rounded-[8px] animate-pulse" />
              <div className="h-80 bg-[var(--to-surface)] border border-[var(--to-border)] rounded-[8px] animate-pulse" />
            </div>
          ) : layoutType === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-44 bg-[var(--to-surface)] border border-[var(--to-border)] rounded-[8px] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="h-96 bg-[var(--to-surface)] border border-[var(--to-border)] rounded-[8px] animate-pulse" />
          )}
        </main>
      </div>
    </div>
  );
}
