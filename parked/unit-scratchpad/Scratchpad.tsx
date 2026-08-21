'use client';

import { useMemo, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import { EXAMPLES, format, parse } from './convert';

export function Scratchpad() {
  // Remembers whatever you last typed, so reopening the tab picks up where
  // you left off. Stored in your own browser only.
  const [input, setInput] = useLocalStorage('unit-scratchpad:input', '');
  const [copied, setCopied] = useState<string | null>(null);

  const parsed = useMemo(() => parse(input), [input]);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1200);
    } catch {
      // Clipboard blocked — not worth an error message.
    }
  }

  return (
    <div>
      <label htmlFor="amount" className="sr-only">
        Amount and unit
      </label>
      <input
        id="amount"
        autoFocus
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="180 lb"
        className="input-field text-lg"
        autoComplete="off"
        spellCheck={false}
      />

      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            onClick={() => setInput(example)}
            className="btn btn-ghost !py-1 text-xs text-muted"
          >
            {example}
          </button>
        ))}
      </div>

      {!parsed.ok && parsed.reason && (
        <p className="mt-6 text-sm text-muted">{parsed.reason}</p>
      )}

      {parsed.ok && (
        <>
          <p className="mt-8 text-sm text-muted">
            {format(parsed.amount)} {parsed.from.label} is
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {parsed.results.map((r) => {
              const text = `${format(r.value)} ${r.label}`;
              return (
                <li key={r.label}>
                  <button
                    onClick={() => copy(text)}
                    className="card flex w-full items-baseline justify-between text-left hover:border-accent"
                    title="Click to copy"
                  >
                    <span className="font-medium tabular-nums">{format(r.value)}</span>
                    <span className="text-sm text-muted">
                      {copied === text ? 'copied' : r.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
