'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, Pin, PinOff } from 'lucide-react';
import {
  MobileBottomNav,
  MobileDrawer,
  SidebarNavLinks,
} from '@/components/layout/NavLinks';
import { SpotlightTour } from '@/components/guide/SpotlightTour';
import { WalletBar } from '@/components/wallet/WalletBar';
import { useWallet } from '@/components/wallet/WalletContext';

const TOP_NAV = [
  { href: '/agents', label: 'Agents' },
  { href: '/policies', label: 'Policies' },
  { href: '/agreements', label: 'Escrow' },
  { href: '/transactions', label: 'Activity' },
  { href: '/developers', label: 'Developers' },
];

const SIDEBAR_PIN_KEY = 'orbit_sidebar_pinned';

export function AppFrame({
  judge,
  children,
}: {
  judge: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isLanding = pathname === '/';
  const { publicKey } = useWallet();
  const hasWallet = Boolean(publicKey);

  const [pinned, setPinned] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_PIN_KEY) === '0') {
        setPinned(false);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const togglePin = () => {
    setPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_PIN_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isExpanded = pinned || hovered;

  // Full-bleed standalone landing page on '/'
  // Mobile bottom menu ONLY appears after the user connects a wallet!
  if (isLanding) {
    return (
      <div
        className={`flex min-h-screen flex-col bg-canvas text-slate-100 ${
          hasWallet ? 'pb-20 lg:pb-0' : ''
        }`}
      >
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <header className="masthead sticky top-0 z-40 border-b border-slate-800/80 bg-canvas">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:h-[60px] sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                aria-controls="mobile-navigation-drawer"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-slate-200 hover:border-sky-500/60 lg:hidden"
              >
                <Menu className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <Link href="/" className="flex min-w-0 items-center gap-2.5">
                <img
                  src="/brand/orbit-icon.png"
                  alt="ORBIT TRUST"
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-sky-500/40"
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold tracking-widest text-white">
                    ORBIT TRUST
                  </div>
                  <div className="hidden text-[10px] font-medium tracking-wide text-sky-400/90 sm:block">
                    STELLAR · PROTOCOL 30
                  </div>
                </div>
              </Link>
            </div>

            <nav aria-label="Landing Navigation" className="hidden items-center gap-6 text-sm font-medium text-slate-300 lg:flex">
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

            <div className="flex shrink-0 items-center gap-2">
              <div data-tour="connect-wallet-hero"><WalletBar /></div>
              <Link
                href="/agents"
                className="launch hidden items-center gap-1 rounded-full border border-indigo-500/60 bg-indigo-500/20 px-3.5 py-1.5 text-xs font-semibold text-indigo-100 transition-colors hover:bg-indigo-500/30 sm:inline-flex"
              >
                Open app
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">{children}</main>

        <footer className="border-t border-slate-800/80 bg-canvas py-8 text-xs text-slate-400">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-start gap-3">
              <img
                src="/brand/orbit-icon.png"
                alt="ORBIT TRUST"
                width={32}
                height={32}
                className="mt-0.5 h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-sky-500/35"
              />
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
            </div>
            <div className="flex flex-wrap gap-4 text-[11px]">
              <Link href="/agents" className="hover:text-sky-300">Agents</Link>
              <Link href="/policies" className="hover:text-sky-300">Policies</Link>
              <Link href="/agreements" className="hover:text-sky-300">Escrow</Link>
              <Link href="/defi" className="hover:text-sky-300">DeFi</Link>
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

        <MobileDrawer
          open={drawerOpen}
          judge={judge}
          onClose={() => setDrawerOpen(false)}
        />
        {hasWallet ? <MobileBottomNav /> : null}
        <SpotlightTour />
      </div>
    );
  }

  // Full dApp workspace shell: desktop independently-scrollable icon rail + mobile drawer & wallet-gated bottom tabs
  return (
    <div className="flex min-h-screen bg-canvas text-slate-100 lg:h-screen lg:overflow-hidden">
      {/* Spacer reserves width when pinned (64 = 256px) or collapsed icon rail (68px) */}
      <div
        className={`relative hidden shrink-0 transition-[width] duration-200 ease-out lg:block ${
          pinned ? 'w-64' : 'w-[68px]'
        }`}
      >
        <aside
          aria-label="Primary Navigation"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setHovered(false);
            }
          }}
          className={`fixed inset-y-0 left-0 z-40 flex h-screen flex-col border-r border-slate-800/90 bg-surface transition-[width,box-shadow] duration-200 ease-out ${
            isExpanded ? 'w-64' : 'w-[68px]'
          }`}
        >
          <div
            className={`flex h-[60px] shrink-0 items-center border-b border-slate-800 ${
              isExpanded ? 'justify-between px-3.5' : 'justify-center px-2'
            }`}
          >
            <Link
              href="/"
              className="flex min-w-0 items-center gap-2.5"
              title={!isExpanded ? 'ORBIT TRUST Home' : undefined}
              aria-label="ORBIT TRUST Home"
            >
              <img
                src="/brand/orbit-icon.png"
                alt="ORBIT TRUST"
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-sky-500/40"
              />
              {isExpanded ? (
                <div className="min-w-0 overflow-hidden">
                  <div className="truncate whitespace-nowrap text-sm font-bold tracking-widest text-sky-400">
                    ORBIT TRUST
                  </div>
                  <div className="truncate whitespace-nowrap text-[10px] text-slate-400">
                    Stellar Testnet
                  </div>
                </div>
              ) : null}
            </Link>

            {isExpanded ? (
              <button
                type="button"
                onClick={togglePin}
                aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
                aria-pressed={pinned}
                title={
                  pinned
                    ? 'Unpin sidebar (auto-collapse on mouse leave)'
                    : 'Pin sidebar open'
                }
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  pinned
                    ? 'border-sky-500/60 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                    : 'border-slate-700/80 bg-slate-900/70 text-slate-400 hover:border-sky-500/50 hover:text-sky-200'
                }`}
              >
                {pinned ? (
                  <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>

          <SidebarNavLinks judge={judge} expanded={isExpanded} />

          <div
            className={`shrink-0 border-t border-slate-800 p-3.5 text-xs text-slate-400 ${
              isExpanded ? '' : 'flex justify-center'
            }`}
            title={!isExpanded ? 'Stellar Testnet · P30 · 5 Live Contracts' : undefined}
          >
            {isExpanded ? (
              <>
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span className="font-medium text-slate-200">Stellar Testnet · P30</span>
                </div>
                <div className="mt-1 whitespace-nowrap font-mono text-[11px] text-slate-500">
                  5 Live Contracts + SDEX
                </div>
              </>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
            )}
          </div>
        </aside>
      </div>

      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-hidden">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-surface pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] lg:h-[60px] lg:px-8">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-navigation-drawer"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-slate-200 hover:border-sky-500/60"
            >
              <Menu className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <Link href="/" className="flex min-w-0 items-center gap-2">
              <img
                src="/brand/orbit-icon.png"
                alt="ORBIT TRUST"
                width={26}
                height={26}
                className="h-6.5 w-6.5 shrink-0 rounded-md object-cover ring-1 ring-sky-500/40"
              />
              <span className="truncate text-xs font-bold tracking-widest text-sky-400">
                ORBIT TRUST
              </span>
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

        <main
          id="main-content"
          tabIndex={-1}
          className={`orbit-scroll min-w-0 flex-1 overflow-x-hidden outline-none lg:overflow-y-auto lg:pb-0 ${
            hasWallet ? 'pb-24' : 'pb-6'
          }`}
        >
          <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-6 lg:px-8">
            {children}
            <footer className="mt-10 border-t border-slate-800/70 pt-4 text-[11px] text-slate-500">
              Live transactions execute directly on Stellar Testnet Soroban contracts &amp; SDEX
              via your connected wallet. Historical snapshot tables are dated 2026-12-16; live RPC
              health is queried separately.
            </footer>
          </div>
        </main>
      </div>

      <MobileDrawer
        open={drawerOpen}
        judge={judge}
        onClose={() => setDrawerOpen(false)}
      />
      {hasWallet ? <MobileBottomNav /> : null}
      <SpotlightTour />
    </div>
  );
}
