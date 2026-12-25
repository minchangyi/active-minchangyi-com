'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import { Board, Switcher, type Row } from './Board';
import type { Show } from './Chart';
import { ChartView, FearChecklist, Headline, Plan, Recent, Scores, Sizer, Stage, Track } from './Detail';
import { Market } from './Market';
import {
  STRATEGIES, analyze, findSignals, indicators, makeCall, readDollar, readIndex, readTenYear, readVix, resample, toBars,
  type Bar, type CallKind, type Frame, type MacroRead, type RawBar, type StrategyId,
} from './signals';
import type { Index, Prefs, Quote } from './types';
import { CALLS, Card, Pick, TONES } from './ui';

/** Written by .github/workflows/market-signals.yml. Works while the repo is public. */
const DATA = 'https://raw.githubusercontent.com/minchangyi/active-minchangyi-com/market-data';
const REFRESH_MS = 10 * 60 * 1000; // prices are collected every 2 hours

const START: Prefs = {
  id: 'goog', strategy: 'contrarian', frame: 'day', range: 120, mood: 'nasdaq', account: '10000', risk: '1',
  show: { averages: true, bands: true, signals: true, levels: true, log: false },
};
const FRAMES: [Frame, string][] = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']];
const RANGES: [number, string][] = [[60, '60'], [120, '120'], [250, '250'], [500, '500'], [0, 'All']];
const TOGGLES: [keyof Show, string][] = [
  ['averages', 'Averages'], ['bands', 'Bollinger'], ['signals', 'Signals'], ['levels', 'Price levels'], ['log', 'Log scale'],
];
const FILTERS = [
  ['all', 'All', null],
  ['buy', 'Buy', ['buy', 'leanBuy']],
  ['sell', 'Sell', ['sell']],
  ['wait', 'Wait', ['wait']],
  ['avoid', 'Avoid', ['avoid']],
] as const satisfies readonly (readonly [string, string, readonly CallKind[] | null])[];
const TABS = [['plan', 'Prices and size'], ['why', 'Why this call'], ['record', 'Track record']] as const;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${DATA}/${path}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * Daily bars by symbol. Each history is downloaded once; after that the few recent bars
 * in index.json are added on, so refreshing is quick on a phone.
 */
function useSeries(ids: string, index: Index | null) {
  const [base, setBase] = useState<Record<string, Bar[]>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const asked = useRef(new Set<string>());
  const load = useCallback((id: string) => {
    asked.current.add(id);
    getJson<{ bars: RawBar[] }>(`s/${id}.json`).then(
      (j) => {
        setBase((s) => ({ ...s, [id]: toBars(j.bars) }));
        setFailed((f) => ({ ...f, [id]: false }));
      },
      () => {
        asked.current.delete(id); // tried again on the next refresh
        setFailed((f) => ({ ...f, [id]: true }));
      },
    );
  }, []);
  useEffect(() => {
    if (!index) return;
    for (const id of ids.split(',')) if (!asked.current.has(id)) load(id);
  }, [ids, index, load]);

  const series = useMemo(() => {
    const out: Record<string, Bar[]> = {};
    const quotes = new Map([...(index?.watch ?? []), ...(index?.indices ?? [])].map((q) => [q.id, q]));
    for (const [id, bars] of Object.entries(base)) {
      const tail = quotes.get(id)?.tail;
      const joins = tail?.length && bars.some((b) => b.d === tail[0][0]);
      out[id] = joins ? [...bars.filter((b) => b.d < tail[0][0]), ...toBars(tail)] : bars;
    }
    return out;
  }, [base, index]);
  return { series, failed };
}

