'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toolHref, type Tool } from '@/lib/tools';

/**
 * The homepage grid, with a filter box. Reads whatever is in the registry —
 * you never edit this file to add a tool.
 */
export function ToolGrid({ tools }: { tools: Tool[] }) {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tools;
    return tools.filter((t) =>
      [t.name, t.tagline, t.category, ...t.keywords].join(' ').toLowerCase().includes(q)
    );
  }, [tools, query]);

  const categories = useMemo(() => {
    const order: string[] = [];
    for (const t of matches) if (!order.includes(t.category)) order.push(t.category);
    return order;
  }, [matches]);

  // A search box over two cards is noise. It comes back on its own once
  // there are enough tools to be worth filtering.
  const showFilter = tools.length >= 4;

  return (
    <div>
      {showFilter && (
        <>
          <label className="sr-only" htmlFor="tool-filter">
            Filter tools
          </label>
          <input
            id="tool-filter"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tools…"
            className="input-field max-w-sm"
          />
        </>
      )}

      {matches.length === 0 && (
        <p className="mt-8 text-muted">Nothing matches “{query}”.</p>
      )}

      {categories.map((category) => (
        <section key={category} className="mt-10">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
            {category}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matches
              .filter((t) => t.category === category)
              .map((tool) => (
                <ToolCard key={tool.slug} tool={tool} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function ToolCard({ tool }: { tool: Tool }) {
  const planned = tool.status === 'planned';

  const body = (
    <>
      <div className="flex items-center justify-between">
        <span aria-hidden className="text-2xl">
          {tool.icon}
        </span>
        {tool.status !== 'live' && (
          <span className="rounded-full border border-line px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted">
            {tool.status === 'beta' ? 'Beta' : 'Planned'}
          </span>
        )}
      </div>
      <h3 className="mt-3 font-medium">{tool.name}</h3>
      <p className="mt-1 text-sm text-muted">{tool.tagline}</p>
    </>
  );

  if (planned) {
    return (
      <div className="card opacity-55" aria-disabled="true">
        {body}
      </div>
    );
  }

  return (
    <Link href={toolHref(tool)} className="card block hover:border-accent">
      {body}
    </Link>
  );
}
