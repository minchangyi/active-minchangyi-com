'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import { BottomBar, List, Today, TopStrip, type Row, groupOf, isDone } from './Board';
import { useIndex, useRecords, useSeries } from './data';
import { ChartCard, FearChecklist, Headline, Plan, Recent, RuleTable, Scores, Sizer, Stage, Track } from './Detail';
import { Market } from './Market';
import { MarketRead } from './MarketRead';
import { NewsCard } from './News';
import {
  STRATEGIES, analyze, findSignals, indicators, makeCall, readDollar, readIndex, readTenYear, readVix, resample,
  type Analysis, type Bar, type CallKind, type MacroRead,
} from './signals';
import type { Prefs, Quote } from './types';
import { Card, Segments, TONES } from './ui';

const REFRESH_MS = 10 * 60 * 1000; // prices are collected every 2 hours

const START: Prefs = {
  v: 4, id: 'aapl', strategy: 'weekly', frame: 'day', months: 6, mood: 'nasdaq', account: '10000', risk: '1',
  show: { averages: true, bands: true, signals: true, levels: true, log: false },
};
/** Fills in newer fields. Settings saved before the default rule last changed (an older `v`) move to it once, and so does a choice of a rule that's gone. */
const upgrade = (old: Prefs): Prefs => ({
  ...START, ...old, v: START.v, strategy: old.v === START.v && STRATEGIES.some((s) => s.id === old.strategy) ? old.strategy : START.strategy, show: { ...START.show, ...old.show },
});
type Filter = 'all' | 'buy' | 'sell' | 'hold' | 'wait' | 'avoid';
const FILTERS: { id: Filter; name: string; kinds: CallKind[] | null }[] = [
  { id: 'all', name: 'All', kinds: null },
  { id: 'buy', name: 'Buy', kinds: ['buy'] },
  { id: 'sell', name: 'Sell', kinds: ['sell'] },
  { id: 'hold', name: 'Hold', kinds: ['hold'] },
  { id: 'wait', name: 'Wait', kinds: ['wait'] },
  { id: 'avoid', name: 'Avoid', kinds: ['avoid'] },
];
type Tab = 'plan' | 'why' | 'record';

function ago(iso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 48 ? `${h} hr ${min % 60} min ago` : `${Math.round(h / 24)} days ago`;
}
const wide = () => window.matchMedia('(min-width: 1024px)').matches;

