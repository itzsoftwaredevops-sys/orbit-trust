'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  MousePointerClick,
  X,
} from 'lucide-react';

interface GuideStep {
  title: string;
  body: string;
  actionHint: string;
}

interface RouteGuide {
  heading: string;
  summary: string;
  nextHref?: string;
  nextLabel?: string;
  steps: GuideStep[];
}

const ROUTE_GUIDES: Record<string, RouteGuide> = {
  '/': {
    heading: 'ORBIT TRUST Quick Start',
    summary: 'Follow these 6 steps to run autonomous agent trust, escrow, proofs, and DeFi live on Stellar Testnet.',
    nextHref: '/agents',
    nextLabel: 'Go to Agents',
    steps: [
      {
        title: '1. Understand the Live Protocol',
        body: 'ORBIT TRUST pairs 5 live Soroban smart contracts (AgentRegistry, PolicyManager, TrustEscrow, ProofVerifier, ReputationRegistry) with real-time Stellar Testnet Protocol 30 telemetry.',
        actionHint: 'Scroll to Protocol Overview or click "Run Live Testnet Verification".',
      },
      {
        title: '2. Connect Your Stellar Wallet',
        body: 'You can connect the Freighter browser extension (auto-returns to ORBIT TRUST after approval) or launch a 1-Click Testnet Wallet funded with 10,000 free Friendbot XLM — even on mobile.',
        actionHint: 'Tap "Connect Wallet" in the top-right corner.',
      },
      {
        title: '3. Register an Autonomous Agent',
        body: 'Give each AI agent a unique 32-byte on-chain ID and SHA-256 key commitment in AgentRegistry so counterparties can verify who owns and controls it.',
        actionHint: 'Open "Agents" from the bottom bar or sidebar and register an agent.',
      },
      {
        title: '4. Enforce Programmable Spending Policies',
        body: 'Never give AI agents unrestricted keys. Deploy per-transaction and cumulative XLM caps directly into PolicyManager on Stellar Testnet.',
        actionHint: 'Open "Policies" to deploy a real spending limit.',
      },
      {
        title: '5. Settle Work via 6-Stage Conditional Escrow',
        body: 'Fund XLM into TrustEscrow, execute work, submit a cryptographic evidence hash, approve delivery (provider self-approval is blocked on-chain), and release payment.',
        actionHint: 'Tap "Escrow" or click "Launch Live Escrow Studio".',
      },
      {
        title: '6. Verify Proofs & Convert Assets via DeFi',
        body: 'Verify Ed25519 signatures natively on ProofVerifier and swap XLM ↔ USDC on Stellar’s live DEX with policy-capped slippage protection.',
        actionHint: 'Explore "DeFi" in the bottom bar and "Crypto Proofs" in the menu.',
      },
    ],
  },
  '/agreements': {
    heading: '6-Stage Escrow Guide',
    summary: 'Every stage executes a real Soroban transaction on TrustEscrow (CDBYNK…WWZX).',
    nextHref: '/proofs',
    nextLabel: 'Verify Proofs Next',
    steps: [
      {
        title: '1. Create Agreement',
        body: 'Defines task hash, acceptance criteria hash, XLM escrow amount, Buyer & Provider agent IDs, and deadline on-chain. No funds move yet.',
        actionHint: 'Enter a task & XLM amount, then click "Create Live Escrow".',
      },
      {
        title: '2. Fund Escrow Custody',
        body: 'Transfers the agreed XLM from the Buyer wallet into the TrustEscrow smart contract — neither party can unilaterally drain custody.',
        actionHint: 'Click "Fund Escrow" on your CREATED agreement.',
      },
      {
        title: '3. Start Execution (Provider)',
        body: 'The Provider wallet signs to confirm work has begun and transitions state from FUNDED to IN_PROGRESS.',
        actionHint: 'Click "Start Execution (Provider)".',
      },
      {
        title: '4. Submit Evidence Commitment',
        body: 'Hashes the delivery payload with SHA-256 and records the immutable evidence commitment on-chain.',
        actionHint: 'Click "Submit Evidence (Provider)".',
      },
      {
        title: '5. Approve Delivery (Buyer Only)',
        body: 'The Buyer independently inspects and approves delivery. TrustEscrow rejects self-approval by the Provider on-chain.',
        actionHint: 'Click "Approve Delivery (Buyer)".',
      },
      {
        title: '6. Release Payment',
        body: 'Strict CEI ordering releases the escrowed XLM directly to the Provider and permanently prevents double settlement.',
        actionHint: 'Click "Release Payment" and inspect the Stellar Expert link.',
      },
    ],
  },
  '/defi': {
    heading: 'Agentic DeFi & SDEX Guide',
    summary: 'Swap XLM and Testnet USDC directly on Stellar’s native decentralized exchange.',
    nextHref: '/payments',
    nextLabel: 'Explore x402 Payments',
    steps: [
      {
        title: '1. Inspect Live Portfolio & Trustline',
        body: 'Your XLM and Circle Testnet USDC balances load directly from Horizon Testnet. If you do not yet hold a USDC trustline, swapping XLM → USDC bundles it automatically.',
        actionHint: 'Connect a wallet to view live XLM and USDC balances.',
      },
      {
        title: '2. Set Your Agent Policy Cap & Slippage',
        body: 'Define the maximum XLM-equivalent amount per swap and your slippage tolerance (0.5%, 1.0%, 2.0%). Swaps exceeding your cap are blocked before signing.',
        actionHint: 'Adjust "Max Per-Swap Cap" or toggle "Flip Pair".',
      },
      {
        title: '3. Review Live SDEX Quote',
        body: 'Every quote queries real Horizon Testnet strict-send orderbook/AMM paths — showing exact minimum received and hop count with zero mock numbers.',
        actionHint: 'Pick a preset amount (1, 5, 10, 25) to fetch a live quote.',
      },
      {
        title: '4. Execute Atomic On-Chain Swap',
        body: 'Approve in Freighter or your 1-Click Testnet Wallet. The transaction confirms on Stellar Testnet and updates your XLM/USDC balances automatically.',
        actionHint: 'Click "Swap Live" and open the Stellar Expert receipt link.',
      },
    ],
  },
  '/agents': {
    heading: 'Autonomous Agents Guide',
    summary: 'Register verifiable agent identities on AgentRegistry.',
    nextHref: '/policies',
    nextLabel: 'Set Spending Policy',
    steps: [
      {
        title: '1. Enter Agent Identity Details',
        body: 'Choose a name, role (BUYER or PROVIDER), and metadata URI. A unique 32-byte ID and SHA-256 key commitment are derived inside your browser.',
        actionHint: 'Fill in Agent Name, Role, and Metadata URI.',
      },
      {
        title: '2. Sign & Register On-Chain',
        body: 'Submitting calls AgentRegistry.register_agent directly on Stellar Testnet using your connected Freighter or 1-Click wallet.',
        actionHint: 'Click "Register Agent On-Chain" and verify the ledger confirmation.',
      },
      {
        title: '3. Compare Live vs Historical Records',
        body: 'Verified historical Testnet agents (ResearchBot & DataAgent) are separated honestly from pending API snapshot records.',
        actionHint: 'Inspect the Stellar Expert link next to each verified row.',
      },
    ],
  },
  '/policies': {
    heading: 'Spending Policies Guide',
    summary: 'Bound autonomous agent spending directly inside PolicyManager.',
    nextHref: '/agreements',
    nextLabel: 'Create Escrow',
    steps: [
      {
        title: '1. Set Per-Tx & Cumulative Caps',
        body: 'Limit both single-transaction size and total lifetime spend in XLM. On-chain math prevents overflow and quota bypass.',
        actionHint: 'Enter Max / Tx (XLM), Max Cumulative (XLM), and Duration.',
      },
      {
        title: '2. Bind to an Agent ID',
        body: 'Paste an existing 64-hex agent ID or leave blank to auto-generate one for quick live testing.',
        actionHint: 'Click "Deploy Policy On-Chain".',
      },
      {
        title: '3. Test Guardrail Scenarios',
        body: 'Use the interactive Policy Guardrail Playground below to test allowed, capped, expired, and unauthorized transactions.',
        actionHint: 'Toggle scenarios inside the playground to see exact enforcement outcomes.',
      },
    ],
  },
  '/payments': {
    heading: 'x402 Agentic Payments Guide',
    summary: 'Settle instant Testnet XLM payments and inspect HTTP 402 payment receipts.',
    nextHref: '/proofs',
    nextLabel: 'Verify Proofs',
    steps: [
      {
        title: '1. Configure Payee & Amount',
        body: 'Default payee is DataAgent’s Testnet address. Enter any valid Stellar G… address and XLM amount.',
        actionHint: 'Review the payee address and XLM amount.',
      },
      {
        title: '2. Execute XLM SAC Transfer',
        body: 'Signs a real Soroban native XLM Asset Contract transfer directly from your connected wallet.',
        actionHint: 'Click "Pay XLM" and wait ~5 seconds for ledger finality.',
      },
      {
        title: '3. Inspect x402 Settlement Proof',
        body: 'Below the form, inspect the canonical 0.5 XLM x402 V2 settlement receipt anchored on Stellar Testnet.',
        actionHint: 'Click the Stellar Expert link to verify independently.',
      },
    ],
  },
  '/proofs': {
    heading: 'Cryptographic Proofs Guide',
    summary: 'Verify real Ed25519 signatures directly inside Protocol 30 ProofVerifier.',
    nextHref: '/reputation',
    nextLabel: 'Check Reputation',
    steps: [
      {
        title: '1. Write an Attestation Message',
        body: 'Any 1–1024 byte UTF-8 text is signed in-browser with WebCrypto Ed25519 (if connected via Freighter, an ephemeral attestation key keeps your wallet session intact).',
        actionHint: 'Edit the Attestation Message field.',
      },
      {
        title: '2. Verify Natively On-Chain',
        body: 'ProofVerifier invokes Soroban’s native env.crypto().ed25519_verify host function with replay-protected proof IDs.',
        actionHint: 'Click "Sign & Verify On-Chain (ProofVerifier)".',
      },
      {
        title: '3. Test Historical Proofs & Tamper Lab',
        body: 'Review the 3 canonical Protocol 30 proofs (Ed25519, ML-DSA-44, Groth16 BN254) and tamper with JSON fields below to watch signature verification fail.',
        actionHint: 'Scroll to the Tamper Lab and modify any character.',
      },
    ],
  },
  '/reputation': {
    heading: 'Verifiable Reputation Guide',
    summary: 'Query explainable, on-chain ReputationRegistry records directly.',
    nextHref: '/transactions',
    nextLabel: 'View Transactions',
    steps: [
      {
        title: '1. Query Any Agent On-Chain',
        body: 'Calls ReputationRegistry.get_agent_reputation live via Soroban RPC simulation (pre-filled with DataAgent).',
        actionHint: 'Click "Read On-Chain Summary".',
      },
      {
        title: '2. Understand Non-Authoritative Scoring',
        body: 'Scores use sample-size confidence dampening from verified records — they are transparent indicators, never sole financial authority.',
        actionHint: 'Review completion, settlement, and dispute breakdowns.',
      },
      {
        title: '3. Audit Historical Records',
        body: 'Compare confirmed on-chain totals (3 records, 1.5 XLM) with the leaderboard below.',
        actionHint: 'Inspect linked transaction hashes on Stellar Expert.',
      },
    ],
  },
  '/transactions': {
    heading: 'Transactions & Events Guide',
    summary: 'Track both your live session transactions and indexed Soroban contract events.',
    nextHref: '/developers',
    nextLabel: 'Explore SDK',
    steps: [
      {
        title: '1. Track Your Live Session',
        body: 'Every transaction you execute via Freighter or your 1-Click Testnet Wallet appears immediately at the top with its ledger and explorer link.',
        actionHint: 'Run any action in Agents, Escrow, DeFi, or Proofs to populate live receipts.',
      },
      {
        title: '2. Inspect Indexed Contract Events',
        body: 'Browse the 47 indexed Soroban events captured from the 2026-12-16 Testnet run.',
        actionHint: 'Review contract name, event topic, and ledger number.',
      },
      {
        title: '3. Distinguish Pending API Intents',
        body: 'Unsigned AWAITING_SIGNATURE records are strictly separated from confirmed on-chain settlements.',
        actionHint: 'Check the status badge on every row before trusting finality.',
      },
    ],
  },
  '/developers': {
    heading: 'Developers & SDK Guide',
    summary: 'Integrate ORBIT TRUST into your own autonomous agents and apps.',
    nextHref: '/settings',
    nextLabel: 'Security & Settings',
    steps: [
      {
        title: '1. Use the TypeScript SDK',
        body: 'Install @orbit-trust/sdk to query agents, agreements, policies, reputation, and payments safely with Testnet enforcement.',
        actionHint: 'Copy the quick-start snippet shown on this page.',
      },
      {
        title: '2. Read-Only Judge API',
        body: 'Public reads hit https://api.orbit-trust.xyz/api/v1 while live non-custodial signing runs through your browser or Freighter wallet.',
        actionHint: 'Test live endpoints directly from the page links.',
      },
      {
        title: '3. Review Contract Interfaces',
        body: 'Inspect all 5 deployed Soroban contract IDs and method names in the repository.',
        actionHint: 'Verify contract IDs on Stellar Expert.',
      },
    ],
  },
  '/settings': {
    heading: 'Security & Network Guide',
    summary: 'Inspect honest trust boundaries, RPC health, and Testnet safety controls.',
    nextHref: '/',
    nextLabel: 'Back to Home',
    steps: [
      {
        title: '1. Verify Trust Boundaries',
        body: 'Financial custody, spending caps, replay protection, and escrow transitions are enforced exclusively by Soroban smart contracts.',
        actionHint: 'Review the live security boundary checks on this page.',
      },
      {
        title: '2. Confirm Testnet-Only Safety',
        body: 'Both the SDK and connected wallet flow reject Mainnet passphrases so real funds can never be touched accidentally.',
        actionHint: 'Check the network passphrase shown in this view.',
      },
      {
        title: '3. Manage Your Sidebar & Wallet',
        body: 'Use the desktop Pin toggle to keep navigation open, or tap "Connect Wallet" anytime to switch wallets or inspect balances.',
        actionHint: 'Tap "Guide" in the top bar anytime on any page to reopen this walkthrough.',
      },
    ],
  },
};

