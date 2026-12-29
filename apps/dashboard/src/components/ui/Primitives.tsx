import React from 'react';
import { ExternalLink } from 'lucide-react';
import { EvidenceJumpLink } from '@/components/ui/EvidenceJumpLink';

export function PageHeader({
  level = 1,
  title,
  subtitle,
  badge,
  action,
}: {
  level?: 1 | 2;
  title: string;
  subtitle: string;
  badge?: string;
  action?: { label: string; href: string };
}) {
  const Heading = level === 2 ? 'h2' : 'h1';
  return (
    <div className="page-heading mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
      <div className="min-w-0">
        <Heading className="text-2xl font-semibold tracking-tight text-slate-100">{title}</Heading>
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
        {action ? (
          <div className="mt-3">
            <EvidenceJumpLink href={action.href} label={action.label} />
          </div>
        ) : null}
      </div>
      {badge ? <Badge tone="info">{badge}</Badge> : null}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'indigo';
}) {
  const styles: Record<string, string> = {
    neutral: 'border-slate-700 bg-slate-800/70 text-slate-300',
    info: 'border-sky-800/80 bg-sky-950/60 text-sky-300',
    success: 'border-emerald-800/80 bg-emerald-950/60 text-emerald-300',
    warning: 'border-amber-800/80 bg-amber-950/60 text-amber-300',
    danger: 'border-rose-800/80 bg-rose-950/60 text-rose-300',
    indigo: 'border-indigo-800/80 bg-indigo-950/60 text-indigo-300',
  };
  return (
    <span
      className={`inline-flex min-w-0 max-w-full [overflow-wrap:anywhere] items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

export function Card({
  title,
  description,
  children,
  className = '',
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 max-w-full [overflow-wrap:anywhere] panel rounded-xl border border-slate-800 bg-surface p-5 ${className}`}
    >
      {title ? (
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-100">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-slate-400">{description}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function MetricCard({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-surface p-4">
      <div className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-sky-400">{value}</div>
      {sublabel ? <div className="mt-1 font-mono text-xs text-slate-400">{sublabel}</div> : null}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center">
      <div className="text-sm font-medium text-slate-200">{title}</div>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </div>
  );
}

const TX_HASH_RE = /^[0-9a-fA-F]{64}$/;
const CONTRACT_RE = /^C[A-Z2-7]{55}$/;

export function StellarExplorerLink({
  type,
  value,
  label,
}: {
  type: 'tx' | 'contract';
  value: string;
  label?: string;
}) {
  const valid = type === 'tx' ? TX_HASH_RE.test(value) : CONTRACT_RE.test(value);
  if (!valid) {
    return <span className="font-mono text-xs text-slate-400">{label ?? value}</span>;
  }
  const href = `https://stellar.expert/explorer/testnet/${type}/${value}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-mono text-xs text-sky-400 hover:text-sky-300 hover:underline"
    >
      {label ?? `${value.slice(0, 10)}...${value.slice(-6)}`}
      <ExternalLink className="h-3 w-3" aria-hidden="true" />
    </a>
  );
}
