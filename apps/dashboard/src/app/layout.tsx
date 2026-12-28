import type { Metadata } from 'next';
import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { WalletProvider } from '@/components/wallet/WalletContext';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://orbit-trust.xyz'),
  title: 'ORBIT TRUST — Trust Every Agent. Verify Every Action. Settle Every Promise.',
  description:
    'Decentralized identity, programmable spending policies, Soroban escrow, native Protocol 30 cryptographic proofs (Ed25519, ML-DSA-44, Groth16 BN254), x402 V2 payments, and verifiable reputation on Stellar Testnet.',
  icons: {
    icon: '/brand/orbit-icon.png',
    apple: '/brand/orbit-icon.png',
  },
  openGraph: {
    title: 'ORBIT TRUST — Autonomous AI Agent Trust Infrastructure on Stellar',
    description:
      '5 deployed Soroban smart contracts, 1.0 XLM conditional escrow, 0.5 XLM x402 V2 payment, native ML-DSA-44 & Groth16 BN254 proofs, and live Testnet verification.',
    url: 'https://orbit-trust.xyz',
    siteName: 'ORBIT TRUST',
    type: 'website',
    images: [
      {
        url: '/brand/orbit-og-banner.jpg',
        width: 1024,
        height: 576,
        alt: 'ORBIT TRUST — Trust Every Agent. Verify Every Action. Settle Every Promise.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ORBIT TRUST — Stellar Hacks: Full Orbit 2026',
    description:
      'Trust Every Agent. Verify Every Action. Settle Every Promise. Built on Stellar Testnet (Protocol 30) & Soroban.',
    images: ['/brand/orbit-og-banner.jpg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <WalletProvider>
          <AppShell>{children}</AppShell>
        </WalletProvider>
      </body>
    </html>
  );
}
