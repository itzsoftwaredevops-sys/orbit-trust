'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface SpotlightStep {
  selector: string;
  title: string;
  body: string;
}

const ROUTE_TOURS: Record<string, SpotlightStep[]> = {
  '/': [
    {
      selector: '[data-tour="connect-wallet"]',
      title: 'Connect Your Wallet',
      body: 'Install or connect Freighter, or launch a 1-Click Testnet Sandbox Wallet funded with 10,000 free XLM. On mobile, connecting unlocks the bottom navigation bar.',
    },
    {
      selector: '[data-tour="launch-escrow"]',
      title: 'Open Live Escrow Studio',
      body: 'Run the full 6-stage conditional escrow on Stellar Testnet where XLM releases only after evidence verification and buyer approval.',
    },
    {
      selector: '[data-tour="verify-chain"]',
      title: 'Verify Everything On-Chain',
      body: 'Run live read-only Soroban RPC checks against Protocol 30 contracts and compare historical 2026-12-16 settlement evidence.',
    },
  ],
  '/defi': [
    {
      selector: '[data-tour="defi-flip"]',
      title: 'Flip Swap Pair',
      body: 'Switch seamlessly between swapping XLM to Testnet USDC or USDC back to XLM on Stellar’s native DEX.',
    },
    {
      selector: '[data-tour="defi-quote"]',
      title: 'Real-Time SDEX Quote',
      body: 'Live strict-send output quoted directly from Horizon Testnet — showing exact minimum received, hops, and automatic USDC trustline bundling.',
    },
    {
      selector: '[data-tour="defi-policy"]',
      title: 'Agent Policy Guardrails',
      body: 'Set a maximum per-swap XLM cap and slippage limit. Any swap exceeding your cap is blocked before signing.',
    },
    {
      selector: '[data-tour="defi-swap-btn"]',
      title: 'Execute Atomic Swap',
      body: 'Signs inside Freighter or your Testnet Sandbox Wallet and settles directly on Stellar Testnet in ~5 seconds.',
    },
  ],
  '/agreements': [
    {
      selector: '[data-tour="escrow-task"]',
      title: 'Describe the Task',
      body: 'Enter the work deliverable. ORBIT TRUST hashes it with SHA-256 and binds it immutably to the on-chain agreement.',
    },
    {
      selector: '[data-tour="escrow-amount"]',
      title: 'Lock Escrow Amount',
      body: 'Choose how many Testnet XLM TrustEscrow holds in custody until delivery is approved by the buyer.',
    },
    {
      selector: '[data-tour="escrow-create-btn"]',
      title: 'Create Live Escrow',
      body: 'Starts the 6-stage lifecycle: Created → Funded → In Progress → Evidence Submitted → Approved → Settled.',
    },
  ],
  '/agents': [
    {
      selector: '[data-tour="agent-form"]',
      title: 'Name Your Agent',
      body: 'Give your autonomous agent a unique on-chain identity bound to your wallet owner and SHA-256 key commitment.',
    },
    {
      selector: '[data-tour="agent-register-btn"]',
      title: 'Register On-Chain',
      body: 'Submits a real AgentRegistry.register_agent transaction on Stellar Testnet.',
    },
  ],
  '/policies': [
    {
      selector: '[data-tour="policy-caps"]',
      title: 'Set Spending Limits',
      body: 'Bound the maximum XLM an agent can spend per transaction and cumulatively over time.',
    },
    {
      selector: '[data-tour="policy-deploy-btn"]',
      title: 'Deploy Spending Policy',
      body: 'Locks your guardrails directly inside PolicyManager on Stellar Testnet.',
    },
  ],
  '/proofs': [
    {
      selector: '[data-tour="proof-message"]',
      title: 'Attestation Message',
      body: 'Type any message (1–1024 bytes) to sign in your browser with Ed25519.',
    },
    {
      selector: '[data-tour="proof-verify-btn"]',
      title: 'Verify Natively On-Chain',
      body: 'Calls ProofVerifier using Soroban Protocol 30’s native env.crypto().ed25519_verify host function.',
    },
  ],
};

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  vw: number;
  vh: number;
}

const PAD = 8;

function storageKey(pathname: string): string {
  return `orbit_spotlight_seen_${pathname}`;
}

