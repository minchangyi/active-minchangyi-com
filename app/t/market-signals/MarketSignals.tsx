'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import { Chart, type Show } from './Chart';
import { day, money, pct } from './format';
import {
  STRATEGIES, cautionSteps, contrarianChecks, fearGreed, findSignals, indicators, leanOf, moodLabel,
  positionSize, priceLevels, readDollar, readIndex, readTenYear, readVix, recoverySteps, resample,
  scorecard, toBars, trackRecord,
  type Bar, type Check, type Frame, type Lean, type MacroRead, type RawBar, type Step, type StrategyId, type Tone,
} from './signals';

/** Written by .github/workflows/market-signals.yml. Works while the repo is public. */
const DATA = 'https://raw.githubusercontent.com/minchangyi/active-minchangyi-com/market-data';
const REFRESH_MS = 5 * 60 * 1000;

type Quote = {
  id: string; name: string; symbol: string; home?: string; currency: string;
  price: number; prev: number; changePct: number; asOf: string; open: boolean;
};
type Index = {
  generated: string; watch: Quote[]; indices: Quote[]; macro: Quote[];
  cryptoFearGreed: { value: number; label: string; date: string } | null; failed: string[];
};
type Prefs = {
  id: string; strategy: StrategyId; frame: Frame; range: number; show: Show;
  mood: string; account: string; risk: string;
};

const START: Prefs = {
  id: 'googl', strategy: 'contrarian', frame: 'day', range: 120, mood: 'nasdaq', account: '10000', risk: '1',
  show: { averages: true, bands: true, signals: true, levels: true, log: false },
};
const FRAMES: [Frame, string][] = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']];
const RANGES: [number, string][] = [[60, '60'], [120, '120'], [250, '250'], [500, '500'], [0, 'All']];
const TOGGLES: [keyof Show, string][] = [
  ['averages', 'Averages'], ['bands', 'Bollinger'], ['signals', 'Signals'], ['levels', 'Levels'], ['log', 'Log scale'],
];
const MOODS: [string, string][] = [
  ['kospi', 'KOSPI'], ['kosdaq', 'KOSDAQ'], ['nasdaq', 'Nasdaq'], ['sp500', 'S&P 500'], ['dow', 'Dow'], ['btc', 'Bitcoin'],
];
const UNIT: Record<Frame, string> = { day: 'day', week: 'week', month: 'month' };

// ------------------------------------------------------------------ small pieces

const GREEN = 'text-emerald-700 dark:text-emerald-400';
const RED = 'text-red-700 dark:text-red-400';