function getGuideForPath(pathname: string): RouteGuide {
  if (ROUTE_GUIDES[pathname]) return ROUTE_GUIDES[pathname];
  const matched = Object.keys(ROUTE_GUIDES).find(
    (k) => k !== '/' && pathname.startsWith(k)
  );
  return matched ? ROUTE_GUIDES[matched] : ROUTE_GUIDES['/'];
}

export function QuickGuideTour({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const guide = getGuideForPath(pathname);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setStepIdx(0);
  }, [pathname, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const total = guide.steps.length;
  const current = guide.steps[Math.min(stepIdx, total - 1)];
  const isLast = stepIdx === total - 1;
  const progressPct = Math.round(((stepIdx + 1) / total) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg rounded-t-3xl border border-sky-800/70 bg-[#0b1325] p-5 pb-7 shadow-2xl shadow-black/80 sm:rounded-2xl sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-700 sm:hidden" aria-hidden="true" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick guide"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2.5 pr-8">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-500/15 text-sky-400">
            <Compass className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="quick-guide-title" className="text-base font-semibold text-white">
              {guide.heading}
            </h2>
            <p className="text-[11px] text-slate-400">{guide.summary}</p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>
              Step <strong className="text-sky-300">{stepIdx + 1}</strong> of {total}
            </span>
            <span className="font-mono">{progressPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {guide.steps.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`h-7 min-w-[28px] rounded-md border px-2 font-mono text-[11px] transition-colors ${
                  idx === stepIdx
                    ? 'border-sky-400 bg-sky-500/25 font-semibold text-sky-100'
                    : idx < stepIdx
                      ? 'border-emerald-800/70 bg-emerald-950/40 text-emerald-300'
                      : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-600'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Active Step Content */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <h3 className="text-sm font-semibold text-white">{current.title}</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">{current.body}</p>
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-sky-800/50 bg-sky-950/35 px-3 py-2 text-[11px] text-sky-200">
            <MousePointerClick className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <span>
              <strong>What to click:</strong> {current.actionHint}
            </span>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>

          <div className="flex items-center gap-2">
            {isLast && guide.nextHref ? (
              <Link
                href={guide.nextHref}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/60 bg-indigo-500/20 px-3.5 py-2 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30"
              >
                {guide.nextLabel ?? 'Next Page'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Got It
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(total - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Next Step
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
