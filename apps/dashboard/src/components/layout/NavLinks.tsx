'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { triggerGuidedTour } from '@/components/guide/SpotlightTour';
import {
  Activity,
  ArrowLeftRight,
  Award,
  Bot,
  Code2,
  Compass,
  CreditCard,
  FileCheck2,
  Home,
  KeyRound,
  LayoutDashboard,
  Scale,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/agents', label: 'Agents', icon: Bot },
  { href: '/policies', label: 'Policies', icon: ShieldCheck },
  { href: '/agreements', label: 'Agreements & Escrow', icon: Scale },
  { href: '/defi', label: 'DeFi & Swap', icon: ArrowLeftRight },
  { href: '/payments', label: 'x402 Payments', icon: CreditCard },
  { href: '/proofs', label: 'Crypto Proofs', icon: FileCheck2 },
  { href: '/reputation', label: 'Reputation', icon: Award },
  { href: '/transactions', label: 'Transactions', icon: Activity },
  { href: '/developers', label: 'Developers & SDK', icon: Code2 },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/login', label: 'Sign In', icon: KeyRound },
];

const MOBILE_BOTTOM_TABS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/agents', label: 'Agents', icon: Bot },
  { href: '/defi', label: 'DeFi', icon: ArrowLeftRight },
  { href: '/agreements', label: 'Escrow', icon: Scale },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function SidebarNavLinks({
  judge,
  expanded = true,
}: {
  judge: boolean;
  expanded?: boolean;
}) {
  const pathname = usePathname();
  return (
    <nav className="orbit-scroll flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-2.5 py-4">
      {NAV_ITEMS.filter((item) => !judge || item.href !== '/login').map((item) => {
        const Icon = item.icon;
        const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            title={!expanded ? item.label : undefined}
            aria-label={item.label}
            className={`flex h-10 items-center rounded-lg text-sm transition-colors ${
              expanded ? 'justify-start gap-3 px-3' : 'justify-center px-0'
            } ${
              active
                ? 'border border-sky-800/80 bg-sky-950/60 font-medium text-sky-200'
                : 'border border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`}
          >
            <Icon
              className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-sky-400' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            {expanded ? (
              <span className="truncate whitespace-nowrap transition-opacity duration-150">
                {item.label}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Mobile Primary Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/90 bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                active ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {active ? (
                <span
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-sky-400"
                  aria-hidden="true"
                />
              ) : null}
              <Icon
                className={`h-5 w-5 ${active ? 'text-sky-400' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileDrawer({
  open,
  judge,
  onClose,
}: {
  open: boolean;
  judge: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const prevPathnameRef = React.useRef(pathname);
  const prevFocusedRef = React.useRef<HTMLElement | null>(null);
  const onCloseRef = React.useRef(onClose);
  const routeChangedRef = React.useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close drawer automatically when navigating to another route
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      routeChangedRef.current = true;
      if (open) onCloseRef.current();
    }
  }, [pathname, open]);

  useEffect(() => {
    if (!open) return;
    routeChangedRef.current = false;
    prevFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (!routeChangedRef.current && prevFocusedRef.current?.isConnected) {
        prevFocusedRef.current.focus();
      }
      prevFocusedRef.current = null;
    };
  }, [open]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      id="mobile-navigation-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="All ORBIT TRUST sections"
      className="fixed inset-0 z-[70] flex lg:hidden"
    >
      <div
        className="fixed inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-slate-800 bg-surface shadow-black">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 px-4">
          <Link href="/" onClick={onClose} className="flex items-center gap-2.5">
            <img
              src="/brand/orbit-icon.png"
              alt="ORBIT TRUST"
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg object-cover ring-1 ring-sky-500/40"
            />
            <div>
              <div className="text-sm font-bold tracking-widest text-sky-400">ORBIT TRUST</div>
              <div className="text-[10px] text-slate-400">Stellar · Protocol 30</div>
            </div>
          </Link>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="orbit-scroll flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.filter((item) => !judge || item.href !== '/login').map((item) => {
            const Icon = item.icon;
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? 'border border-sky-800/80 bg-sky-950/60 font-medium text-sky-200'
                    : 'border border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-sky-400' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-2.5 border-t border-slate-800 p-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              triggerGuidedTour();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-sky-700/70 bg-sky-950/40 px-3 py-2 text-xs font-medium text-sky-200 transition-colors hover:border-sky-500 hover:bg-sky-900/50"
          >
            <Compass className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            Take a Guided Tour
          </button>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              Testnet · P30
            </span>
            <span className="font-mono text-slate-500">5 Contracts + SDEX</span>
          </div>
        </div>
      </aside>
    </div>,
    document.body
  );
}