export function SpotlightTour() {
  const pathname = usePathname();
  const steps = ROUTE_TOURS[pathname] ?? null;

  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const dismiss = useCallback(() => {
    setActive(false);
    setRect(null);
    try {
      window.localStorage.setItem(storageKey(pathname), '1');
    } catch {
      // ignore storage errors
    }
  }, [pathname]);

  // Activate automatically on first visit to a tour-enabled route
  useEffect(() => {
    setActive(false);
    setStepIdx(0);
    setRect(null);
    if (!steps || steps.length === 0) return;

    let seen = false;
    try {
      seen = window.localStorage.getItem(storageKey(pathname)) === '1';
    } catch {
      seen = false;
    }
    if (seen) return;

    const timer = window.setTimeout(() => {
      const firstEl = document.querySelector(steps[0].selector);
      if (firstEl) {
        setActive(true);
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [pathname, steps]);

  const measureCurrentTarget = useCallback(() => {
    if (!active || !steps) return;
    const step = steps[stepIdx];
    if (!step) return;
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({
      top: Math.max(0, r.top - PAD),
      left: Math.max(0, r.left - PAD),
      width: r.width + PAD * 2,
      height: r.height + PAD * 2,
      vw: window.innerWidth,
      vh: window.innerHeight,
    });
  }, [active, steps, stepIdx]);

  // Scroll target into view and track position on resize / inner-container scroll
  useEffect(() => {
    if (!active || !steps) return;
    const step = steps[stepIdx];
    if (!step) return;
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    measureCurrentTarget();

    const onChange = () => measureCurrentTarget();
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    const settle = window.setInterval(measureCurrentTarget, 120);
    const stopSettle = window.setTimeout(() => window.clearInterval(settle), 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(settle);
      window.clearTimeout(stopSettle);
    };
  }, [active, steps, stepIdx, measureCurrentTarget, dismiss]);

  if (!mounted || !active || !steps || !rect) return null;

  const step = steps[stepIdx];
  const isLast = stepIdx === steps.length - 1;
  const rightEdge = Math.min(rect.vw, rect.left + rect.width);
  const bottomEdge = Math.min(rect.vh, rect.top + rect.height);

  // Position coachmark card cleanly below (or above if near bottom) and clamped horizontally
  const cardWidth = Math.min(340, rect.vw - 24);
  const estimatedCardHeight = 165;
  const placeBelow = bottomEdge + 16 + estimatedCardHeight < rect.vh || rect.top < 170;
  const cardTop = placeBelow
    ? Math.min(rect.vh - estimatedCardHeight - 12, bottomEdge + 14)
    : Math.max(12, rect.top - estimatedCardHeight - 14);
  const preferredLeft = rect.left + rect.width / 2 - cardWidth / 2;
  const cardLeft = Math.max(12, Math.min(rect.vw - cardWidth - 12, preferredLeft));

  const maskClass =
    'fixed z-[60] bg-[#030712]/72 backdrop-blur-[5px] transition-all duration-200 ease-out';

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="spotlight-tour-title">
      {/* 4 blurred dark panels leave ONLY the target element crisp & unblurred */}
      <div
        className={maskClass}
        style={{ top: 0, left: 0, right: 0, height: rect.top }}
        onClick={dismiss}
      />
      <div
        className={maskClass}
        style={{ top: bottomEdge, left: 0, right: 0, bottom: 0 }}
        onClick={dismiss}
      />
      <div
        className={maskClass}
        style={{ top: rect.top, left: 0, width: rect.left, height: Math.max(0, bottomEdge - rect.top) }}
        onClick={dismiss}
      />
      <div
        className={maskClass}
        style={{ top: rect.top, left: rightEdge, right: 0, height: Math.max(0, bottomEdge - rect.top) }}
        onClick={dismiss}
      />

      {/* Glowing highlight ring around the exact unblurred target */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed z-[61] rounded-xl ring-2 ring-sky-400 shadow-[0_0_28px_rgba(56,189,248,0.45)] transition-all duration-200 ease-out"
        style={{
          top: rect.top,
          left: rect.left,
          width: Math.max(0, rightEdge - rect.left),
          height: Math.max(0, bottomEdge - rect.top),
        }}
      />

      {/* Compact contextual coachmark card */}
      <div
        className="fixed z-[62] rounded-2xl border border-sky-500/60 bg-[#0b1326]/95 p-4 shadow-2xl shadow-black/80 transition-all duration-200 ease-out"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border border-sky-500/50 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
            {stepIdx + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={dismiss}
            className="text-[11px] font-medium text-slate-400 transition-colors hover:text-white"
          >
            Skip
          </button>
        </div>

        <h3 id="spotlight-tour-title" className="mt-2 text-sm font-semibold text-white">
          {step.title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">{step.body}</p>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-slate-500 disabled:opacity-35"
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Got it
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
            >
              Next
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
