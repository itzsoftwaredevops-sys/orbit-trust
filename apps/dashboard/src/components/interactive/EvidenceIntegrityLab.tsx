'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Primitives';

// Authentic Phase 4 DataAgent execution evidence from deployments/testnet/phase4-demo-evidence.json
const AUTHENTIC_PUBLIC_KEY = 'GCSF26HUKYEZQDJIQPLUTONXUOGCU2QXCTD3VBQPQLIPTAJOJDXLUHG3';
const AUTHENTIC_SIGNATURE_HEX =
  'd5af93d7ded68ee2f539676ac21c35fa859143054dd062beac222a1053f2e79155a660e16d58fa768200242ada8f4bb34502b54a91beabc60f803f55ea630200';
const EXPECTED_COMMITMENT = '4b09a27385cef084f026e610482e14a7872851e5c929bb26e4510f98adf30336';
const DEFAULT_BENCHMARK_VALUE = '5.0';

function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalizeJson(v)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalizeJson(v)}`).join(',')}}`;
  }
  return 'null';
}

function buildSignableBody(metricValue: string): string {
  const payload = {
    taskId: 'task-34df0584a8b9',
    agreementIdHex: '34df0584a8b95c197afde9a18b8fd7ec20f282f15e556362235c86d8d8103c63',
    topic: 'Stellar Protocol 30 Autonomous Escrow Benchmark',
    dataSourceType: 'SYNTHETIC_TEST_DATA',
    disclaimer:
      'Deterministic synthetic benchmark dataset generated locally by DataAgent for ORBIT TRUST Phase 4 verification.',
    providerAgentIdHex: '081ea8e930f815fa380360993555c337359dc19b009dc5735870ce2510f176c2',
    executedAt: '2026-12-16T10:27:58.544Z',
    records: [
      {
        recordId: 'task-34df0584a8b9-001',
        category: 'protocol_benchmark',
        metric: 'soroban_ledger_close_target_sec',
        value: metricValue,
        sourceLabel: 'synthetic-stellar-p30-fixture',
      },
      {
        recordId: 'task-34df0584a8b9-002',
        category: 'escrow_safety',
        metric: 'cei_double_settlement_guard',
        value: 'ENFORCED_ON_CHAIN',
        sourceLabel: 'synthetic-orbit-escrow-fixture',
      },
      {
        recordId: 'task-34df0584a8b9-003',
        category: 'policy_governance',
        metric: 'cumulative_quota_enforcement',
        value: 'POLICY_MANAGER_SOROBAN',
        sourceLabel: 'synthetic-orbit-policy-fixture',
      },
    ],
  };

  return canonicalizeJson({
    schemaVersion: '1.0.0',
    agreementIdHex: '34df0584a8b95c197afde9a18b8fd7ec20f282f15e556362235c86d8d8103c63',
    taskId: 'task-34df0584a8b9',
    providerAgentIdHex: '081ea8e930f815fa380360993555c337359dc19b009dc5735870ce2510f176c2',
    keyVersion: 1,
    payload,
  });
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function decodeStellarPublicKey(address: string): Uint8Array {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of address.toUpperCase()) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error('Invalid StrKey character');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  // 1 version byte (0x30) + 32-byte Ed25519 key + 2 CRC16 checksum bytes
  return new Uint8Array(out.slice(1, 33));
}

export function EvidenceIntegrityLab() {
  const [metricValue, setMetricValue] = useState(DEFAULT_BENCHMARK_VALUE);
  const [computedHash, setComputedHash] = useState<string>('');
  const [ed25519Status, setEd25519Status] = useState<'VERIFIED' | 'INVALID' | 'UNSUPPORTED'>('VERIFIED');

  useEffect(() => {
    let active = true;
    async function verify() {
      const canonical = buildSignableBody(metricValue);
      const encoded = new TextEncoder().encode(canonical);
      const digestBuf = await crypto.subtle.digest('SHA-256', encoded);
      const digestHex = bytesToHex(digestBuf);
      if (!active) return;
      setComputedHash(digestHex);

      try {
        const rawPub = decodeStellarPublicKey(AUTHENTIC_PUBLIC_KEY);
        const key = await crypto.subtle.importKey(
          'raw',
          rawPub as unknown as BufferSource,
          { name: 'Ed25519' },
          false,
          ['verify']
        );
        const valid = await crypto.subtle.verify(
          { name: 'Ed25519' },
          key,
          hexToBytes(AUTHENTIC_SIGNATURE_HEX) as unknown as BufferSource,
          hexToBytes(digestHex) as unknown as BufferSource
        );
        if (active) setEd25519Status(valid ? 'VERIFIED' : 'INVALID');
      } catch {
        if (active) setEd25519Status('UNSUPPORTED');
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [metricValue]);

  const hashMatches = computedHash === EXPECTED_COMMITMENT;

  return (
    <section className="mt-6 min-w-0 max-w-full rounded-xl border border-sky-900/70 bg-[#0d1424] p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Interactive Cryptographic Evidence Tamper Lab (Web Crypto)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Preloaded with DataAgent&apos;s authentic Phase 4 signed payload and Ed25519 signature.
            Modify a single character to verify live SHA-256 + Ed25519 rejection right in your
            browser.
          </p>
        </div>
        <Badge tone={hashMatches ? 'success' : 'danger'}>
          {hashMatches ? 'Authentic · Match Verified' : 'Tampered · Release Blocked'}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="evidence-metric" className="font-medium text-slate-200">
              Record #1: <code>soroban_ledger_close_target_sec</code>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMetricValue('5.1')}
                className="inline-flex items-center gap-1 rounded border border-rose-800 bg-rose-950/50 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-900/50"
              >
                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                Tamper 1 Byte
              </button>
              <button
                type="button"
                onClick={() => setMetricValue(DEFAULT_BENCHMARK_VALUE)}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Restore
              </button>
            </div>
          </div>

          <input
            id="evidence-metric"
            type="text"
            value={metricValue}
            onChange={(e) => setMetricValue(e.target.value)}
            className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm text-sky-300"
          />

          <dl className="space-y-1.5 text-[11px] text-slate-400">
            <div>
              <dt>Registered Provider Public Key (DataAgent)</dt>
              <dd className="break-all font-mono text-slate-300">{AUTHENTIC_PUBLIC_KEY}</dd>
            </div>
            <div>
              <dt>On-Chain Signature (Ed25519 · 64 bytes)</dt>
              <dd className="break-all font-mono text-slate-400">
                {AUTHENTIC_SIGNATURE_HEX.slice(0, 48)}…{AUTHENTIC_SIGNATURE_HEX.slice(-16)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs">
          <div>
            <div className="text-[11px] text-slate-400">Expected On-Chain Commitment (SHA-256)</div>
            <div className="mt-0.5 break-all rounded border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
              {EXPECTED_COMMITMENT}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-400">Live Browser-Computed SHA-256</div>
            <div
              className={`mt-0.5 break-all rounded border px-2.5 py-1.5 font-mono text-[11px] ${
                hashMatches
                  ? 'border-emerald-800/80 bg-emerald-950/30 text-emerald-300'
                  : 'border-rose-800/80 bg-rose-950/30 text-rose-300'
              }`}
            >
              {computedHash || 'Computing…'}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-slate-400">Digest &amp; Signature Check</span>
            {hashMatches && ed25519Status !== 'INVALID' ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {ed25519Status === 'VERIFIED'
                  ? 'SHA-256 + WebCrypto Ed25519 VERIFIED'
                  : 'SHA-256 MATCH (browser Ed25519 unavailable)'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                MISMATCH — Evidence Rejected
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
