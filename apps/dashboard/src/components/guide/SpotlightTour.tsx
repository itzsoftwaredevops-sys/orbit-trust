'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

export const OPEN_TOUR_EVENT = 'orbit:open-tour';

export function triggerGuidedTour(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_TOUR_EVENT));
  }
}

interface SpotlightStep {
  selector: string;
  title: string;
  body: string;
}

const ROUTE_TOURS: Record<string, SpotlightStep[]> = {
  '/': [
    {
      selector: '[data-tour="explore-demo"]',
      title: 'Explore Without a Wallet',
      body: 'Jump straight into the interactive 7-stage ResearchBot to DataAgent walkthrough covering Identity, Policy, Escrow, Evidence, Proofs, x402, and Reputation. No wallet is required.',
    },
    {
      selector: '[data-tour="verify-chain"]',
      title: 'Verify Independently On-Chain',
      body: 'Run live read-only Soroban RPC checks covering network health, recent verified contract activity, live contract state, and archived historical milestones.',
    },
    {
      selector: '[data-tour="connect-wallet-hero"]',
      title: 'Connect Only When Signing',
      body: 'When you are ready to submit a live Stellar Testnet transaction, connect Freighter or create a Testnet Demo Wallet using demonstration funds with no real-world monetary value.',
    },
  ],
  '/defi': [
    {
      selector: '[data-tour="defi-flip"]',
      title: 'Flip Swap Pair',
      body: 'Switch between swapping XLM to Testnet USDC or USDC back to XLM on Stellar Testnet’s native DEX.',
    },
    {
      selector: '[data-tour="defi-quote"]',
      title: 'Real-Time SDEX Quote',
      body: 'Live strict-send output quoted directly from Horizon Testnet — showing minimum received, path hops, and automatic USDC trustline bundling.',
    },
    {
      selector: '[data-tour="defi-policy"]',
      title: 'Agent Policy Guardrails',
      body: 'Set a maximum per-swap XLM cap and slippage limit. Swaps exceeding your cap are blocked before signing.',
    },
    {
      selector: '[data-tour="defi-swap-btn"]',
      title: 'Execute Atomic Swap',
      body: 'Requires a connected wallet to sign inside Freighter or your Testnet Demo Wallet. Demonstration Testnet funds have no real-world monetary value.',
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
      body: 'Choose how many Testnet XLM TrustEscrow holds in custody until independent buyer approval.',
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
      body: 'Submits a real AgentRegistry.register_agent transaction on Stellar Testnet once your wallet is connected.',
    },
  ],
  '/policies': [
    {
      selector: '[data-tour="policy-caps"]',
      title: 'Set Spending Limits',
      body: 'Bound the maximum Testnet XLM an agent can spend per transaction and cumulatively over time.',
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

function safeMarkSeen(pathname: string): void {
  try {
    window.localStorage.setItem(storageKey(pathname), '1');
  } catch {
    // Gracefully handle unavailable or restricted localStorage
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function SpotlightTour() {
  const pathname = usePathname();
  const rawSteps = ROUTE_TOURS[pathname] ?? null;

  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [activeSteps, setActiveSteps] = useState<SpotlightStep[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const dismiss = useCallback(() => {
    setActive(false);
    setRect(null);
    safeMarkSeen(pathname);
  }, [pathname]);

  // Close tour on route change; NEVER auto-launch on mount or first visit
  useEffect(() => {
    setActive(false);
    setStepIdx(0);
    setRect(null);
  }, [pathname]);

  // Strictly user-triggered via "Take a Guided Tour"
  useEffect(() => {
    const onOpen = () => {
      const candidateSteps = (rawSteps ?? []).filter((s) =>
        Boolean(document.querySelector(s.selector))
      );
      if (candidateSteps.length === 0) return;
      setActiveSteps(candidateSteps);
      setStepIdx(0);
      setActive(true);
    };
    window.addEventListener(OPEN_TOUR_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_TOUR_EVENT, onOpen);
  }, [rawSteps]);

  const measureCurrentTarget = useCallback(() => {
    if (!active || activeSteps.length === 0) return;
    const step = activeSteps[stepIdx];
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
  }, [active, activeSteps, stepIdx]);

  // Scroll target into view, manage focus, track rect, and support keyboard navigation
  useEffect(() => {
    if (!active || activeSteps.length === 0) return;
    const step = activeSteps[stepIdx];
    if (!step) return;
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }
    measureCurrentTarget();
    dialogRef.current?.focus();

    const onChange = () => measureCurrentTarget();
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    const settle = window.setInterval(measureCurrentTarget, 120);
    const stopSettle = window.setTimeout(() => window.clearInterval(settle), 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismiss();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(settle);
      window.clearTimeout(stopSettle);
    };
  }, [active, activeSteps, stepIdx, measureCurrentTarget, dismiss]);

  if (!mounted || !active || activeSteps.length === 0 || !rect) return null;

  const step = activeSteps[stepIdx];
  const isLast = stepIdx === activeSteps.length - 1;
  const rightEdge = Math.min(rect.vw, rect.left + rect.width);
  const bottomEdge = Math.min(rect.vh, rect.top + rect.height);

  const cardWidth = Math.min(350, rect.vw - 24);
  const estimatedCardHeight = 180;
  const placeBelow = bottomEdge + 16 + estimatedCardHeight < rect.vh || rect.top < 170;
  const cardTop = placeBelow
    ? Math.min(rect.vh - estimatedCardHeight - 12, bottomEdge + 14)
    : Math.max(12, rect.top - estimatedCardHeight - 14);
  const preferredLeft = rect.left + rect.width / 2 - cardWidth / 2;
  const cardLeft = Math.max(12, Math.min(rect.vw - cardWidth - 12, preferredLeft));

  const maskClass =
    'fixed z-[60] bg-[#030712]/72 backdrop-blur-[5px] motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-out';

  return createPortal(
    <div role="presentation">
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
        style={{
          top: rect.top,
          left: 0,
          width: rect.left,
          height: Math.max(0, bottomEdge - rect.top),
        }}
        onClick={dismiss}
      />
      <div
        className={maskClass}
        style={{
          top: rect.top,
          left: rightEdge,
          right: 0,
          height: Math.max(0, bottomEdge - rect.top),
        }}
        onClick={dismiss}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed z-[61] rounded-xl ring-2 ring-sky-400 shadow-[0_0_28px_rgba(56,189,248,0.45)] motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-out"
        style={{
          top: rect.top,
          left: rect.left,
          width: Math.max(0, rightEdge - rect.left),
          height: Math.max(0, bottomEdge - rect.top),
        }}
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="spotlight-tour-title"
        className="fixed z-[62] rounded-2xl border border-sky-500/60 bg-[#0b1326]/95 p-4 shadow-2xl shadow-black/80 outline-none motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-out"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border border-sky-500/50 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
            Step {stepIdx + 1} of {activeSteps.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="text-[11px] font-medium text-slate-400 transition-colors hover:text-white"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close guided tour"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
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
              Finish
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1))}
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
