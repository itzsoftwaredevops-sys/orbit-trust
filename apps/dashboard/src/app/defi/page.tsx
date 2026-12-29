import React from 'react';
import { LiveDefiWorkbench } from '@/components/workbenches/LiveDefiWorkbench';
import { PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default function DefiPage() {
  return (
    <div>
      <PageHeader
        title="Agentic DeFi & Stellar DEX"
        subtitle="Preview an XLM and USDC swap, choose a limit and inspect Testnet liquidity."
        badge="Stellar Testnet · SDEX"
      />
      <LiveDefiWorkbench />
    </div>
  );
}