function ago(iso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} hour${h === 1 ? '' : 's'} ago` : `${Math.round(h / 24)} days ago`;
}

export function MarketSignals() {
  const [prefs, setPrefs, { loaded }] = useLocalStorage<Prefs>('market-signals', START);
  const set = (p: Partial<Prefs>) => { setPrefs((old) => ({ ...old, ...p })); };
  const [index, setIndex] = useState<Index | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [back, setBack] = useState(0); // how many bars the chart is scrolled into the past
  const [filter, setFilter] = useState<string>('all');
  const [tab, setTab] = useState<string>('plan');
  const detail = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      setIndex(await getJson<Index>('index.json'));
      setError(false);
    } catch {
      setError(true);
    }
    setNow(Date.now());
    setBusy(false);
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
    const wake = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); };
  }, [refresh]);

  const ids = index ? [...new Set([...index.watch.map((w) => w.id), prefs.mood])].join() : '';
  const { series, failed } = useSeries(ids, index);

  const macro = useMemo(() => {
    if (!index) return [];
    const by = (id: string) => index.macro.find((m) => m.id === id);
    const out: { q: Quote; value: string; read: MacroRead }[] = [];
    const [vix, dxy, ten] = [by('vix'), by('dxy'), by('us10y')];
    if (vix) out.push({ q: vix, value: vix.price.toFixed(2), read: readVix(vix.price) });
    if (dxy) out.push({ q: dxy, value: dxy.price.toFixed(2), read: readDollar(dxy.price) });
    if (ten) out.push({ q: ten, value: `${ten.price.toFixed(2)}%`, read: readTenYear(ten.price) });
    return out;
  }, [index]);

  const rows = useMemo<Row[]>(() => {
    if (!index) return [];
    const krw = index.macro.find((m) => m.id === 'usdkrw')?.price;
    const capOf = (q: Quote) => {
      const rate = q.currency === 'KRW' ? krw : 1;
      return q.shares && rate ? (q.shares * 1e9 * q.price) / rate : null;
    };
    const homes = new Map([...index.indices, ...index.watch].map((q) => [q.id, q]));
    const list = index.watch.map((quote): Row & { calls: { id: StrategyId; kind: CallKind }[] } => {
      const bars = series[quote.id];
      if (!bars || bars.length < 20) return { quote, cap: capOf(quote), a: null, clash: false, calls: [], days: bars?.length };
      const home = homes.get(quote.home ?? '');
      const reads = [...macro.map((m) => m.read), ...(home?.ma100 ? [readIndex(home.name, home.price, home.ma100)] : [])];
      const a = analyze(bars, prefs.strategy, reads);
      const calls = STRATEGIES.filter((s) => s.id !== prefs.strategy).map((s) => ({
        id: s.id, kind: makeCall(bars, findSignals(bars, a.ind, s.id), a.caution, a.card.total).kind,
      }));
      const against = a.call.kind === 'buy' || a.call.kind === 'leanBuy' ? 'sell' : a.call.kind === 'sell' || a.call.kind === 'avoid' ? 'buy' : '';
      return { quote, cap: capOf(quote), a, clash: calls.some((c) => c.kind === against), calls };
    });
    // Biggest first. Indexes and funds have no market cap, so they follow in file order.
    return list.sort((x, y) => (y.cap ?? 0) - (x.cap ?? 0));
  }, [index, series, macro, prefs.strategy]);

  const row = rows.find((r) => r.quote.id === prefs.id) ?? rows[0];
  const a = row?.a ?? null;
  const chart = useMemo(() => {
    if (!a) return null;
    if (prefs.frame === 'day') return a;
    const bars = resample(a.bars, prefs.frame);
    const ind = indicators(bars);
    return { bars, ind, signals: findSignals(bars, ind, prefs.strategy) };
  }, [a, prefs.frame, prefs.strategy]);

  if (!loaded || (!index && !error)) return <p className="text-muted">Loading prices…</p>;
  if (!index) {
    return (
      <div className="card">
        <p>Couldn&rsquo;t load prices. Check your connection, then try again.</p>
        <button type="button" className="btn btn-primary mt-4" onClick={refresh} disabled={busy}>Try again</button>
      </div>
    );
  }
  if (!row) return <p className="text-muted">The watchlist is empty. Add a symbol in market/config.json.</p>;

  const { quote } = row;
  const strategy = STRATEGIES.find((s) => s.id === prefs.strategy)!;
  const weekend = [0, 6].includes(new Date(now).getDay());
  const stale = now - Date.parse(index.generated) > (weekend ? 9 : 5) * 36e5;
  const kinds = (id: string) => FILTERS.find((f) => f[0] === id)?.[2] as readonly CallKind[] | null | undefined;
  const within = (id: string) => rows.filter((r) => !kinds(id) || (r.a && kinds(id)!.includes(r.a.call.kind)));
  const shown = within(filter);
  const judged = rows.filter((r) => r.a?.record);
  const beat = judged.filter((r) => r.a!.record!.rule.total > r.a!.record!.hold.total).length;
  const others = (row as Row & { calls: { id: StrategyId; kind: CallKind }[] }).calls;

  const pick = (id: string) => { set({ id }); setBack(0); };
  const open = (id: string) => {
    pick(id);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    detail.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">Prices from {ago(index.generated, now)}</p>
        <button type="button" className="btn btn-ghost shrink-0" onClick={refresh} disabled={busy}>
          {busy ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {(stale || error || index.failed.length > 0) && (
        <p role="status" className={`rounded-lg px-4 py-3 text-sm ${TONES.bad}`}>
          {error
            ? 'Couldn’t reach the price file just now, so these are the last prices loaded.'
            : stale
              ? 'These prices are old. The collector may have stopped: check GitHub, Actions, Market signals.'
              : `Couldn’t update ${index.failed.join(', ')} last time, so those prices are older.`}
        </p>
      )}

      <section aria-label="Rule" className="space-y-2">
        <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:gap-2" role="group" aria-label="Rule used for every call">
          {STRATEGIES.map((s) => (
            <span key={s.id} className="shrink-0"><Pick on={s.id === prefs.strategy} onClick={() => set({ strategy: s.id })}>{s.name}</Pick></span>
          ))}
        </div>
        {judged.length > 0 && rows.every((r) => r.a || r.days) && (
          <p className="text-sm text-muted">
            <span className="font-medium text-ink">Beat just holding on {beat} of {judged.length}</span> over the past ten years or so.
          </p>
        )}
        <details className="text-sm text-muted">
          <summary className="cursor-pointer hover:text-ink">How this rule decides</summary>
          <p className="mt-2"><span className="font-medium text-ink">Buy:</span> {strategy.buy}</p>
          <p className="mt-1"><span className="font-medium text-ink">Sell:</span> {strategy.sell}</p>
          <p className="mt-1">
            A call says Buy or Sell for 3 trading days after the rule fires. Otherwise the score and trend decide: Leaning buy at 60
            or more, Avoid under 40 or with 3 trend warnings, and Wait in between. On Avoid, the buy price is only where to look again.
            Bars are days here.
          </p>
        </details>
      </section>

      <div className="flex gap-1.5 sm:gap-2 [&_button]:px-2.5 sm:[&_button]:px-3" role="group" aria-label="Show">
        {FILTERS.map(([id, name]) => (
          <span key={id} className="shrink-0">
            <Pick on={filter === id} onClick={() => setFilter(id)}>{name} <span className="tabular-nums">{within(id).length}</span></Pick>
          </span>
        ))}
      </div>
      {shown.length ? <Board rows={shown} selected={quote.id} onPick={open} /> : (
        <p className="card text-sm text-muted">Nothing is marked {FILTERS.find((f) => f[0] === filter)![1].toLowerCase()} under this rule right now.</p>
      )}

      <div ref={detail} className="space-y-4 pt-4">
        <Switcher rows={rows} selected={quote.id} onPick={pick} />
        {!a || !chart ? (
          <div className="card text-muted">
            {row.days ? `${quote.name} has only traded for ${row.days} days, which is too few to work anything out.`
              : failed[quote.id] ? 'Couldn’t load the price history for this one. Press Refresh to try again.' : 'Loading price history…'}
          </div>
        ) : (
          <>
            <Headline quote={quote} a={a} strategyName={strategy.name} others={others} />

            <Card title="Chart" aside={strategy.name}>
              <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2">
                <div className="flex gap-1.5" role="group" aria-label="Bar size">
                  {FRAMES.map(([f, name]) => (
                    <Pick key={f} on={f === prefs.frame} onClick={() => { set({ frame: f }); setBack(0); }}>{name}</Pick>
                  ))}
                </div>
                <div className="flex gap-1.5" role="group" aria-label="Bars shown">
                  {RANGES.map(([n, name]) => (
                    <Pick key={n} on={n === prefs.range} onClick={() => { set({ range: n }); setBack(0); }}>{name}</Pick>
                  ))}
                </div>
              </div>
              <ChartView a={chart} levels={a.levels} prefs={prefs} back={back} setBack={setBack} currency={quote.currency} name={quote.name} />
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-muted hover:text-ink">Chart options</summary>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Show on chart">
                  {TOGGLES.map(([k, name]) => (
                    <Pick key={k} on={prefs.show[k]} onClick={() => set({ show: { ...prefs.show, [k]: !prefs.show[k] } })}>{name}</Pick>
                  ))}
                </div>
              </details>
            </Card>

            <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="More about this symbol">
              {TABS.map(([id, name]) => <span key={id} className="shrink-0"><Pick on={tab === id} onClick={() => setTab(id)}>{name}</Pick></span>)}
            </div>
            {tab === 'plan' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Plan a={a} price={quote.price} cur={quote.currency} />
                {quote.kind === 'index' ? (
                  <Card title="Position size"><p className="text-sm text-muted">You can&rsquo;t buy an index itself, only a fund that follows it. For the S&amp;P 500 that could be SPY, for example, which has its own price.</p></Card>
                ) : <Sizer key={`${quote.id}-${prefs.strategy}`} a={a} cur={quote.currency} usdkrw={index.macro.find((m) => m.id === 'usdkrw')?.price ?? null}
                  fractional={quote.home === 'btc'} account={prefs.account} risk={prefs.risk} set={set} />}
              </div>
            )}
            {tab === 'why' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Scores a={a} />
                <Stage a={a} />
                {prefs.strategy === 'contrarian' && <FearChecklist a={a} />}
              </div>
            )}
            {tab === 'record' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Track a={a} name={quote.name} strategyName={strategy.name} />
                <Recent a={a} cur={quote.currency} strategyName={strategy.name} />
              </div>
            )}
          </>
        )}
      </div>

      <div className="space-y-4 pt-4">
        <Market index={index} macro={macro} moodId={prefs.mood} moodBars={series[prefs.mood]} moodFailed={!!failed[prefs.mood]} onMood={(mood) => set({ mood })} />
      </div>

      <p className="text-xs leading-relaxed text-muted">
        These are fixed rules applied to past prices, not advice, and they know nothing about earnings or news. Prices are
        from Yahoo Finance&rsquo;s free feed and can be delayed or wrong, so check your broker before acting. Crypto fear and
        greed reading by alternative.me.
      </p>
    </div>
  );
}
