'use client';

import { useMemo, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import {
  clean,
  countHidden,
  DEFAULT_ENABLED,
  FIXES,
  reveal,
  SAMPLE,
  type FixId,
} from './clean';

export function PasteCleaner() {
  // The switches are remembered; the text is not. Whatever you paste in here
  // is usually the one thing you would not want left lying around.
  const [enabled, setEnabled] = useLocalStorage<Record<string, boolean>>(
    'paste-cleaner:fixes',
    DEFAULT_ENABLED,
  );
  const [input, setInput] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => clean(input, enabled), [input, enabled]);
  const hidden = useMemo(() => countHidden(input), [input]);
  const segments = useMemo(() => (showHidden ? reveal(input) : []), [showHidden, input]);

  function toggle(id: FixId) {
    setEnabled((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard blocked — not worth an error message.
    }
  }

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="dirty" className="text-sm font-medium">
              Paste here
            </label>
            <div className="flex items-center gap-3 text-xs text-muted">
              <button onClick={() => setInput(SAMPLE)} className="hover:text-ink">
                sample
              </button>
              <button
                onClick={() => setInput('')}
                className="hover:text-ink"
                disabled={input === ''}
              >
                clear
              </button>
            </div>
          </div>
          <textarea
            id="dirty"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Whatever came out of Word, a PDF, or an email."
            rows={14}
            className="input-field mt-2 font-mono text-sm"
            spellCheck={false}
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">Clean</span>
            <button
              onClick={copy}
              className="btn btn-primary !py-1 text-xs"
              disabled={result.output === ''}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <textarea
            readOnly
            value={result.output}
            rows={14}
            placeholder="The tidied version shows up here."
            className="input-field mt-2 font-mono text-sm"
            spellCheck={false}
          />
        </div>
      </div>

      {input !== '' && (
        <p className="mt-4 text-sm text-muted">
          {result.total === 0
            ? 'Nothing to fix — that text was already clean.'
            : `${result.total} ${result.total === 1 ? 'fix' : 'fixes'} applied.`}
          {hidden > 0 && (
            <>
              {' '}
              <span className="text-ink">
                {hidden} invisible {hidden === 1 ? 'character' : 'characters'} in what you
                pasted.
              </span>{' '}
              <button onClick={() => setShowHidden((v) => !v)} className="underline hover:text-ink">
                {showHidden ? 'hide them' : 'show me where'}
              </button>
            </>
          )}
        </p>
      )}

      {showHidden && hidden > 0 && (
        <div className="card mt-3 overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm">
          {segments.map((seg, i) =>
            seg.label ? (
              <span
                key={i}
                className="mx-0.5 rounded bg-accent px-1 py-0.5 align-middle text-[10px] font-semibold text-white"
                title={seg.label}
              >
                {seg.label}
              </span>
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          )}
        </div>
      )}

      <h2 className="mt-10 text-sm font-medium">What it fixes</h2>
      <p className="mt-1 text-sm text-muted">
        Everything that repairs damage is on. Everything that is a matter of taste is off —
        an em dash is usually there on purpose.
      </p>

      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {FIXES.map((fix) => {
          const count = result.counts[fix.id] ?? 0;
          return (
            <li key={fix.id}>
              <label className="card flex cursor-pointer items-start gap-3 hover:border-accent">
                <input
                  type="checkbox"
                  checked={enabled[fix.id] ?? false}
                  onChange={() => toggle(fix.id)}
                  className="mt-1 h-4 w-4 shrink-0 accent-accent"
                />
                <span className="min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">{fix.label}</span>
                    {count > 0 && (
                      <span className="shrink-0 text-xs tabular-nums text-accent">{count}</span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{fix.hint}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
