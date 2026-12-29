'use client';

import React from 'react';
import { ArrowDown } from 'lucide-react';

/**
 * Accessible in-page evidence jump link.
 * Preserves native anchor navigation and browser Back history,
 * respects prefers-reduced-motion, and moves keyboard focus to the target section.
 */
export function EvidenceJumpLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  function handleClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!href.startsWith('#')) return;
    const id = href.slice(1);
    const target = document.getElementById(id);
    if (!target) return;

    e.preventDefault();
    const reduceMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (window.location.hash !== href) {
      window.history.pushState(null, '', href);
    }

    target.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });

    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
  }

  return (
    <a
      href={href}
      onClick={handleClick}
      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors hover:border-sky-400 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
    >
      {label}
      <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </a>
  );
}
