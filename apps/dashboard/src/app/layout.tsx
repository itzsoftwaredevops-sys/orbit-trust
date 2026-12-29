import type { Metadata } from 'next';
import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { WalletProvider } from '@/components/wallet/WalletContext';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://orbit-trust.xyz'),
  title: 'ORBIT TRUST — Give agents a budget. Keep control.',
  description:
    'Set spending limits for AI agents, hold payments in escrow and release funds when you approve the work. Built on Stellar Testnet (Protocol 30) and Soroban.',
  icons: {
    icon: '/brand/orbit-icon.png',
    apple: '/brand/orbit-icon.png',
  },
  openGraph: {
    title: 'ORBIT TRUST — Give agents a budget. Keep control.',
    description:
      'Set spending limits for AI agents, hold payments in escrow and release funds when you approve the work on Stellar Testnet (Protocol 30).',
    url: 'https://orbit-trust.xyz',
    siteName: 'ORBIT TRUST',
    type: 'website',
    images: [
      {
        url: '/brand/orbit-og-banner.jpg',
        width: 1024,
        height: 576,
        alt: 'ORBIT TRUST — Give agents a budget. Keep control.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ORBIT TRUST — Give agents a budget. Keep control.',
    description:
      'Set spending limits for AI agents, hold payments in escrow and release funds when you approve the work. Stellar Testnet (Protocol 30) & Soroban.',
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
