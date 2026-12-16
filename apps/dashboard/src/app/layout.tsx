import type { Metadata } from 'next';
import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import './globals.css';

export const metadata: Metadata = {
  title: 'ORBIT TRUST — Autonomous AI Agent Trust & Financial Coordination',
  description:
    'Decentralized identity, spending policies, Soroban escrow, x402 V2 Stellar payments, cryptographic verification, and verifiable reputation on Stellar Testnet.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
