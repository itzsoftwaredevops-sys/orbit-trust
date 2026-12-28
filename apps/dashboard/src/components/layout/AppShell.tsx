import React from 'react';
import { AppFrame } from '@/components/layout/AppFrame';

const judge = process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1';

export function AppShell({ children }: { children: React.ReactNode }) {
  return <AppFrame judge={judge}>{children}</AppFrame>;
}