export function MarketSignals() {
  const [stored, setPrefs, { loaded }] = useLocalStorage<Prefs>('market-signals', START);
  const prefs = useMemo(() => upgrade(stored), [stored]);
  const set = useCallback((p: Partial<Prefs>) => setPrefs((old) => ({ ...upgrade(old), ...p })), [setPrefs]);

  const { index, state, refresh } = useIndex(REFRESH_MS);
  const [now, setNow] = useState(0);
  const [note, setNote] = useState('');
  const [section, setSection] = useState<'watch' | 'market'>('watch');
  const [reading, setReading] = useState(false); // phone: a symbol fills the screen
  const [filter, setFilter] = useState<Filter>('all');
  const [tab, setTab] = useState<Tab>('plan');
  const listScroll = useRef(0);
  const pane = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [index]);

  const ids = index ? [...new Set([...index.watch.map((w) => w.id), prefs.mood])].join() : '';
  const { barsOf, failed, retry } = useSeries(ids, index);
  const records = useRecords(index);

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

  // Working out one symbol is quick, but 23 at once isn't on a phone. Reuse whatever hasn't changed.
  const worked = useRef(new Map<string, { bars: Bar[]; key: string; a: Analysis; calls: Row['calls'] }>());
  const rows = useMemo<Row[]>(() => {
    if (!index) return [];
    const krw = index.macro.find((m) => m.id === 'usdkrw')?.price;
    const homes = new Map([...index.indices, ...index.watch].map((q) => [q.id, q]));
    const list = index.watch.map((quote): Row => {
      const rate = quote.currency === 'KRW' ? krw : 1;
      const cap = quote.shares && rate ? (quote.shares * 1e9 * quote.price) / rate : null;
      const bars = barsOf(quote.id);
      const record = records?.symbols[quote.id] ?? null;
      if (!bars || bars.length < 20) return { quote, cap, a: null, calls: [], record, days: bars?.length, failed: failed[quote.id] };
      const home = homes.get(quote.home ?? '');
      const reads = [...macro.map((m) => m.read), ...(home?.ma100 ? [readIndex(home.name, home.price, home.ma100)] : [])];
      const key = `${prefs.strategy} ${reads.map((r) => r.score.toFixed(2)).join()}`;
      const slot = `${quote.id} ${prefs.strategy}`;
      let done = worked.current.get(slot);
      if (!done || done.bars !== bars || done.key !== key) {
        const a = analyze(bars, prefs.strategy, reads);
        const calls = STRATEGIES.map((s) => ({
          id: s.id,
          kind: s.id === prefs.strategy ? a.call.kind : makeCall(bars, findSignals(bars, a.ind, s.id), s.id).kind,
        }));
        done = { bars, key, a, calls };
        worked.current.set(slot, done);
      }
      return { quote, cap, a: done.a, calls: done.calls, record };
    });
    // Indexes on top, then biggest first, then funds. Indexes and funds have no market cap, so they keep file order.
    return list.sort((x, y) => groupOf(x) - groupOf(y) || (y.cap ?? 0) - (x.cap ?? 0));
  }, [index, barsOf, failed, macro, records, prefs.strategy]);

  const row = rows.find((r) => r.quote.id === prefs.id) ?? rows[0];
  const a = row?.a ?? null;
  const chart = useMemo(() => {
    if (!a) return null;
    if (prefs.frame === 'day') return a;
    const bars = resample(a.bars, prefs.frame);
    const ind = indicators(bars);
    // These rules run on days and months, so their daily signals are placed on the wider bars, one of a kind per bar.
    if (!['weekly', 'dips', 'long'].includes(prefs.strategy)) return { bars, ind, signals: findSignals(bars, ind, prefs.strategy) };
    const seen = new Set<string>();
    const signals = a.signals
      .map((s) => ({ ...s, i: bars.findIndex((b) => b.d >= a.bars[s.i].d) }))
      .filter((s) => !seen.has(s.side + s.i) && seen.add(s.side + s.i));
    return { bars, ind, signals };
  }, [a, prefs.frame, prefs.strategy]);

  const shown = useMemo(() => {
    const kinds = FILTERS.find((f) => f.id === filter)!.kinds;
    return kinds ? rows.filter((r) => r.a && kinds.includes(r.a.call.kind)) : rows;
  }, [rows, filter]);

  // ---------------------------------------------------------------- moving around
  // The address ends in #symbol while one is open, so the phone's back button returns to the
  // list and a link to one symbol works.

  const open = useCallback((id: string) => {
    set({ id });
    setSection('watch');
    if (wide()) {
      window.history.replaceState(window.history.state, '', `#${id}`);
      return;
    }
    if (reading) window.history.replaceState(window.history.state, '', `#${id}`);
    else {
      listScroll.current = window.scrollY;
      window.history.pushState({ ...window.history.state, fromList: true }, '', `#${id}`);
      setReading(true);
    }
  }, [reading, set]);

  const close = useCallback(() => {
    if (window.history.state?.fromList) window.history.back();
    else {
      window.history.replaceState(window.history.state, '', window.location.pathname);
      setReading(false);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const follow = () => {
      const id = window.location.hash.slice(1);
      if (id) set({ id });
      setReading(!!id);
    };
    follow();
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, [loaded, set]);

  // A link to a symbol that's no longer on the list goes to the list.
  useEffect(() => {
    if (index && reading && !index.watch.some((w) => w.id === prefs.id)) close();
  }, [index, reading, prefs.id, close]);

  const was = useRef(false);
  useLayoutEffect(() => {
    if (was.current === reading || wide()) { was.current = reading; return; }
    was.current = reading;
    // Opening a symbol starts at its own bar, past the site header.
    window.scrollTo(0, reading ? Math.max(0, (pane.current?.getBoundingClientRect().top ?? 0) + window.scrollY) : listScroll.current);
    pane.current?.querySelector<HTMLElement>(reading ? '[data-symbol]' : '[aria-current="true"]')?.focus({ preventScroll: true });
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pane.current?.animate(
        [{ opacity: 0, transform: `translateX(${reading ? 24 : -24}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 180, easing: 'ease-out' },
      );
    }
  }, [reading]);

  // Left and right arrows step through the list, unless you're typing or on another control.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || section !== 'watch') return;
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!by || (e.target as HTMLElement).closest('input, textarea, select')) return;
      const list = shown.length ? shown : rows;
      const i = list.findIndex((r) => r.quote.id === row?.quote.id);
      const next = list[i < 0 ? 0 : i + by];
      if (next) { e.preventDefault(); open(next.quote.id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown, rows, row, open, section]);

  const onRefresh = async () => {
    const broken = Object.values(failed).some(Boolean);
    if (broken) retry();
    const newer = await refresh();
    setNote(newer ? 'New prices loaded' : broken ? 'Trying the missing ones again' : 'Already the latest');
    setTimeout(() => setNote(''), 2500);
  };

  const quiet = {
    long: 'Nothing has changed. This rule only decides at the end of each month.',
    weekly: 'No buys or sells today. The next step comes when the week ends.',
    dips: 'No buys or sells today. The next step comes on a small dip.',
  }[prefs.strategy as string] ?? 'No symbol is a buy or a sell under this rule today.';

  // ---------------------------------------------------------------- the page

  if (index && !row) return <p className="text-muted">The watchlist is empty. Add a symbol in market/config.json.</p>;
  if (!index && state === 'offline') {
    return (
      <div className="card">
        <p>Couldn&rsquo;t load prices. Check your connection, then try again.</p>
        <button type="button" className="btn btn-primary mt-4" onClick={refresh}>Try again</button>
      </div>
    );
  }

  const strategy = STRATEGIES.find((s) => s.id === prefs.strategy)!;
  const ready = rows.length > 0 && rows.every(isDone);
  const judged = rows.flatMap((r) => (r.record ? [r.record] : []));
  const beat = judged.filter(({ rules }) => rules[prefs.strategy].rule.yearly > rules[prefs.strategy].hold.yearly).length;
  const safer = judged.filter(({ rules }) => rules[prefs.strategy].rule.worst > rules[prefs.strategy].hold.worst).length;
  const weekend = [0, 6].includes(new Date(now).getDay());
  const stale = !!index && now > 0 && now - Date.parse(index.generated) > (weekend ? 9 : 5) * 36e5;
  const names = index?.failed.map((id) => [...index.watch, ...index.indices, ...index.macro].find((q) => q.id === id)?.name ?? id);
  const warning = !index ? '' : state === 'offline' ? 'Couldn’t reach the price file just now, so these are the last prices loaded.'
    : stale ? 'These prices are old. The collector may have stopped: check GitHub, Actions, Market signals.'
      : names?.length ? `Couldn’t update ${names.join(', ')} last time, so those prices are older.` : '';

  return (
    <div ref={pane}>
      <div className={`gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_28rem] ${reading ? 'hidden lg:grid' : 'grid'}`}>
        <header>
          <div className="flex items-center justify-between gap-3 lg:justify-start">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">Market Signals</h1>
              <p className="mt-0.5 text-sm tabular-nums text-muted" aria-live="polite">
                {note || (index && now ? `Prices from ${ago(index.generated, now)}` : 'Loading prices…')}
              </p>
            </div>
            <button type="button" onClick={onRefresh} disabled={state === 'loading'} aria-label="Check for new prices" title="Check for new prices"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line transition hover:border-ink/30 active:scale-95">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
                className={state === 'loading' ? 'animate-spin motion-reduce:animate-none' : ''}>
                <path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 4v7h-7" />
              </svg>
            </button>
          </div>
          <div className="mt-4 lg:max-w-xs">
            <Segments label="Section" value={section} onChange={setSection} items={[{ id: 'watch', name: 'Watchlist' }, { id: 'market', name: 'Market' }]} />
          </div>
        </header>
        {section === 'watch' && (
          <>
            <section aria-labelledby="ms-today" className="lg:order-last lg:col-span-2">
              <h2 id="ms-today" className="mb-2 font-semibold">Today&rsquo;s calls</h2>
              <Today rows={rows} ready={ready} quiet={quiet} onPick={open} />
            </section>
            <section aria-labelledby="ms-rule">
              <h2 id="ms-rule" className="mb-2 font-semibold">Rule behind the calls</h2>
              <Segments label="Rule" value={prefs.strategy} onChange={(s) => set({ strategy: s })} fit items={STRATEGIES.map((s) => ({ id: s.id, name: s.short }))} />
              <details className="group mt-2 text-sm text-muted">
                <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  {judged.length ? <><span className="font-medium text-ink">{strategy.name} beat holding on {beat} of {judged.length}, with a smaller worst drop on {safer}.</span> </> : `${strategy.name}. `}
                  <span className="whitespace-nowrap underline decoration-line underline-offset-4 group-hover:text-ink">How it works and compares</span>
                </summary>
                <p className="mt-2"><span className="font-medium text-ink">Buy:</span> {strategy.buy}</p>
                <p className="mt-1"><span className="font-medium text-ink">Sell:</span> {strategy.sell}</p>
                <p className="mt-1">
                  {['weekly', 'dips'].includes(prefs.strategy)
                    ? 'A Buy shows on the day the rule fires and the next trading day. Between steps it says Hold, and Avoid while the trend is down. Step counts follow the rule since the uptrend began, not your own buys.'
                    : 'A call says Buy or Sell for 3 trading days after the rule fires.'}
                  {prefs.strategy === 'long' && ' After that it says Hold or Avoid until the rule changes its mind.'}
                  {prefs.strategy === 'contrarian' && ' After a Buy it says Hold until the rule sells. After a Sell it says Wait until the next Buy. Bars are days here.'}
                  {prefs.strategy === 'trend' && ' After a Buy it says Hold until the rule sells. After a Sell it says Avoid while the 20-day average is below the 60-day, and Wait if it recovers without a Buy. Bars are days here.'}
                  {' '}On Avoid, the buy price is only where to look again.
                </p>
                {judged.length > 0 && <div className="mt-4"><RuleTable records={judged} strategy={prefs.strategy} /></div>}
              </details>
            </section>
          </>
        )}
      </div>

      {warning && <p role="status" className={`mt-4 rounded-lg px-4 py-3 text-sm ${TONES.bad}`}>{warning}</p>}

      {section === 'market' && index ? (
        <div className="mt-5 space-y-4">
          <MarketRead rows={rows} macro={macro} onPick={open}><NewsCard generated={index.generated} /></MarketRead>
          <Market index={index} macro={macro} moodId={prefs.mood} moodBars={barsOf(prefs.mood)} moodFailed={!!failed[prefs.mood]} onMood={(mood) => set({ mood })} />
        </div>
      ) : (
        <>
          <div className={`lg:mt-6 lg:grid lg:grid-cols-[20.5rem_minmax(0,1fr)] lg:items-start lg:gap-5 ${reading ? '' : 'mt-6'}`}>
            <div className={`flex-col gap-2 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100vh-2rem)] ${reading ? 'hidden' : 'flex'}`}>
              <div>
                <Segments label="Show" small value={filter} onChange={setFilter} items={FILTERS.map((f) => {
                  const n = f.kinds ? rows.filter((r) => r.a && f.kinds!.includes(r.a.call.kind)).length : rows.length;
                  return { id: f.id, n, name: <>{f.name}<span className="ml-1 text-xs tabular-nums text-ink/70">{ready || !f.kinds ? n : ''}</span></> };
                }).filter((f) => !ready || f.n > 0 || f.id === filter)} />
              </div>
              {!index ? <Skeleton /> : shown.length ? <List rows={shown} selected={row.quote.id} onPick={open} /> : (
                <p className="card text-sm text-muted">No symbol is marked {filter} under this rule right now.</p>
              )}
              <p className="hidden shrink-0 text-xs text-muted lg:block">Indexes, then by market cap. Press ← or → to move through it.</p>
            </div>

            {row && index && (
              <div className={`${reading ? 'block pb-14 lg:pb-0' : 'hidden lg:block'} min-w-0`}>
                <TopStrip rows={rows} selected={row.quote.id} onPick={open} onBack={close} />
                <div className="space-y-4">
                {!a || !chart ? (
                  <div className="card text-muted">
                    {row.days ? `${row.quote.name} has only traded for ${row.days} days, which is too few to work anything out.`
                      : failed[row.quote.id] ? 'Couldn’t load the price history for this one. Go back and refresh to try again.' : 'Loading price history…'}
                  </div>
                ) : (
                  <>
                    <Headline quote={row.quote} a={a} record={row.record} strategy={prefs.strategy} calls={row.calls} onRule={(s) => set({ strategy: s })} />
                    <ChartCard key={row.quote.id} a={chart} levels={a.levels} prefs={prefs} set={set} currency={row.quote.currency} name={row.quote.name} crypto={row.quote.home === 'btc'} />
                    <Segments label="More about this symbol" value={tab} onChange={setTab}
                      items={[{ id: 'plan', name: 'Prices and size' }, { id: 'why', name: 'Why' }, { id: 'record', name: 'Track record' }]} />
                    <div className="grid grid-cols-1 gap-4">
                      {tab === 'plan' && (
                        <>
                          {a.levels && <Plan a={a} price={row.quote.price} cur={row.quote.currency} />}
                          {row.quote.kind === 'index' ? (
                            <Card title="Position size"><p className="text-sm text-muted">You can&rsquo;t buy an index itself, only a fund that follows it. For the S&amp;P 500 that could be SPY, for example, which has its own price.</p></Card>
                          ) : (
                            <Sizer key={`${row.quote.id}-${prefs.strategy}`} a={a} steps={prefs.strategy === 'weekly' || prefs.strategy === 'dips'} cur={row.quote.currency} usdkrw={index.macro.find((m) => m.id === 'usdkrw')?.price ?? null}
                              fractional={row.quote.home === 'btc'} account={prefs.account} risk={prefs.risk} set={set} />
                          )}
                        </>
                      )}
                      {tab === 'why' && (
                        <>
                          <Scores a={a} />
                          <Stage a={a} />
                          {prefs.strategy === 'contrarian' && <FearChecklist a={a} />}
                        </>
                      )}
                      {tab === 'record' && (
                        <>
                          <Track record={row.record} strategy={prefs.strategy} quote={row.quote} />
                          <Recent a={a} cur={row.quote.currency} strategyName={strategy.name} />
                        </>
                      )}
                    </div>
                  </>
                )}
                </div>
                {reading && <BottomBar rows={rows} selected={row.quote.id} onPick={open} />}
              </div>
            )}
          </div>
        </>
      )}

      <p className="mt-8 max-w-prose text-xs leading-relaxed text-muted">
        These are fixed rules applied to past prices, not advice, and they know nothing about earnings or news. Prices are
        from Yahoo Finance&rsquo;s free feed and can be delayed or wrong, so check your broker before acting. Crypto fear and
        greed reading by alternative.me.
      </p>
    </div>
  );
}

const Skeleton = () => (
  <div className="card animate-pulse !p-0 motion-reduce:animate-none" aria-hidden>
    {Array.from({ length: 8 }, (_, i) => (
      <div key={i} className="border-t border-line px-4 py-3 first:border-0">
        <div className="flex justify-between"><span className="h-5 w-28 rounded bg-ink/10" /><span className="h-5 w-16 rounded bg-ink/10" /></div>
        <span className="mt-2 block h-4 w-36 rounded bg-ink/5" /><span className="mt-2 block h-3.5 w-full rounded bg-ink/5" />
      </div>
    ))}
  </div>
);
