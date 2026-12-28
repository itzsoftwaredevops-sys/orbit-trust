'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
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
            title={!expanded ? item.label : undefined}
            aria-label={item.label}
            className={`flex h-10 items-center rounded-lg text-sm transition-colors ${
              expanded ? 'gap-3 px-3 justify-start' : 'justify-center px-0'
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

export function MobileNavLinks() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Demo pages"
      className="flex min-w-0 w-full flex-wrap gap-2 border-b border-slate-800 px-4 py-3 lg:hidden"
    >
      {NAV_ITEMS.filter((item) => item.href !== '/login').map((item) => {
        const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            className={`max-w-full [overflow-wrap:anywhere] rounded-md border px-3 py-2 text-xs ${
              active
                ? 'border-sky-500/80 bg-sky-950/70 font-medium text-sky-100'
                : 'border-slate-800 bg-slate-900 text-sky-200'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
