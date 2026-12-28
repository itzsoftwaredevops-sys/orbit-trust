'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Orbit } from 'lucide-react';
import { MobileNavLinks, SidebarNavLinks } from '@/components/layout/NavLinks';
import { WalletBar } from '@/components/wallet/WalletBar';

const TOP_NAV = [
  { href: '/agents', label: 'Agents' },
  { href: '/policies', label: 'Policies' },
  { href: '/agreements', label: 'Escrow' },
  { href: '/payments', label: 'x402' },
  { href: '/proofs', label: 'Proofs' },
  { href: '/reputation', label: 'Reputation' },
  { href: '/developers', label: 'SDK' },
];

export function AppFrame({
  judge,
  children,
}: {
  judge: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isLanding = pathname === '/';

  // Full-bleed standalone landing page on '/' (zero admin sidebar!)
  if (isLanding) {
    return (
      <div className="flex min-h-screen flex-col bg-[#050912] text-slate-100">
        <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#050912]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <Link href="/" className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-400">
                <Orbit className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-bold tracking-widest text-white">ORBIT TRUST</div>
                <div className="text-[10px] font-medium tracking-wide text-sky-400/90">
                  STELLAR · PROTOCOL 30
                </div>
              </div>
            </Link>

            <nav aria-label="Landing Navigation" className="hidden items-center gap-5 text-xs font-medium text-slate-300 xl:flex">
              {TOP_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="transition-colors hover:text-sky-300"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <WalletBar />
              <Link
                href="/agreements"
                className="hidden items-center gap-1 rounded-full border border-indigo-500/60 bg-indigo-500/20 px-3.5 py-1.5 text-xs font-semibold text-indigo-100 transition-colors hover:bg-indigo-500/30 sm:inline-flex"
              >
                Launch App
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-slate-800/80 bg-[#070b14] py-8 text-xs text-slate-400">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div>
              <div className="font-semibold text-slate-200">
                ORBIT TRUST · Stellar Hacks: Full Orbit 2026
              </div>
              <p className="mt-1 max-w-2xl text-[11px] text-slate-500">
                Non-custodial Stellar Testnet Protocol 30 dApp. Private keys stay inside your
                browser or Freighter wallet. Historical snapshot records are dated 2026-12-16;
                live contract counts and transactions run directly on Stellar Testnet.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-[11px]">
              <Link href="/agents" className="hover:text-sky-300">Agents</Link>
              <Link href="/policies" className="hover:text-sky-300">Policies</Link>
              <Link href="/agreements" className="hover:text-sky-300">Escrow</Link>
              <Link href="/proofs" className="hover:text-sky-300">Proofs</Link>
              <Link href="/settings" className="hover:text-sky-300">Security</Link>
              <a
                href="https://github.com/itzsoftwaredevops-sys/orbit-trust"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-sky-300"
              >
                GitHub
              </a>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Full dApp workspace shell on sub-routes (/agents, /policies, /agreements, etc.)
  return (
    <div className="flex min-h-screen bg-[#070b14] text-slate-100">
      <aside
        aria-label="Primary Navigation"
        className="hidden w-64 shrink-0 border-r border-slate-800/90 bg-[#0a101f] lg:flex lg:flex-col"
      >
        <div className="border-b border-slate-800 px-5 py-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-400">
              <Orbit className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-bold tracking-widest text-sky-400">ORBIT TRUST</div>
              <div className="text-[10px] text-slate-400">Live Soroban dApp</div>
            </div>
          </Link>
        </div>
        <SidebarNavLinks judge={judge} />
        <div className="border-t border-slate-800 p-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="font-medium text-slate-200">Stellar Testnet · P30</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">5 Live Contracts</div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0a101f]/90 px-4 py-3 lg:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <Link href="/" className="text-sm font-bold tracking-widest text-sky-400">
              ORBIT TRUST
            </Link>
          </div>
          <div className="hidden items-center gap-2 text-xs text-slate-400 lg:flex">
            <span className="rounded-full border border-sky-800/80 bg-sky-950/60 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
              Stellar Testnet Only
            </span>
            <span>Non-custodial browser &amp; Freighter signing</span>
          </div>
          <WalletBar />
        </header>
        <MobileNavLinks />

        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 lg:px-8">
          {children}
          <footer className="mt-10 border-t border-slate-800/70 pt-4 text-[11px] text-slate-500">
            Live transactions execute directly on Stellar Testnet Soroban contracts via your
            connected wallet. Historical snapshot tables are dated 2026-12-16; live RPC health is
            queried separately.
          </footer>
        </main>
      </div>
    </div>
  );
}
