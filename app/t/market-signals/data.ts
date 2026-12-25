'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RECORD_VERSION, toBars, type Bar, type RawBar, type Records } from './signals';
import type { Brief, Index } from './types';

/** Works while the repo is public. */
const REPO = 'https://raw.githubusercontent.com/minchangyi/active-minchangyi-com';
/** The news summary has its own branch (market/brief.mjs). The rest is written by .github/workflows/market-signals.yml. */
const at = (path: string) => `${REPO}/${path === 'brief.json' ? 'market-brief' : 'market-data'}/${path}`;
const STORE = 'market-signals-v1';

/** The copy kept in this browser from last time, if there is one. */
async function kept<T>(path: string): Promise<T | null> {
  try {
    const hit = await (await caches.open(STORE)).match(at(path));
    return hit ? ((await hit.json()) as T) : null;
  } catch {
    return null; // private browsing, or storage is blocked
  }
}

async function fresh<T>(path: string): Promise<T> {
  const res = await fetch(at(path), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const copy = res.clone();
  const json = (await res.json()) as T;
  try {
    await (await caches.open(STORE)).put(at(path), copy);
  } catch {}
  return json;
}

/** Latest prices. Shows the kept copy at once, then swaps in new ones when they arrive. */
export function useIndex(everyMs: number) {
  const [index, setIndex] = useState<Index | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'offline'>('loading');
  const current = useRef<string>('');

  /** Resolves to true when the prices are newer than the ones on screen. */
  const refresh = useCallback(async () => {
    setState('loading');
    try {
      const next = await fresh<Index>('index.json');
      // A CDN copy can briefly be older than what we have.
      const newer = next.generated > current.current;
      if (newer) {
        current.current = next.generated;
        setIndex(next);
      }
      setState('ready');
      return newer;
    } catch {
      setState('offline');
      return false;
    }
  }, []);

  useEffect(() => {
    kept<Index>('index.json').then((old) => {
      if (old && !current.current) {
        current.current = old.generated;
        setIndex(old);
      }
    });
    refresh();
    const wake = () => { if (!document.hidden) refresh(); };
    const t = setInterval(wake, everyMs);
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); };
  }, [refresh, everyMs]);

  return { index, state, refresh };
}

/** The day's news summary. Asked for again whenever new prices arrive. */
export function useBrief(generated: string): Brief | null {
  const [brief, setBrief] = useState<Brief | null>(null);
  useEffect(() => {
    let gone = false;
    (async () => {
      const old = await kept<Brief>('brief.json');
      if (!gone && old) setBrief((now) => now ?? old);
      try {
        const next = await fresh<Brief>('brief.json');
        if (!gone) setBrief(next);
      } catch {}
    })();
    return () => { gone = true; };
  }, [generated]);
  return brief;
}

/** Each rule's track record. Rebuilt once a day, so the kept copy is used until the day or the list changes. */
export function useRecords(index: Index | null): Records | null {
  const [records, setRecords] = useState<Records | null>(null);
  const day = index?.generated.slice(0, 10);
  const ids = index?.watch.map((w) => w.id).join() ?? '';
  useEffect(() => {
    if (!day) return;
    let gone = false;
    (async () => {
      const right = (r: Records | null): r is Records => r?.version === RECORD_VERSION;
      const old = await kept<Records>('records.json');
      if (!gone && right(old)) setRecords(old);
      if (right(old) && ids.split(',').every((id) => old.made[id] === day)) return;
      try {
        const next = await fresh<Records>('records.json');
        if (!gone && right(next)) setRecords(next);
      } catch {}
    })();
    return () => { gone = true; };
  }, [day, ids]);
  return records;
}

/** Recent bars can be added to a history if they overlap it at the same price (no gap, no split). */
function fits(bars: Bar[], tail: RawBar[] | undefined): boolean {
  if (!tail?.length) return true;
  const same = bars.find((b) => b.d === tail[0][0]);
  return !!same && Math.abs(same.c / tail[0][4] - 1) < 0.02;
}

/**
 * Daily bars by symbol. Each ten-year history is downloaded once and kept in the browser.
 * After that the last few bars inside index.json bring it up to date.
 */
export function useSeries(ids: string, index: Index | null) {
  const [base, setBase] = useState<Record<string, Bar[]>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [tries, setTries] = useState(0);
  const retry = useCallback(() => setTries((n) => n + 1), []);
  const held = useRef<Record<string, Bar[]>>({});
  const asked = useRef<Record<string, string>>({});
  const joined = useRef(new Map<string, { bars: Bar[]; tail: RawBar[]; out: Bar[] }>());

  const tails = useRef(new Map<string, RawBar[]>());
  if (index) tails.current = new Map([...index.indices, ...index.watch].map((q) => [q.id, q.tail]));

  useEffect(() => {
    if (!index) return;
    const need = ids.split(',').filter((id) => {
      const have = held.current[id];
      return asked.current[id] !== index.generated && (!have || !fits(have, tails.current.get(id)));
    });
    if (!need.length) return;
    for (const id of need) asked.current[id] = index.generated;
    const add = (found: [string, Bar[]][]) => {
      if (!found.length) return;
      const more = Object.fromEntries(found);
      Object.assign(held.current, more);
      setBase((s) => ({ ...s, ...more }));
    };
    (async () => {
      const old = await Promise.all(need.map(async (id) => [id, await kept<{ bars: RawBar[] }>(`s/${id}.json`)] as const));
      const good: [string, Bar[]][] = [];
      const missing: string[] = [];
      for (const [id, j] of old) {
        const bars = j && toBars(j.bars);
        if (bars && fits(bars, tails.current.get(id))) good.push([id, bars]);
        else missing.push(id);
      }
      add(good);
      for (const id of missing) {
        fresh<{ bars: RawBar[] }>(`s/${id}.json`).then(
          (j) => { add([[id, toBars(j.bars)]]); setFailed((f) => (f[id] ? { ...f, [id]: false } : f)); },
          () => { delete asked.current[id]; setFailed((f) => ({ ...f, [id]: true })); },
        );
      }
    })();
  }, [ids, index, tries]);

  // Returns the same array until that symbol's prices really change, so its analysis can be reused.
  const barsOf = useCallback((id: string): Bar[] | undefined => {
    const bars = base[id];
    if (!bars) return undefined;
    const tail = tails.current.get(id);
    if (!tail?.length || !fits(bars, tail)) return bars;
    const before = joined.current.get(id);
    if (before && before.bars === bars && JSON.stringify(before.tail) === JSON.stringify(tail)) return before.out;
    const out = [...bars.filter((b) => b.d < tail[0][0]), ...toBars(tail)];
    joined.current.set(id, { bars, tail, out });
    return out;
    // `index` is what changes the tails
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, index]);

  return { barsOf, failed, retry };
}
