import React from 'react';

export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading ORBIT TRUST view">
      <div className="border-b border-slate-800 pb-5">
        <div className="h-7 w-56 animate-pulse rounded bg-slate-800/80" />
        <div className="mt-2 h-4 w-96 max-w-full animate-pulse rounded bg-slate-800/60" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-800 bg-[#0d1424] p-4"
          >
            <div className="h-3 w-28 animate-pulse rounded bg-slate-800/70" />
            <div className="mt-3 h-7 w-20 animate-pulse rounded bg-slate-800/90" />
            <div className="mt-2 h-3 w-36 animate-pulse rounded bg-slate-800/50" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl border border-slate-800 bg-[#0d1424]" />
        <div className="h-56 animate-pulse rounded-xl border border-slate-800 bg-[#0d1424]" />
      </div>
    </div>
  );
}
