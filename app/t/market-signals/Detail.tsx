'use client';

import { useState } from 'react';
import { Chart } from './Chart';
import { PriceTrack } from './Board';
import { day, money, pct } from './format';
import { STEPS, STRATEGIES, leanOf, positionSize, type Analysis, type Bar, type Check, type Frame, type Lean, type Levels, type Signal, type Step, type StrategyId, type Tone, type CallKind, type Ind, type Result, type SymbolRecord } from './signals';
import type { Prefs, Quote } from './types';
import { Badge, CALLS, CallBadge, Card, Change, GREEN, Meter, Pick, RED, Segments, inkOf } from './ui';

const LEANS: Record<Lean, { tone: Tone; text: string }> = {
  buy: { tone: 'good', text: '▲ Leans buy' }, wait: { tone: 'mixed', text: '● Wait' }, out: { tone: 'bad', text: '▼ Leans out' },
};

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

/** The prices at which the long trend and step rules would act next. */
function nextMoves(a: Analysis, strategy: StrategyId): [string, number][] {
  const { kind } = a.call;
  const inside = kind === 'hold' || kind === 'buy';
  const out: [string, number][] = [];
  if (!['long', 'weekly', 'dips'].includes(strategy) || a.longLine == null) return out;
  if (strategy === 'dips' && a.dipLine != null && kind !== 'avoid' && kind !== 'sell' && !a.call.why.startsWith('All')) out.push(['It buys a step if the next daily close is below', a.dipLine]);
  if (inside) out.push([strategy === 'long' ? 'It sells if the price ends the month below' : 'It sells everything if the price ends the month below', a.longLine]);
  else if (kind === 'wait') out.push(['It stops waiting if the price ends the month below', a.longLine]);
  else out.push([strategy === 'long' ? 'It buys if the price ends the month above' : 'It starts buying steps if the price ends the month above', a.longLine]);
  return out;
}

