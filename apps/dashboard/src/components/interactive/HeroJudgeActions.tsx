'use client';

import { ArrowRight, Compass } from 'lucide-react';
import { triggerGuidedTour } from '@/components/guide/SpotlightTour';

export function HeroJudgeActions() {
  return (
    <div className="intro-links">
      <a href="#agent-walkthrough" data-tour="explore-demo">
        Explore Demo Without Wallet <ArrowRight size={18} aria-hidden="true" />
      </a>
      <a href="#live-verifier" data-tour="verify-chain">
        Verify On-Chain
      </a>
      <button type="button" onClick={triggerGuidedTour}>
        <Compass size={16} aria-hidden="true" /> Take a Guided Tour
      </button>
      <span className="sr-only">Use Connect Wallet in the header for Testnet actions.</span>
    </div>
  );
}
