/**
 * ===========================================
 *  TEMPLATE: copy this folder to add a tool
 * ===========================================
 *
 * A tool page is always these three pieces:
 *   page.tsx        — this file. Wires the registry entry to the UI.
 *   <Name>.tsx      — the interactive part ('use client' at the top).
 *   <logic>.ts      — plain functions, no React. Optional but keeps things tidy.
 */

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolShell } from '@/components/ToolShell';
import { getTool, toolMetadata } from '@/lib/tools';
import { Scratchpad } from './Scratchpad';

// Change this one line when you copy the folder.
const SLUG = 'unit-scratchpad';

export const metadata: Metadata = toolMetadata(SLUG);

export default function Page() {
  const tool = getTool(SLUG);
  if (!tool) notFound();
  return (
    <ToolShell tool={tool}>
      <Scratchpad />
    </ToolShell>
  );
}