/** The call, the three prices that matter, and how far to trust them. */
export function Headline({ quote, a, record, strategy, calls, onRule }: {
  quote: Quote; a: Analysis; record: SymbolRecord | null; strategy: StrategyId; calls: { id: StrategyId; kind: CallKind }[]; onRule: (id: StrategyId) => void;
}) {
  const l = a.levels;
  const r = record?.rules[strategy];
  const { kind, why } = a.call;
  const cur = quote.currency;
  const p = (x: number) => pct(x * 100, 0);
  const near = `near ${money(quote.price, cur)}`;
  const gap = (v: number) => pct((v / quote.price - 1) * 100);
  const points: [string, string, string, string][] = l ? [
    ['Buy at', kind === 'buy' ? 'Now' : money(l.buy1, cur), kind === 'buy' ? near : gap(l.buy1), kind === 'buy' || kind === 'leanBuy' ? GREEN : ''],
    ['Sell at', kind === 'sell' ? 'Now' : money(l.target1, cur), kind === 'sell' ? near : gap(l.target1), kind === 'sell' ? RED : ''],
    ['Stop', money(l.stop, cur), gap(l.stop), ''],
  ] : [];
  const long = points.some(([, value]) => value.length > 8); // won prices need smaller type on a phone
  return (
    <section className="card">
      <div className="flex items-center justify-between gap-3">
        <h2 data-symbol tabIndex={-1} className="min-w-0 truncate text-lg font-semibold outline-none">{quote.name}</h2>
        <CallBadge kind={kind} big />
      </div>
      <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{money(quote.price, cur)}</p>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
        <p><Change value={quote.changePct} /> <span className="whitespace-nowrap text-muted">{quote.open ? 'market open' : `close, ${day(a.bars[a.bars.length - 1].d)}`}</span></p>
        <p className="text-muted">{why}</p>
      </div>
      {l && (
        <>
          <dl className={`mt-5 sm:grid sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-line ${long ? 'flex justify-between gap-2' : 'grid grid-cols-3 gap-2'}`}>
            {points.map(([name, value, sub, ink]) => (
              <div key={name} className="sm:px-5 sm:first:pl-0 sm:last:pr-0">
                <dt className="text-xs text-muted">{name}</dt>
                <dd className={`mt-0.5 font-semibold tabular-nums sm:text-xl ${long ? 'text-[0.8125rem] leading-6' : 'text-lg'} ${ink}`}>{value}</dd>
                <dd className="text-xs tabular-nums text-muted">{sub}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4"><PriceTrack levels={l} price={quote.price} currency={cur} labels /></div>
          <p className="mt-2 text-xs text-muted">Sell and stop are chart levels for a short trade. {STRATEGIES.find((s) => s.id === strategy)!.name} doesn&rsquo;t use them, and neither does its track record.</p>
        </>
      )}
      {a.bars.length > 100 && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-sm font-medium">What each rule says today</p>
          <div className="mt-2 grid grid-cols-3 gap-1" role="group" aria-label="Rule">
            {STRATEGIES.map((s) => {
              const c = CALLS[calls.find((x) => x.id === s.id)!.kind];
              const on = s.id === strategy;
              return (
                <button key={s.id} type="button" aria-pressed={on} onClick={() => onRule(s.id)}
                  className={`min-h-[2.75rem] rounded-lg px-2.5 py-2 text-left text-xs transition ${on ? 'bg-ink/[0.06] ring-1 ring-line' : 'hover:bg-ink/[0.04]'}`}>
                  <span className={`block ${on ? 'text-ink/70' : 'text-muted'}`}>{s.short}</span>
                  <span className={`mt-0.5 block whitespace-nowrap font-medium leading-tight tracking-tight ${inkOf(c.tone)}`}><span aria-hidden>{c.mark}</span> {c.text}</span>
                </button>
              );
            })}
          </div>
          {nextMoves(a, strategy).map(([text, line]) => (
            <p key={text} className="mt-3 text-sm">
              {text} <span className="font-semibold tabular-nums">{money(line, cur)}</span>{' '}
              <span className="tabular-nums text-muted">({pct((line / quote.price - 1) * 100)} from here)</span>.
              {text.includes('month') && text.endsWith('below') === quote.price < line && ' It’s past that line now.'}
            </p>
          ))}
          {r && record && (
            <p className="mt-3 text-sm text-muted">
              Since {record.from.slice(0, 4)}, {STRATEGIES.find((s) => s.id === strategy)!.name} returned <span className="tabular-nums text-ink">{pct(r.rule.yearly * 100)}</span> a
              year with a worst drop of <span className="tabular-nums text-ink">{p(r.rule.worst)}</span>. Just holding
              returned <span className="tabular-nums text-ink">{pct(r.hold.yearly * 100)}</span> with a worst drop of <span className="tabular-nums text-ink">{p(r.hold.worst)}</span>.
            </p>
          )}
        </div>
      )}
      {quote.open && <p className="mt-3 text-sm text-muted">The market is open, so today&rsquo;s call can still change.</p>}
    </section>
  );
}

const FRAMES: { id: Frame; name: string }[] = [{ id: 'day', name: 'Day' }, { id: 'week', name: 'Week' }, { id: 'month', name: 'Month' }];
const SPANS: [number, string][] = [[3, '3M'], [6, '6M'], [12, '1Y'], [24, '2Y'], [60, '5Y'], [0, 'All']];
const TOGGLES: [keyof Prefs['show'], string][] = [
  ['averages', 'Averages'], ['bands', 'Bollinger'], ['signals', 'Signals'], ['levels', 'Price levels'], ['log', 'Log scale'],
];

export function ChartCard({ a, levels, prefs, set, currency, name, crypto }: {
  a: { bars: Bar[]; ind: Ind; signals: Signal[] }; levels: Levels | null; prefs: Prefs; set: (p: Partial<Prefs>) => void;
  currency: string; name: string; crypto: boolean;
}) {
  const [back, setBack] = useState(0); // how many bars the chart is scrolled into the past
  const n = a.bars.length;
  const perMonth = prefs.frame === 'day' ? (crypto ? 30.4 : 21) : prefs.frame === 'week' ? 4.35 : 1;
  const barsIn = (months: number) => (months ? Math.round(months * perMonth) : n);
  // A handful of bars isn't a chart, and neither is a span longer than the history.
  const usable = SPANS.filter(([m]) => m === 0 || (barsIn(m) >= 12 && barsIn(m) < n));
  const months = usable.some(([m]) => m === prefs.months) ? prefs.months : usable[0][0];
  const size = Math.min(barsIn(months), n);
  const maxBack = n - size;
  const shift = Math.min(back, maxBack);
  const to = n - 1 - shift;
  const from = to - size + 1;
  const jump = Math.max(1, Math.round(size / 2));
  const arrow = 'flex h-9 w-9 items-center justify-center rounded-lg text-lg text-muted enabled:hover:bg-ink/5 enabled:hover:text-ink disabled:opacity-30';
  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Chart</h2>
        <Segments small label="Each bar is one" items={FRAMES} value={prefs.frame} onChange={(frame) => { set({ frame }); setBack(0); }} />
      </div>
      <Chart
        bars={a.bars} ind={a.ind} signals={a.signals} levels={shift === 0 ? levels : null} show={prefs.show}
        from={from} to={to} currency={currency}
        label={`${name} price chart, ${day(a.bars[from].d, true)} to ${day(a.bars[to].d, true)}, with volume and RSI`}
      />
      <div className="mt-4">
        <Segments
          label="Time shown" value={months} onChange={(m) => { set({ months: m }); setBack(0); }}
          items={SPANS.map(([m, text]) => ({ id: m, name: text, off: !usable.some(([u]) => u === m) }))}
        />
      </div>
      <details className="group mt-2 text-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
          <span>Chart options <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span></span>
        </summary>
        <div className="flex flex-wrap gap-2 pt-1" role="group" aria-label="Show on chart">
          {TOGGLES.map(([k, text]) => (
            <Pick key={k} on={prefs.show[k]} onClick={() => set({ show: { ...prefs.show, [k]: !prefs.show[k] } })}>{text}</Pick>
          ))}
          {maxBack > 0 && (
            <span className="ml-auto flex items-center">
              <button type="button" aria-label="Show earlier" className={arrow} disabled={shift >= maxBack} onClick={() => setBack(Math.min(maxBack, shift + jump))}>‹</button>
              <button type="button" aria-label="Show later" className={arrow} disabled={shift === 0} onClick={() => setBack(Math.max(0, shift - jump))}>›</button>
            </span>
          )}
        </div>
      </details>
    </section>
  );
}

export function Plan({ a, price, cur }: { a: Analysis; price: number; cur: string }) {
  const l = a.levels;
  if (!l) return <Card title="All price levels"><p className="text-sm text-muted">It hasn&rsquo;t traded for long enough to work these out.</p></Card>;
  const rows: [string, number, string, Tone][] = [
    ['Second sell', l.target2, l.target2Why, 'mixed'],
    ['First sell', l.target1, l.target1Why, 'mixed'],
    ['First buy', l.buy1, l.buy1Why, 'good'],
    ['Second buy', l.buy2, l.buy2Why, 'good'],
    ['Stop', l.stop, 'Half an ATR under the second buy', 'bad'],
  ];
  return (
    <Card title="All price levels" aside={`Now ${money(price, cur)}`}>
      <dl className="text-sm">
        {rows.map(([name, v, why, tone]) => (
          <div key={name} className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-0 first:pt-0">
            <dt><span className="font-medium">{name}</span><span className="block text-xs text-muted">{why}</span></dt>
            <dd className="text-right tabular-nums">
              <span className={`font-semibold ${inkOf(tone)}`}>{money(v, cur)}</span>
              <span className="block text-xs text-muted">{pct((v / price - 1) * 100)}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
        If both buys fill, reaching the first sell would make <span className="tabular-nums text-ink">{l.ratio.toFixed(1)}×</span> what
        hitting the stop would lose. ATR is the stock&rsquo;s typical daily move.
      </p>
      <p className="mt-2 text-sm text-muted">
        Tested over the past 20 years of this list, once the first buy filled the price got to the first sell before the stop 45% of the time, and to the stop first 48%.
      </p>
    </Card>
  );
}

export function Sizer({ a, cur, usdkrw, fractional, account, risk, steps, set }: {
  a: Analysis; /** The rule buys in equal steps. */ steps: boolean; cur: string; usdkrw: number | null; fractional: boolean; account: string; risk: string;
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
              {steps && <p className="mt-1 text-muted">This rule splits that into {STEPS} steps of about {money(r.cost / STEPS, cur)} each.</p>}
              <p className="mt-2 text-xs text-muted">A price can jump past the stop overnight, so the real loss can be bigger.</p>
            </>
          )}
      </div>
    </Card>
  );
}

export function Scores({ a }: { a: Analysis }) {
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
        disagree by design, so scores far from 50 are rare. Tested over the past 20 years without the backdrop part, high scores weren&rsquo;t followed by
        better months than low ones, so read this as a description, not a forecast.
      </p>
    </Card>
  );
}

export function Stage({ a }: { a: Analysis }) {
  return (
    <Card title="Trend stage" aside="Daily bars">
      <div className="space-y-5">
        <Steps title="Caution" steps={a.caution} tone="bad" words="warnings" />
        <Steps title="Recovery" steps={a.recovery} tone="good" words="signs" />
      </div>
    </Card>
  );
}

export function FearChecklist({ a }: { a: Analysis }) {
  return (
    <Card title="Buy-the-fear checklist" aside={a.checks.below ? 'Below its 100-day average: strict limits' : 'Above its 100-day average: normal limits'}>
      <div className="space-y-4">
        <Checks title="Buy" checks={a.checks.buy} need="needs all 4" sign="≤" />
        <p className="text-sm text-muted">
          It also has to close in the bottom 15% of its 20-day range. Now at {a.checks.rangePos.toFixed(0)}%.
        </p>
        <Checks title="Sell" checks={a.checks.sell} need="needs 3" sign="≥" />
      </div>
    </Card>
  );
}

export function Track({ record, strategy, quote }: { record: SymbolRecord | null; strategy: StrategyId; quote: Quote }) {
  const name = STRATEGIES.find((s) => s.id === strategy)!.name;
  if (!record) {
    return <Card title="Has this rule worked?"><p className="text-sm text-muted">{quote.name} needs about two years of trading before a track record means anything.</p></Card>;
  }
  const r = record.rules[strategy];
  const p = (x: number, digits = 1) => pct(x * 100, digits);
  const more = r.rule.yearly > r.hold.yearly;
  const safer = r.rule.worst > r.hold.worst;
  const table = (title: string, rule: Result, hold: Result) => (
    <tbody key={title}>
      <tr className="border-t border-line"><th colSpan={3} className="pb-1 pt-3 text-left text-xs font-normal text-muted">{title}</th></tr>
      <tr><td className="py-1 pr-3">{name}</td><td className="py-1 text-right font-medium">{p(rule.yearly)}</td><td className="py-1 text-right font-medium">{p(rule.worst, 0)}</td></tr>
      <tr><td className="pb-3 pr-3 pt-1">Just holding</td><td className="pb-3 pt-1 text-right">{p(hold.yearly)}</td><td className="pb-3 pt-1 text-right">{p(hold.worst, 0)}</td></tr>
    </tbody>
  );
  const few = r.after[0].buy.n < 20;
  return (
    <Card title="Has this rule worked?" aside={`${Math.round(record.years)} years, from ${day(record.from, true)}`}>
      <p className="text-sm">
        On {quote.name}, it made <strong>{more ? 'more' : 'less'}</strong> than holding and had a <strong>{safer ? 'smaller' : 'bigger'}</strong> worst drop.
        On average {Math.round(r.rule.invested * 100)}% of the money was invested, and it traded about {r.rule.trades < 1.5 ? 'once' : `${Math.round(r.rule.trades)} times`} a year.
      </p>
      <table className="mt-4 w-full text-sm tabular-nums">
        <thead className="text-xs text-muted"><tr><td /><th className="pb-1 text-right font-normal">Return a year</th><th className="pb-1 text-right font-normal">Worst drop</th></tr></thead>
        {table('Whole history', r.rule, r.hold)}
        {r.eras.map((e) => table(e.name, e.rule, e.hold))}
      </table>
      <table className="mt-3 w-full border-t border-line text-left text-sm tabular-nums">
        <thead className="text-xs text-muted">
          <tr><th className="pb-1 pt-3 font-normal">Average move over the next</th>{r.after.map((h) => <th key={h.days} className="pb-1 pt-3 text-right font-normal">{h.days} days</th>)}</tr>
        </thead>
        <tbody>
          {([['buy', 'After a buy signal'], ['any', 'After any day'], ['sell', 'After a sell signal']] as const).map(([k, label]) => (
            <tr key={k} className="border-t border-line">
              <td className="py-2 pr-3">{label}</td>
              {r.after.map((h) => (
                <td key={h.days} className="whitespace-nowrap py-2 pl-2 text-right">
                  {h[k].n ? <>{p(h[k].avg)} <span className="block text-xs text-muted">up {Math.round(h[k].up * 100)}%{k === 'any' ? '' : ` of ${h[k].n}`}</span></> : 'none'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted">
        Buys and sells at the next day&rsquo;s open and loses 0.1% on each trade. {quote.kind === 'index'
          ? 'Index prices leave out dividends, so holding really did better than this, and cash earns nothing here to keep it fair.'
          : 'Dividends are included, and cash earns the US Treasury bill rate while it waits.'} No taxes.
        {few && ` With only ${r.after[0].buy.n} buy signals, luck plays a big part.`}
      </p>
    </Card>
  );
}

/** All the rules side by side, over every symbol with enough history. */
export function RuleTable({ records, strategy }: { records: SymbolRecord[]; strategy: StrategyId }) {
  const mid = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
  };
  const rows = STRATEGIES.map((s) => {
    const all = records.map((r) => r.rules[s.id]);
    return {
      id: s.id, name: s.name, yearly: mid(all.map((x) => x.rule.yearly)), worst: mid(all.map((x) => x.rule.worst)),
      beat: all.filter((x) => x.rule.yearly > x.hold.yearly).length, safer: all.filter((x) => x.rule.worst > x.hold.worst).length,
    };
  });
  const hold = records.map((r) => r.rules.long.hold);
  const cell = 'py-2 pl-2 text-right';
  return (
    <div>
      <table className="w-full text-left text-sm tabular-nums text-ink">
        <thead className="align-bottom text-xs text-muted">
          <tr><th className="pb-1 font-normal">Rule</th><th className="pb-1 pl-2 text-right font-normal">Return a year</th><th className="pb-1 pl-2 text-right font-normal">Worst drop</th><th className="pb-1 pl-2 text-right font-normal">Beat holding</th><th className="pb-1 pl-2 text-right font-normal">Smaller drop</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={`border-t border-line ${r.id === strategy ? 'font-medium' : ''}`}>
              <td className="py-2">{r.name}</td><td className={cell}>{pct(r.yearly * 100, 0)}</td><td className={cell}>{pct(r.worst * 100, 0)}</td><td className={cell}>{r.beat} of {records.length}</td><td className={cell}>{r.safer} of {records.length}</td>
            </tr>
          ))}
          <tr className="border-t border-line"><td className="py-2">Just holding</td><td className={cell}>{pct(mid(hold.map((h) => h.yearly)) * 100, 0)}</td><td className={cell}>{pct(mid(hold.map((h) => h.worst)) * 100, 0)}</td><td className={cell} /><td className={cell} /></tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        Returns and drops are for the middle symbol on your list, over all the history there is. Your list is full of companies that turned
        out to be winners, which makes holding look better here than it could have felt at the time.
      </p>
    </div>
  );
}

export function Recent({ a, cur, strategyName }: { a: Analysis; cur: string; strategyName: string }) {
  const last = a.signals.slice(-8).reverse();
  const c = a.bars[a.bars.length - 1].c;
  return (
    <Card title="Recent signals" aside={strategyName}>
      {last.length === 0 ? <p className="text-sm text-muted">This rule hasn&rsquo;t fired yet.</p> : (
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

