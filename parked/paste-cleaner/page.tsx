import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolShell } from '@/components/ToolShell';
import { getTool, toolMetadata } from '@/lib/tools';
import { PasteCleaner } from './PasteCleaner';

const SLUG = 'paste-cleaner';

export const metadata: Metadata = toolMetadata(SLUG);

export default function Page() {
  const tool = getTool(SLUG);
  if (!tool) notFound();
  return (
    <ToolShell tool={tool}>
      <PasteCleaner />
    </ToolShell>
  );
}