function Change({ value }: { value: number }) {
  return (
    <span className={`whitespace-nowrap tabular-nums ${value > 0 ? GREEN : value < 0 ? RED : 'text-muted'}`}>
      {value > 0 ? '▲' : value < 0 ? '▼' : ''} {pct(value, 2)}
    </span>
  );
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-[2.25rem] rounded-lg border px-3 py-1.5 text-sm transition ${
        on ? 'border-accent bg-accent/10 font-medium text-ink' : 'border-line text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

const TONES: Record<Tone, string> = {
  good: `${GREEN} bg-emerald-500/10`, mixed: 'text-ink bg-ink/5', bad: `${RED} bg-red-500/10`,
};
const Badge = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>
);

const LEANS: Record<Lean, { tone: Tone; text: string }> = {
  buy: { tone: 'good', text: '▲ Leans buy' }, wait: { tone: 'mixed', text: '● Wait' }, out: { tone: 'bad', text: '▼ Leans out' },
};

function Card({ title, aside, children, className = '' }: {
  title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card min-w-0 ${className}`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="font-semibold">{title}</h2>
        {aside && <span className="text-xs text-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

const Meter = ({ value }: { value: number }) => (
  <div className="h-1.5 w-full rounded-full bg-ink/10">
    <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);

function Steps({ title, steps, tone, words }: { title: string; steps: Step[]; tone: 'good' | 'bad'; words: string }) {
  const n = steps.filter((s) => s.on).length;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{title}</span>
        <span className="tabular-nums text-muted">{n} of {steps.length} {words}</span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {steps.map((s, i) => (
          <span key={s.label} className={`h-1.5 flex-1 rounded-full ${i < n ? (tone === 'bad' ? 'bg-red-500' : 'bg-emerald-500') : 'bg-ink/10'}`} />
        ))}
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {steps.map((s) => (
          <li key={s.label} className={s.on ? '' : 'text-muted'}>
            <span aria-hidden className="mr-1.5 inline-block w-3">{s.on ? '✓' : '–'}</span>
            {s.label}<span className="sr-only">{s.on ? ': yes' : ': no'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Checks({ title, checks, need, sign }: { title: string; checks: Check[]; need: string; sign: '≤' | '≥' }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{title}</span>
        <span className="text-xs text-muted">{checks.filter((c) => c.met).length} of 4 met, {need}</span>
      </div>
      <dl className="mt-1 text-sm tabular-nums">
        {checks.map((c) => (
          <div key={c.name} className="flex justify-between border-t border-line py-1.5 first:border-0">
            <dt className="text-muted">{c.name} {sign} {c.limit < 0 ? `−${-c.limit}` : c.limit}</dt>
            <dd>
              {c.value == null ? 'n/a' : c.value.toFixed(0).replace('-', '−')}{' '}
              <span aria-hidden className={c.met ? GREEN : 'text-muted'}>{c.met ? '✓' : '–'}</span>
              <span className="sr-only">{c.met ? 'met' : 'not met'}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Half-circle dial, 0 to 100. */
function Dial({ value }: { value: number }) {
  const point = (v: number, r: number) => {
    const a = Math.PI * (1 - v / 100);
    return `${(100 + r * Math.cos(a)).toFixed(1)} ${(96 - r * Math.sin(a)).toFixed(1)}`;
  };
  // Blue (fear) to orange (greed) through gray: the same scale as the daily bars below it.
  const zones: [number, number, string][] = [[0, 25, MOOD[0]], [25, 45, MOOD[1]], [45, 55, MOOD[2]], [55, 75, MOOD[3]], [75, 100, MOOD[4]]];
  return (
    <svg viewBox="0 0 200 112" className="w-full max-w-[15rem]" role="img" aria-label={`${value} out of 100, ${moodLabel(value)}`}>
      {zones.map(([a, b, cls]) => (
        <path key={a} d={`M${point(a + 0.6, 82)}A82 82 0 0 1 ${point(b - 0.6, 82)}`} fill="none" strokeWidth={13} className={cls.split(' ').map((c) => c.replace('fill-', 'stroke-')).join(' ')} />
      ))}
      <circle cx={point(value, 82).split(' ')[0]} cy={point(value, 82).split(' ')[1]} r={8} strokeWidth={3} className="fill-ink stroke-surface" />
      <text x={100} y={88} textAnchor="middle" className="fill-ink text-[38px] font-semibold tabular-nums">{value}</text>
      <text x={18} y={110} textAnchor="middle" className="fill-muted text-[10px]">Fear</text>
      <text x={182} y={110} textAnchor="middle" className="fill-muted text-[10px]">Greed</text>
    </svg>
  );
}
// Full class names, with fill- and stroke- both listed so Tailwind generates them:
// stroke-[#2563c4] stroke-[#86b0ea] stroke-[#b8b5b0] stroke-[#f0a585] stroke-[#d9531e]
// dark:stroke-[#4b8fe8] dark:stroke-[#2f5688] dark:stroke-[#5a5a60] dark:stroke-[#8a4a30] dark:stroke-[#e76624]
const MOOD = [
  'fill-[#2563c4] dark:fill-[#4b8fe8]', 'fill-[#86b0ea] dark:fill-[#2f5688]', 'fill-[#b8b5b0] dark:fill-[#5a5a60]',
  'fill-[#f0a585] dark:fill-[#8a4a30]', 'fill-[#d9531e] dark:fill-[#e76624]',
];
const moodClass = (v: number) => MOOD[v < 25 ? 0 : v < 45 ? 1 : v <= 55 ? 2 : v <= 75 ? 3 : 4];

// ------------------------------------------------------------------ data

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${DATA}/${path}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Loads daily bars for the symbols asked for, and reloads them when new prices land. */
function useSeries(ids: string[], generated: string | undefined) {
  const [series, setSeries] = useState<Record<string, Bar[]>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const have = useRef<Record<string, string>>({});
  const key = ids.join();
  useEffect(() => {
    if (!generated) return;
    for (const id of key.split(',')) {
      if (have.current[id] === generated) continue;
      have.current[id] = generated;
      getJson<{ bars: RawBar[] }>(`s/${id}.json`).then(
        (j) => {
          setSeries((s) => ({ ...s, [id]: toBars(j.bars) }));
          setFailed((f) => ({ ...f, [id]: false }));
        },
        () => {
          delete have.current[id];
          setFailed((f) => ({ ...f, [id]: true }));
        },
      );
    }
  }, [key, generated]);
  return { series, failed };
}

function ago(iso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} hour${h === 1 ? '' : 's'} ago` : `${Math.round(h / 24)} days ago`;
}

// ------------------------------------------------------------------ the page

export function MarketSignals() {
  const [prefs, setPrefs, { loaded }] = useLocalStorage<Prefs>('market-signals', START);
  const set = (p: Partial<Prefs>) => { setPrefs((old) => ({ ...old, ...p })); };
  const [index, setIndex] = useState<Index | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [back, setBack] = useState(0); // how many bars the chart is scrolled into the past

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
    return () => clearInterval(t);
  }, [refresh]);

  const quote = index?.watch.find((w) => w.id === prefs.id) ?? index?.watch[0];
  const home = quote?.home ?? 'nasdaq';
  const { series, failed } = useSeries(quote ? [quote.id, home, prefs.mood] : [], index?.generated);
  const daily = quote && series[quote.id];
  const homeBars = series[home];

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

  const homeName = home === 'btc' ? 'Bitcoin' : index?.indices.find((x) => x.id === home)?.name ?? '';
  const homeRead = useMemo(
    () => (homeBars && homeBars.length > 100 ? readIndex(homeName, homeBars) : null),
    [homeBars, homeName],
  );

  const a = useMemo(() => {
    if (!daily) return null;
    const bars = resample(daily, prefs.frame);
    if (bars.length < 30) return null;
    const ind = indicators(bars);
    const signals = findSignals(bars, ind, prefs.strategy);
    const reads = [...macro.map((m) => m.read), ...(homeRead ? [homeRead] : [])];
    return {
      bars, ind, signals,
      levels: priceLevels(bars, ind),
      caution: cautionSteps(bars, ind),
      recovery: recoverySteps(bars, ind),
      card: scorecard(bars, ind, reads),
      checks: contrarianChecks(bars, ind, bars.length - 1),
      record: trackRecord(bars, signals, prefs.frame === 'day' ? [20, 60] : [4, 13]),
    };
  }, [daily, prefs.frame, prefs.strategy, macro, homeRead]);

  const moodBars = series[prefs.mood];
  const mood = useMemo(() => (moodBars ? fearGreed(moodBars) : null), [moodBars]);

  if (!loaded || (!index && !error)) return <p className="text-muted">Loading prices…</p>;
  if (!index) {
    return (
      <div className="card">
        <p>Couldn&rsquo;t load prices. Check your connection, then try again.</p>
        <button type="button" className="btn btn-primary mt-4" onClick={refresh} disabled={busy}>Try again</button>
      </div>
    );
  }
  if (!quote) return <p className="text-muted">The watchlist is empty. Add a symbol in market/config.json.</p>;

  const cur = quote.currency;
  const strategy = STRATEGIES.find((s) => s.id === prefs.strategy)!;
  const weekend = [0, 6].includes(new Date(now).getDay());
  const stale = now - Date.parse(index.generated) > (weekend ? 9 : 5) * 36e5;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Prices collected {ago(index.generated, now)}. Checks for new ones every 5 minutes.
        </p>
        <button type="button" className="btn btn-ghost" onClick={refresh} disabled={busy}>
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

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [&>button]:shrink-0 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Watchlist">
        {index.watch.map((w) => (
          <Pick key={w.id} on={w.id === quote.id} onClick={() => { set({ id: w.id }); setBack(0); }}>
            {w.name} <span className="ml-1 text-xs"><Change value={w.changePct} /></span>
          </Pick>
        ))}
      </div>

      {!a ? (
        <div className="card text-muted">
          {failed[quote.id] ? 'Couldn’t load the price history for this one. Press Refresh to try again.' : 'Loading price history…'}
        </div>
      ) : (
        <>
          <Verdict quote={quote} a={a} frame={prefs.frame} strategyName={strategy.name} />

          <Card title="Chart" aside={strategy.name}>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Strategy">
                {STRATEGIES.map((s) => (
                  <Pick key={s.id} on={s.id === prefs.strategy} onClick={() => set({ strategy: s.id })}>{s.name}</Pick>
                ))}
              </div>
              <p className="text-sm text-muted">
                <span className="font-medium text-ink">Buy:</span> {strategy.buy}{' '}
                <span className="font-medium text-ink">Sell:</span> {strategy.sell}
              </p>
              <div className="flex flex-wrap gap-x-6 gap-y-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Bar size">
                  {FRAMES.map(([f, name]) => (
                    <Pick key={f} on={f === prefs.frame} onClick={() => { set({ frame: f }); setBack(0); }}>{name}</Pick>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Bars shown">
                  {RANGES.map(([n, name]) => (
                    <Pick key={n} on={n === prefs.range} onClick={() => { set({ range: n }); setBack(0); }}>{name}</Pick>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-5">
              <ChartView a={a} prefs={prefs} back={back} setBack={setBack} currency={cur} name={quote.name} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Show on chart">
              {TOGGLES.map(([k, name]) => (
                <Pick key={k} on={prefs.show[k]} onClick={() => set({ show: { ...prefs.show, [k]: !prefs.show[k] } })}>{name}</Pick>
              ))}
            </div>
          </Card>

          <Track a={a} frame={prefs.frame} name={quote.name} strategyName={strategy.name} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Plan a={a} price={quote.price} cur={cur} />
            <Sizer key={quote.id} a={a} cur={cur} usdkrw={index.macro.find((m) => m.id === 'usdkrw')?.price ?? null}
              fractional={home === 'btc'} account={prefs.account} risk={prefs.risk} set={set} />
            <Scores a={a} />
            <Card title="Trend stage" aside={`${prefs.frame === 'day' ? 'Daily' : prefs.frame === 'week' ? 'Weekly' : 'Monthly'} bars`}>
              <div className="space-y-5">
                <Steps title="Caution" steps={a.caution} tone="bad" words="warnings" />
                <Steps title="Recovery" steps={a.recovery} tone="good" words="signs" />
              </div>
            </Card>
            <Card title="Buy-the-fear checklist" aside={a.checks.below ? 'Below its 100-bar average: strict limits' : 'Above its 100-bar average: normal limits'}>
              <div className="space-y-4">
                <Checks title="Buy" checks={a.checks.buy} need="needs all 4" sign="≤" />
                <p className="text-sm text-muted">
                  It also has to close in the bottom 15% of its 20-bar range. Now at {a.checks.rangePos.toFixed(0)}%.
                </p>
                <Checks title="Sell" checks={a.checks.sell} need="needs 3" sign="≥" />
              </div>
            </Card>
            <Recent a={a} cur={cur} strategyName={strategy.name} />
          </div>
        </>
      )}

      <Card title="Market backdrop" aside={index.macro.length ? 'Same for every stock' : undefined}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {macro.map(({ q, value, read }) => (
            <div key={q.id} className="rounded-lg border border-line p-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted">{q.name}</span><Badge tone={read.tone}>{read.tag}</Badge>
              </div>
              <p className="mt-1 text-xl font-semibold tabular-nums">{value} <span className="text-xs font-normal"><Change value={q.changePct} /></span></p>
              <p className="mt-1 text-xs text-muted">{read.note}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[...index.indices, ...index.macro.filter((m) => m.id === 'usdkrw')].map((q) => (
            <div key={q.id} className="rounded-lg border border-line p-3">
              <p className="text-sm text-muted">{q.name}</p>
              <p className="font-semibold tabular-nums">{q.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              <p className="text-xs"><Change value={q.changePct} /></p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Fear and greed" aside={mood?.length ? `Through ${day(mood[mood.length - 1].d, true)}` : undefined}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Market">
          {MOODS.map(([id, name]) => <Pick key={id} on={id === prefs.mood} onClick={() => set({ mood: id })}>{name}</Pick>)}
        </div>
        {!mood?.length ? (
          <p className="mt-4 text-sm text-muted">{failed[prefs.mood] ? 'Couldn’t load this market. Press Refresh to try again.' : 'Loading…'}</p>
        ) : (
          <MoodView mood={mood} crypto={prefs.mood === 'btc' ? index.cryptoFearGreed : null} />
        )}
      </Card>

      <p className="text-xs leading-relaxed text-muted">
        These are fixed rules applied to past prices, not advice, and they know nothing about earnings or news. Prices are
        from Yahoo Finance&rsquo;s free feed and can be delayed or wrong, so check your broker before acting. Crypto fear and
        greed reading by alternative.me.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ sections

type Analysis = {
  bars: Bar[]; ind: ReturnType<typeof indicators>; signals: ReturnType<typeof findSignals>;
  levels: ReturnType<typeof priceLevels>; caution: Step[]; recovery: Step[];
  card: ReturnType<typeof scorecard>; checks: ReturnType<typeof contrarianChecks>; record: ReturnType<typeof trackRecord>;
};

function Verdict({ quote, a, frame, strategyName }: { quote: Quote; a: Analysis; frame: Frame; strategyName: string }) {
  const { total } = a.card;
  const last = a.signals[a.signals.length - 1];
  const age = last ? a.bars.length - 1 - last.i : 99;
  const warnings = a.caution.filter((s) => s.on).length;
  const signs = a.recovery.filter((s) => s.on).length;
  const unit = UNIT[frame];

  let head: string;
  let tone: Tone;
  let why: string;
  if (age <= 3) {
    const when = age === 0 ? `on the latest ${unit}` : `${age} ${unit}${age === 1 ? '' : 's'} ago`;
    head = last.side === 'buy' ? 'Buy signal' : 'Sell signal';
    tone = last.side === 'buy' ? 'good' : 'bad';
    why = `The ${strategyName} rule fired ${when}. The overall score is ${total}.`;
  } else if (warnings >= 3) {
    head = 'Stand aside';
    tone = 'bad';
    why = `${warnings} of 4 trend warnings are on. The rules say not to add to a falling position here.`;
  } else {
    const lean = leanOf(total);
    head = lean === 'buy' ? 'Leaning buy' : lean === 'out' ? 'Leaning out' : 'Wait and watch';
    tone = LEANS[lean].tone;
    why = lean === 'wait' ? 'The four views don’t agree strongly either way, and no signal has fired recently.'
      : `The combined score points ${lean === 'buy' ? 'up' : 'down'}, but no signal has fired recently.`;
  }
  const moving = quote.open || frame !== 'day';
  const today = a.bars[a.bars.length - 1];

  return (
    <section className="card">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">{quote.name} · {quote.symbol}</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{money(quote.price, quote.currency)}</p>
          <p className="mt-1 text-sm"><Change value={quote.changePct} /> <span className="text-muted">{quote.open ? 'market open' : `at last close, ${day(today.d)}`}</span></p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-4xl font-semibold tabular-nums">{total}<span className="text-base font-normal text-muted">/100</span></p>
          <p className="text-xs text-muted">0 is out, 100 is buy</p>
        </div>
      </div>
      <div className="mt-4 border-t border-line pt-4">
        <p className={`text-xl font-semibold ${tone === 'good' ? GREEN : tone === 'bad' ? RED : ''}`}>
          <span aria-hidden>{tone === 'good' ? '▲' : tone === 'bad' ? '▼' : '●'}</span> {head}
        </p>
        <p className="mt-1 text-sm text-muted">{why}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone={warnings >= 3 ? 'bad' : 'mixed'}>Caution {warnings} of 4</Badge>
          <Badge tone={signs === 3 ? 'good' : 'mixed'}>Recovery {signs} of 3</Badge>
        </div>
        {moving && (
          <p className="mt-3 text-xs text-muted">
            The latest {unit} isn&rsquo;t finished, so this reading can still change.
          </p>
        )}
      </div>
    </section>
  );
}

function ChartView({ a, prefs, back, setBack, currency, name }: {
  a: Analysis; prefs: Prefs; back: number; setBack: (n: number) => void; currency: string; name: string;
}) {
  const n = a.bars.length;
  const size = prefs.range ? Math.min(prefs.range, n) : n;
  const maxBack = n - size;
  const shift = Math.min(back, maxBack);
  const to = n - 1 - shift;
  const from = to - size + 1;
  const jump = Math.max(1, Math.round(size / 2));
  return (
    <>
      <Chart
        bars={a.bars} ind={a.ind} signals={a.signals} levels={shift === 0 ? a.levels : null} show={prefs.show}
        from={from} to={to} currency={currency}
        label={`${name} price chart, ${day(a.bars[from].d, true)} to ${day(a.bars[to].d, true)}, with volume and RSI`}
      />
      {maxBack > 0 && (
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn btn-ghost disabled:opacity-40" disabled={shift >= maxBack} onClick={() => setBack(Math.min(maxBack, shift + jump))}>← Older</button>
          <button type="button" className="btn btn-ghost disabled:opacity-40" disabled={shift === 0} onClick={() => setBack(Math.max(0, shift - jump))}>Newer →</button>
        </div>
      )}
    </>
  );
}

function Track({ a, frame, name, strategyName }: { a: Analysis; frame: Frame; name: string; strategyName: string }) {
  const r = a.record;
  if (!r) {
    return (
      <Card title="Has this rule worked?">
        <p className="text-sm text-muted">There isn&rsquo;t enough history at this bar size to say. Switch to Day.</p>
      </Card>
    );
  }
  const beat = r.rule.total > r.hold.total;
  const p = (x: number) => pct(x * 100, Math.abs(x) >= 1 ? 0 : 1);
  const few = r.horizons[0].buy.n < 20;
  return (
    <Card title="Has this rule worked?" aside={`${strategyName} on ${name}, since ${day(r.from, true)}`}>
      <p className="text-sm">
        {r.rule.trades === 0 ? 'The rule never bought in this period.' : (
          <>
            Following it returned <strong className="tabular-nums">{p(r.rule.total)}</strong>. Buying and holding returned{' '}
            <strong className="tabular-nums">{p(r.hold.total)}</strong>.{' '}
            <span className={beat ? GREEN : RED}>{beat ? 'The rule did better' : 'Holding did better'}</span>
            {', '}with the rule invested {Math.round(r.rule.inMarket * 100)}% of the time.
          </>
        )}
      </p>
      <div className="mt-4">
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="text-xs text-muted">
            <tr>
              <th className="py-1.5 pr-3 font-normal">Average move afterwards</th>
              {r.horizons.map((h) => <th key={h.bars} className="py-1.5 pr-3 font-normal">Next {h.bars} {UNIT[frame]}s</th>)}
            </tr>
          </thead>
          <tbody>
            {([['buy', 'After a buy signal'], ['any', `After any ${UNIT[frame]}`], ['sell', 'After a sell signal']] as const).map(([k, label]) => (
              <tr key={k} className="border-t border-line">
                <td className="py-2 pr-3">{label}</td>
                {r.horizons.map((h) => (
                  <td key={h.bars} className="py-2 pr-3">
                    {h[k].n ? <>{p(h[k].avg)} <span className="block text-xs text-muted sm:inline">up {Math.round(h[k].up * 100)}%{k === 'any' ? '' : ` of ${h[k].n}`}</span></> : 'none'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Buys and sells at the next open, with no fees, taxes or dividends. The deepest drop was {p(r.rule.worst)} for the rule and {p(r.hold.worst)} for holding.
        {few && ` With only ${r.horizons[0].buy.n} buy signals, luck plays a big part.`}
      </p>
    </Card>
  );
}

function Plan({ a, price, cur }: { a: Analysis; price: number; cur: string }) {
  const l = a.levels;
  if (!l) return <Card title="Price levels"><p className="text-sm text-muted">Not enough history to work these out.</p></Card>;
  const rows: [string, number, string, Tone][] = [
    ['Target 2', l.target2, l.target2Why, 'good'],
    ['Target 1', l.target1, l.target1Why, 'good'],
    ['First buy', l.buy1, l.buy1Why, 'mixed'],
    ['Second buy', l.buy2, l.buy2Why, 'mixed'],
    ['Stop', l.stop, 'Half an ATR under the second buy', 'bad'],
  ];
  return (
    <Card title="Price levels" aside={`Now ${money(price, cur)}`}>
      <dl className="text-sm">
        {rows.map(([name, v, why, tone]) => (
          <div key={name} className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-0 first:pt-0">
            <dt>
              <span className="font-medium">{name}</span>
              <span className="block text-xs text-muted">{why}</span>
            </dt>
            <dd className="text-right tabular-nums">
              <span className={`font-semibold ${tone === 'good' ? GREEN : tone === 'bad' ? RED : ''}`}>{money(v, cur)}</span>
              <span className="block text-xs text-muted">{pct((v / price - 1) * 100)}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
        If both buys fill, reaching Target 1 would make <span className="tabular-nums text-ink">{l.ratio.toFixed(1)}×</span> what
        hitting the stop would lose. The levels move as the price does.
      </p>
    </Card>
  );
}

function Sizer({ a, cur, usdkrw, fractional, account, risk, set }: {
  a: Analysis; cur: string; usdkrw: number | null; fractional: boolean; account: string; risk: string;
  set: (p: Partial<Prefs>) => void;
}) {
  const l = a.levels;
  const digits = cur === 'KRW' ? 0 : 2;
  const [entry, setEntry] = useState(l ? l.buy1.toFixed(digits) : '');
  const [stop, setStop] = useState(l ? l.stop.toFixed(digits) : '');
  const num = (s: string) => Number(s.replace(/[^0-9.]/g, ''));
  // The account is kept in dollars; Korean stocks are priced in won.
  const rate = cur === 'KRW' ? usdkrw : 1;
  const r = rate ? positionSize(num(account) * rate, num(risk), num(entry), num(stop), fractional) : null;
  const field = (id: string, label: string, value: string, on: (v: string) => void) => (
    <label className="block text-sm" htmlFor={id}>
      <span className="text-muted">{label}</span>
      <input id={id} inputMode="decimal" className="input-field mt-1 tabular-nums" value={value} onChange={(e) => on(e.target.value)} />
    </label>
  );
  return (
    <Card title="Position size" aside="Saved only in this browser">
      <div className="grid grid-cols-2 gap-3">
        {field('ms-account', 'Account ($)', account, (v) => set({ account: v }))}
        {field('ms-risk', 'Most to lose (%)', risk, (v) => set({ risk: v }))}
        {field('ms-entry', `Buy at (${cur === 'KRW' ? '₩' : '$'})`, entry, setEntry)}
        {field('ms-stop', `Stop at (${cur === 'KRW' ? '₩' : '$'})`, stop, setStop)}
      </div>
      <div className="mt-4 border-t border-line pt-4 text-sm" aria-live="polite">
        {!r ? <p className="text-muted">Enter amounts above zero, with the stop below the buy price.</p>
          : r.units === 0 ? <p className="text-muted">That limit is too small for even one share at this price.</p>
          : (
            <>
              <p><span className="text-2xl font-semibold tabular-nums">{r.units.toLocaleString('en-US', { maximumFractionDigits: 4 })}</span> {fractional ? 'coins' : r.units === 1 ? 'share' : 'shares'}</p>
              <p className="mt-1 text-muted">
                Costs {money(r.cost, cur)}, {Math.round(r.share * 100)}% of the account. Loses {money(r.loss, cur)} if it sells at the stop.
                {r.capped && ' Limited by the cash in the account, not the risk.'}
                {cur === 'KRW' && usdkrw && ` Converted at ₩${usdkrw.toFixed(0)} to the dollar.`}
              </p>
              <p className="mt-2 text-xs text-muted">A price can jump past the stop overnight, so the real loss can be bigger.</p>
            </>
          )}
      </div>
    </Card>
  );
}

function Scores({ a }: { a: Analysis }) {
  const { total, views, agree } = a.card;
  return (
    <Card title="Scorecard" aside={`${agree} of 4 views agree`}>
      <ul>
        {views.map((v) => {
          const lean = LEANS[leanOf(v.score)];
          return (
            <li key={v.name} className="border-t border-line py-3 first:border-0 first:pt-0">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">{v.name}</span>
                <span className="flex items-center gap-2"><span className="tabular-nums">{v.score}</span><Badge tone={lean.tone}>{lean.text}</Badge></span>
              </div>
              <div className="mt-2"><Meter value={v.score} /></div>
              <p className="mt-1.5 text-xs text-muted">{v.why}</p>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line pt-3 text-xs text-muted">
        Overall {total}: trend counts 30%, buying weakness and backdrop 25% each, volume 20%. Trend and buying weakness often
        disagree by design, so scores far from 50 are rare.
      </p>
    </Card>
  );
}

function Recent({ a, cur, strategyName }: { a: Analysis; cur: string; strategyName: string }) {
  const last = a.signals.slice(-8).reverse();
  const c = a.bars[a.bars.length - 1].c;
  return (
    <Card title="Recent signals" aside={strategyName}>
      {last.length === 0 ? <p className="text-sm text-muted">This rule hasn&rsquo;t fired at this bar size.</p> : (
        <ul className="text-sm">
          {last.map((s) => {
            const b = a.bars[s.i];
            return (
              <li key={`${s.side}${s.i}`} className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-0 first:pt-0">
                <span>
                  <span className={`font-medium ${s.side === 'buy' ? GREEN : RED}`}>{s.side === 'buy' ? '▲ Buy' : '▼ Sell'}</span>{' '}
                  {day(b.d, true)}
                  <span className="block text-xs text-muted">{s.note}</span>
                </span>
                <span className="text-right tabular-nums">
                  {money(b.c, cur)}
                  <span className="block text-xs text-muted">{pct((c / b.c - 1) * 100)} since</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function MoodView({ mood, crypto }: { mood: ReturnType<typeof fearGreed>; crypto: Index['cryptoFearGreed'] }) {
  const t = mood[mood.length - 1];
  const past = (n: number) => mood[mood.length - 1 - n];
  const month = mood.slice(-30);
  const marks: [string, number][] = [['Day before', 1], ['Week ago', 5], ['Month ago', 21], ['Year ago', 251]];
  return (
    <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Dial value={t.value} />
          <p className="text-xl font-semibold">{moodLabel(t.value)}</p>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {marks.map(([name, n]) => past(n) && (
            <div key={name} className="rounded-lg border border-line p-2.5">
              <dt className="text-xs text-muted">{name}</dt>
              <dd className="font-semibold tabular-nums">{past(n).value}</dd>
              <dd className="text-xs text-muted">{moodLabel(past(n).value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <dl className="space-y-2.5 text-sm">
          {t.parts.map((x) => (
            <div key={x.name}>
              <div className="flex justify-between"><dt className="text-muted">{x.name}</dt><dd className="tabular-nums">{x.value}</dd></div>
              <div className="mt-1"><Meter value={x.value} /></div>
            </div>
          ))}
        </dl>
      </div>
      <div className="lg:col-span-2">
        <p className="mb-2 text-sm text-muted">Last 30 sessions</p>
        <div className="flex h-24 items-end gap-0.5">
          {month.map((m) => (
            <svg key={m.d} className="h-full min-w-0 flex-1" preserveAspectRatio="none" viewBox="0 0 10 100" role="img" aria-label={`${day(m.d)}: ${m.value}, ${moodLabel(m.value)}`}>
              <title>{`${day(m.d)}: ${m.value}, ${moodLabel(m.value)}`}</title>
              <rect width="10" height="100" fill="transparent" />
              <rect width="10" height={Math.max(2, m.value)} y={100 - Math.max(2, m.value)} className={moodClass(m.value)} />
            </svg>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{day(month[0].d)}</span>
          <span className="tabular-nums">Low {Math.min(...month.map((m) => m.value))}, high {Math.max(...month.map((m) => m.value))}</span>
          <span>{day(t.d)}</span>
        </div>
        <p className="mt-4 text-xs text-muted">
          My own version, worked out from prices alone, so it won&rsquo;t match CNN&rsquo;s index. Each part is scored 0 (fear) to 100
          (greed), mostly against its own past year, then averaged.
          {crypto && ` The published crypto index reads ${crypto.value} (${crypto.label.toLowerCase()}).`}
        </p>
      </div>
    </div>
  );
}
