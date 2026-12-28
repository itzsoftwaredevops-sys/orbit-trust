import React from 'react';
import Link from 'next/link';
import {
  Activity,
  Award,
  Bot,
  Code2,
  CreditCard,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  Scale,
  Settings,
  ShieldCheck,
} from 'lucide-react';

const judge = process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1';
const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/agents', label: 'Agents', icon: Bot },
  { href: '/policies', label: 'Policies', icon: ShieldCheck },
  { href: '/agreements', label: 'Agreements & Escrow', icon: Scale },
  { href: '/payments', label: 'x402 Payments', icon: CreditCard },
  { href: '/proofs', label: 'Crypto Proofs', icon: FileCheck2 },
  { href: '/reputation', label: 'Reputation', icon: Award },
  { href: '/transactions', label: 'Transactions', icon: Activity },
  { href: '/developers', label: 'Developers & SDK', icon: Code2 },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/login', label: 'Sign In', icon: KeyRound },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#070b14] text-slate-100">
      <aside
        aria-label="Primary Navigation"
        className="hidden w-64 shrink-0 border-r border-slate-800/90 bg-[#0a101f] lg:flex lg:flex-col"
      >
        <div className="border-b border-slate-800 px-5 py-5">
          <Link href="/" className="block">
            <div className="text-base font-bold tracking-widest text-sky-400">ORBIT TRUST</div>
            <div className="mt-1 text-[11px] text-slate-400">
              Autonomous Agent Trust &amp; Finance
            </div>
          </Link>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.filter((item) => !judge || item.href !== '/login').map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white"
              >
                <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-800 p-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="font-medium text-slate-200">{judge ? 'Stellar Testnet' : 'Stellar Testnet · P30'}</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">v1.0.0-rc.2 · Testnet</div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0a101f]/90 px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <Link href="/" className="text-sm font-bold tracking-widest text-sky-400">
              ORBIT TRUST
            </Link>
          </div>
          <div className="hidden text-xs text-slate-400 lg:block">
            Trust Every Agent. Verify Every Action. Settle Every Promise.
          </div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <span className="rounded-full border border-sky-800/80 bg-sky-950/60 px-2.5 py-0.5 text-xs font-medium text-sky-300">
              Stellar Testnet Only
            </span>
            <span className="rounded-full border border-indigo-800/80 bg-indigo-950/60 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
              {judge ? 'Read-only demo' : '5 Live Contracts'}
            </span>
          </div>
        </header>
        {judge && (
          <nav aria-label="Demo pages" className="flex min-w-0 w-full flex-wrap gap-2 border-b border-slate-800 px-4 py-3 lg:hidden">
            {NAV_ITEMS.filter((item) => item.href !== '/login').map((item) => (
              <Link key={item.href} href={item.href} prefetch={false}
                className="max-w-full [overflow-wrap:anywhere] rounded-md bg-slate-900 px-3 py-2 text-xs text-sky-200">
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 lg:px-8">
          {judge && (
            <aside className="mb-5 rounded-lg border border-cyan-800 bg-cyan-950/40 px-4 py-3 text-sm text-cyan-100">
              Read-only Stellar Testnet demo · On-chain evidence was recorded on 2026-12-16. API records come from a saved snapshot. RPC health is queried separately. Historical Testnet links may be affected by future SDF Testnet resets.
            </aside>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
