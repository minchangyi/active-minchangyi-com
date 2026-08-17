import Link from 'next/link';
import type { Tool } from '@/lib/tools';

/**
 * The frame every tool page sits inside: back link, title, description,
 * then whatever the tool itself renders.
 *
 * Using this on every tool page is what makes the site feel like one site
 * instead of a pile of unrelated pages.
 */
export function ToolShell({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-page px-5 py-10">
      <Link href="/" className="text-sm text-muted hover:text-ink">
        ← All tools
      </Link>

      <div className="mt-6 flex items-start gap-4">
        <span aria-hidden className="text-3xl leading-none">
          {tool.icon}
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{tool.name}</h1>
          <p className="mt-1 max-w-2xl text-muted">{tool.description}</p>
        </div>
      </div>

      <div className="mt-8">{children}</div>
    </main>
  );
}
