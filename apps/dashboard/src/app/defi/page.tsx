import React from 'react';
import { LiveDefiWorkbench } from '@/components/workbenches/LiveDefiWorkbench';
import { PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default function DefiPage() {
  return (
    <div>
      <PageHeader
        title="Agentic DeFi & Stellar DEX"
        subtitle="Policy-gated XLM ↔ USDC swaps on Stellar Testnet's native SDEX alongside live AMM liquidity pool reserves."
        badge="Stellar Testnet · SDEX"
      />
      <LiveDefiWorkbench />
    </div>
  );
}
