/**
 * Lives at /nyc rather than /t/nyc — it's the one page that gets typed by hand,
 * so it earns the short address. The registry entry carries `path: '/nyc/'`.
 */

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolShell } from '@/components/ToolShell';
import { getTool, toolMetadata } from '@/lib/tools';
import { NycEvents } from './NycEvents';

const SLUG = 'nyc';

export const metadata: Metadata = toolMetadata(SLUG);

export default function Page() {
  const tool = getTool(SLUG);
  if (!tool) notFound();
  return (
    <ToolShell tool={tool}>
      <NycEvents />
    </ToolShell>
  );
}
