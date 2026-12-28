'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Primitives';

type ProbeResult = {
  label: string;
  target: string;
  expected: string;
  actual: string;
  passed: boolean;
};

export function SecurityBoundaryProbe() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ProbeResult[] | null>(null);

  async function runProbes() {
    setLoading(true);
    const out: ProbeResult[] = [];

    // 1. Auth login endpoint must reject with 404 JUDGE_READ_ONLY
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'probe@example.invalid', password: 'not-used-in-judge-mode' }),
      });
      const b = (await r.json().catch(() => ({}))) as { error?: { code?: string } };
      const code = b.error?.code ?? 'NONE';
      out.push({
        label: 'Auth Login Disabled',
        target: 'POST /api/auth/login',
        expected: '404 JUDGE_READ_ONLY',
        actual: `${r.status} ${code}`,
        passed: r.status === 404 && code === 'JUDGE_READ_ONLY',
      });
    } catch {
      out.push({
        label: 'Auth Login Disabled',
        target: 'POST /api/auth/login',
        expected: '404 JUDGE_READ_ONLY',
        actual: 'NETWORK_ERROR',
        passed: false,
      });
    }

    // 2. Auth logout endpoint must reject with 404 JUDGE_READ_ONLY
    try {
      const r = await fetch('/api/auth/logout', { method: 'POST' });
      const b = (await r.json().catch(() => ({}))) as { error?: { code?: string } };
      const code = b.error?.code ?? 'NONE';
      out.push({
        label: 'Auth Logout Disabled',
        target: 'POST /api/auth/logout',
        expected: '404 JUDGE_READ_ONLY',
        actual: `${r.status} ${code}`,
        passed: r.status === 404 && code === 'JUDGE_READ_ONLY',
      });
    } catch {
      out.push({
        label: 'Auth Logout Disabled',
        target: 'POST /api/auth/logout',
        expected: '404 JUDGE_READ_ONLY',
        actual: 'NETWORK_ERROR',
        passed: false,
      });
    }

    // 3. Read-only live verification route must stay accessible
    try {
      const r = await fetch('/api/verify-chain', { cache: 'no-store' });
      const b = (await r.json().catch(() => ({}))) as { ok?: boolean; apiStack?: { reachable?: boolean } };
      out.push({
        label: 'Read-Only Verification Endpoint',
        target: 'GET /api/verify-chain',
        expected: '200 ok:true',
        actual: `${r.status} ok:${String(b.ok)} api:${String(b.apiStack?.reachable)}`,
        passed: r.status === 200 && b.ok === true,
      });
    } catch {
      out.push({
        label: 'Read-Only Verification Endpoint',
        target: 'GET /api/verify-chain',
        expected: '200 ok:true',
        actual: 'NETWORK_ERROR',
        passed: false,
      });
    }

    setResults(out);
    setLoading(false);
  }

  return (
    <section className="mt-6 min-w-0 max-w-full rounded-xl border border-slate-800 bg-[#0d1424] p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Live Read-Only Security Boundary Self-Test
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Confirm directly from your browser that mutating authentication routes are locked out in
            judge mode while read-only verification remains reachable.
          </p>
        </div>
        <button
          type="button"
          onClick={runProbes}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-emerald-700/80 bg-emerald-950/60 px-3.5 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-900/50 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {loading ? 'Testing…' : 'Run Boundary Check'}
        </button>
      </div>

      {results ? (
        <div className="mt-4 space-y-2 text-xs">
          {results.map((res) => (
            <div
              key={res.target}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
            >
              <div>
                <div className="font-medium text-slate-200">{res.label}</div>
                <div className="font-mono text-[11px] text-slate-400">
                  {res.target} · Expected {res.expected}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-slate-300">{res.actual}</span>
                <Badge tone={res.passed ? 'success' : 'danger'}>
                  {res.passed ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      PASS
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                      CHECK
                    </span>
                  )}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
