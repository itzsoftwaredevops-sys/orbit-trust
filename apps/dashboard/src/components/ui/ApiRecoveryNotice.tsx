'use client';

import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

export function ApiRecoveryNotice({
  sections,
}: {
  sections: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const label = sections.length > 0 ? sections.join(', ') : 'some sections';

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-800/80 bg-amber-950/40 px-4 py-3 text-sm text-amber-100"
    >
      <div>
        <div className="font-medium text-amber-200">
          Temporarily unable to load {label}
        </div>
        <p className="mt-0.5 text-xs text-amber-100/80">
          The read-only demo API may be waking up from an idle sleep (usually up to ~60s on free
          hosting). Unavailable metrics are shown as “—” instead of zero.
        </p>
      </div>
      <button
        type="button"
        onClick={() => startTransition(() => router.refresh())}
        disabled={isPending}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-700/80 bg-amber-900/50 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-800/60 disabled:opacity-60"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
        {isPending ? 'Retrying…' : 'Retry now'}
      </button>
    </div>
  );
}
