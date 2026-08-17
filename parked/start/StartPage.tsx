'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSyncedState } from '@/lib/sync';
import { KEYS, newId, formatDate, type Decision, type FocusItem } from '@/lib/data';
import { ALL_LINKS, LINK_GROUPS } from './links';

type FocusState = { weekOf: string; items: FocusItem[] };

export function StartPage() {
  return (
    <div className="space-y-10">
      <Launcher />
      <div className="grid gap-8 lg:grid-cols-2">
        <ThisWeek />
        <LookBack />
      </div>
      <AllLinks />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Search box — type two letters, hit enter, you're there
// ---------------------------------------------------------------------------

function Launcher() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ALL_LINKS.filter(
      (l) => l.keys?.startsWith(q) || l.label.toLowerCase().includes(q)
    )
      // An exact shortcut match should always win.
      .sort((a, b) => Number(b.keys === q) - Number(a.keys === q))
      .slice(0, 6);
  }, [query]);

  useEffect(() => setCursor(0), [query]);

  // "/" refocuses the box from anywhere on the page.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function go(url: string) {
    if (url.startsWith('/')) router.push(url);
    else window.location.href = url;
  }

  return (
    <div>
      <input
        ref={inputRef}
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, matches.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, 0));
          } else if (e.key === 'Enter' && matches[cursor]) {
            go(matches[cursor].url);
          } else if (e.key === 'Escape') {
            setQuery('');
          }
        }}
        placeholder="Go to…  (press / from anywhere)"
        className="input-field text-lg"
        autoComplete="off"
        spellCheck={false}
      />

      {matches.length > 0 && (
        <ul className="mt-2 overflow-hidden rounded-lg border border-line">
          {matches.map((m, i) => (
            <li key={m.url}>
              <button
                onMouseEnter={() => setCursor(i)}
                onClick={() => go(m.url)}
                className={`flex w-full items-baseline justify-between px-4 py-2 text-left text-sm ${
                  i === cursor ? 'bg-accent text-white' : ''
                }`}
              >
                <span>{m.label}</span>
                <span className={i === cursor ? 'text-white/70' : 'text-muted'}>
                  {m.keys ?? m.group}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// This week's short list
// ---------------------------------------------------------------------------

/** Monday of the current week, as a plain YYYY-MM-DD string. */
function weekKey(d = new Date()): string {
  const monday = new Date(d);
  const offset = (d.getDay() + 6) % 7; // Sunday = 6
  monday.setDate(d.getDate() - offset);
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().slice(0, 10);
}

function ThisWeek() {
  const [focus, setFocus, sync] = useSyncedState<FocusState>(KEYS.weekFocus, {
    weekOf: '',
    items: [],
  });
  const [text, setText] = useState('');
  const [today, setToday] = useState('');

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })
    );
  }, []);

  // A new week starts empty, but last week's unfinished items carry over —
  // if it mattered enough to write down twice, it should still be visible.
  useEffect(() => {
    if (!sync.loaded) return;
    const current = weekKey();
    if (focus.weekOf !== current) {
      setFocus({
        weekOf: current,
        items: focus.items.filter((i) => !i.done),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync.loaded, focus.weekOf]);

  function add() {
    if (!text.trim()) return;
    setFocus((f) => ({
      weekOf: weekKey(),
      items: [...f.items, { id: newId(), text: text.trim(), done: false }],
    }));
    setText('');
  }

  return (
    <section>
      <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
        {today || 'This week'}
      </h2>

      <ul className="mt-4 space-y-1">
        {focus.items.map((item) => (
          <li key={item.id} className="group flex items-center gap-2">
            <input
              type="checkbox"
              checked={item.done}
              onChange={() =>
                setFocus((f) => ({
                  ...f,
                  items: f.items.map((i) =>
                    i.id === item.id ? { ...i, done: !i.done } : i
                  ),
                }))
              }
              className="h-4 w-4 accent-current"
            />
            <span className={item.done ? 'text-muted line-through' : ''}>{item.text}</span>
            <button
              onClick={() =>
                setFocus((f) => ({ ...f, items: f.items.filter((i) => i.id !== item.id) }))
              }
              className="ml-auto text-xs text-muted opacity-0 transition group-hover:opacity-100"
              aria-label={`Remove ${item.text}`}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="+ what matters this week"
        className="input-field mt-3 !py-2 text-sm"
      />
    </section>
  );
}

// ---------------------------------------------------------------------------
// One old decision, so the log actually gets reread
// ---------------------------------------------------------------------------

function LookBack() {
  const [decisions, , sync] = useSyncedState<Decision[]>(KEYS.decisions, []);
  const [pick, setPick] = useState<Decision | null>(null);

  useEffect(() => {
    if (!sync.loaded || decisions.length === 0) {
      setPick(null);
      return;
    }
    // Same one all day, a different one tomorrow.
    const day = Math.floor(Date.now() / 86400000);
    setPick(decisions[day % decisions.length]);
  }, [decisions, sync.loaded]);

  return (
    <section>
      <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
        Looking back
      </h2>

      {!pick ? (
        <p className="mt-4 text-sm text-muted">
          Nothing in the decision log yet.{' '}
          <a href="/t/decisions/" className="underline hover:text-ink">
            Record one
          </a>
          .
        </p>
      ) : (
        <div className="card mt-4">
          <p className="text-xs text-muted">{formatDate(pick.createdAt)}</p>
          <p className="mt-1 font-medium">{pick.title}</p>
          <p className="mt-2 text-sm text-muted">{pick.because}</p>
          <p className="mt-3 text-sm">
            <span className="text-xs uppercase tracking-wide text-muted">Expected: </span>
            {pick.expecting}
          </p>
          {pick.outcome && (
            <p className="mt-2 text-sm">
              <span className="text-xs uppercase tracking-wide text-muted">Actually: </span>
              {pick.outcome}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// The full link board
// ---------------------------------------------------------------------------

function AllLinks() {
  return (
    <section className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
      {LINK_GROUPS.map((group) => (
        <div key={group.name}>
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
            {group.name}
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {group.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} className="hover:text-accent hover:underline">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
