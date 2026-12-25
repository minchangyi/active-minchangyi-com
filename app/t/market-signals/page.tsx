import type { Metadata } from 'next';
import { toolMetadata } from '@/lib/tools';
import { MarketSignals } from './MarketSignals';

export const metadata: Metadata = toolMetadata('market-signals');

// Draws its own header instead of using ToolShell: on a phone the title makes way for
// the symbol being read, and the first screen is better spent on the calls.
export default function Page() {
  return (
    <main className="mx-auto max-w-page px-5 pb-10 pt-5 lg:pt-8">
      <MarketSignals />
    </main>
  );
}
