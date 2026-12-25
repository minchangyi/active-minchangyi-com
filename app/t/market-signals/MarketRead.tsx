'use client';

import { useMemo, useState } from 'react';
import type { Row } from './Board';
import { money, pct } from './format';
import { breadth, headline, payoff, threeMonths, ties, type Breadth, type Tie } from './read';
import { findSignals, longTrendLine, sma, type MacroRead } from './signals';
import type { Quote } from './types';
import { CallBadge, Card, GREEN, RED, inkOf } from './ui';

const p = (x: number) => pct(x * 100, 1);

function Count({ b, label }: { b: Breadth; label: string }) {
  const change = b.above - b.before;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="tabular-nums"><span className="font-semibold">{b.above}</span> <span className="text-muted">of {b.of}</span></span>
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-ink/10">
        <div className="h-full rounded-full bg-accent" style={{ width: `${(100 * b.above) / (b.of || 1)}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted">{change === 0 ? 'Same as a month ago' : `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than a month ago`}</p>
    </div>
  );
}

export function MarketRead({ rows, macro, onPick, children }: {
  rows: Row[]; macro: { q: Quote; value: string; read: MacroRead }[]; onPick: (id: string) => void;
  /** Shown right after the headline card. */
  children?: React.ReactNode;
}) {
  const [all, setAll] = useState(false);
  const ready = rows.length > 0 && rows.every((r) => r.a || r.days);
  const d = useMemo(() => {
    if (!ready) return null;
    const series = rows.flatMap((r) => (r.a ? [r.a.bars] : []));
    const [short, mid, long] = [20, 50, 200].map((n) => breadth(series, n));
    const nasdaq = rows.find((r) => r.quote.id === 'ixic')?.a?.bars;
    const sp = rows.find((r) => r.quote.id === 'spx')?.a;
    const spx = sp?.bars;
    const base = spx ? threeMonths(spx) : null;
    const strength = base == null ? [] : rows
      .filter((r) => r.a && r.quote.kind !== 'index')
      .flatMap((r) => { const x = threeMonths(r.a!.bars); return x == null ? [] : [{ id: r.quote.id, name: r.quote.name, gap: x - base }]; })
      .sort((x, y) => y.gap - x.gap);
    return {
      short, mid, long, head: headline(short, long), base, strength, spx,
      ties: nasdaq ? ties(rows, nasdaq) : { each: [], pairs: [] },
      up: sp ? findSignals(sp.bars, sp.ind, 'long').at(-1)?.side === 'buy' : false,
      pay: rows.flatMap((r) => { const x = payoff(r); return x && r.quote.kind !== 'index' ? [{ r, ...x }] : []; }).sort((x, y) => y.ratio - x.ratio),
    };
  }, [rows, ready]);

  if (!d) return <div className="card h-64 animate-pulse motion-reduce:animate-none" aria-label="Loading the market read" />;

  const by = (id: string) => macro.find((m) => m.q.id === id)?.q.price;
  const [ten, vix] = [by('us10y'), by('vix')];
  const s = d.spx?.[d.spx.length - 1].c;
  const avg = d.spx ? sma(d.spx.slice(-200).map((b) => b.c), 200).at(-1) : null;
  const line = d.spx ? longTrendLine(d.spx) : null;
  const watch: [string, string][] = [];
  if (s && avg) watch.push(['S&P 500 and its 200-day average', `${money(avg)} is the line. It's ${p(Math.abs(s / avg - 1)).slice(1)} ${s > avg ? 'above, so a drop through it would weaken the picture.' : 'below, so a move back over it would strengthen the picture.'}`]);
  if (s && line) watch.push(['S&P 500 at the end of the month', `Ending ${d.up ? 'below' : 'above'} ${money(line)} would turn the Long trend rule to ${d.up ? 'Sell' : 'Buy'}. It's at ${money(s)} now.`]);
  if (ten) watch.push(['US 10-year yield', ten >= 5 ? `${ten.toFixed(2)}%. Back under 5% would ease the pressure on growth stocks.` : `${ten.toFixed(2)}%. Over 5% would add pressure on growth stocks.`]);
  if (vix) watch.push(['VIX', vix < 22 ? `${vix.toFixed(1)}, ${vix < 18 ? 'calm' : 'ordinary'}. Over 22 would mean nerves are back.` : `${vix.toFixed(1)}, tense. Under 22 would mean things are settling.`]);

  const most = Math.max(...d.strength.map((x) => Math.abs(x.gap)), 0.01);
  const lead = d.strength.slice(0, 5);
  const lag = d.strength.slice(-5).filter((x) => !lead.includes(x));
  const groups: [string, string, Tie[]][] = [
    ['Bigger swings than the Nasdaq', 'Owning several of these is closer to one large bet than several.', d.ties.each.filter((t) => t.link >= 0.4 && t.beta >= 1.5)],
    ['Moves with the Nasdaq', 'Similar direction, similar size.', d.ties.each.filter((t) => t.link >= 0.4 && t.beta < 1.5)],
    ['Loosely tied to the Nasdaq', 'The Nasdaq explains little of these. They can still move with each other.', d.ties.each.filter((t) => t.link < 0.4)],
  ];
  const live = d.pay.filter((x) => ['buy', 'leanBuy'].includes(x.r.a!.call.kind));
  const shown = all ? d.pay : [...live, ...d.pay.filter((x) => !live.includes(x))].slice(0, Math.max(6, live.length));
  const chip = 'min-h-[2.25rem] rounded-lg border border-line px-3 py-1.5 text-sm transition hover:border-ink/30 active:scale-[0.98]';

  const strengthRows = (list: typeof lead) => list.map((x) => (
    <li key={x.id}>
      <button type="button" onClick={() => onPick(x.id)} className="grid min-h-[2.25rem] w-full grid-cols-[minmax(0,8rem)_minmax(0,1fr)_3.75rem] items-center gap-2 rounded-md text-left text-sm hover:bg-ink/[0.04]">
        <span className="truncate">{x.name}</span>
        <span aria-hidden className="relative h-2">
          <span className="absolute inset-y-[-4px] left-1/2 w-px bg-ink/25" />
          <span className={`absolute inset-y-0 ${x.gap >= 0 ? 'left-1/2 rounded-r-full bg-emerald-600 dark:bg-emerald-400' : 'right-1/2 rounded-l-full bg-red-600 dark:bg-red-400'}`} style={{ width: `${(50 * Math.abs(x.gap)) / most}%` }} />
        </span>
        <span className="text-right tabular-nums">{pct(x.gap * 100, 0)}</span>
      </button>
    </li>
  ));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card title="Market read" aside="From your list" className="lg:col-span-2">
        <p className={`text-xl font-semibold ${inkOf(d.head.tone)}`}>{d.head.title}</p>
        <p className="mt-1 max-w-prose text-sm text-muted">{d.head.text}</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          <Count b={d.short} label="Above 20-day average" />
          <Count b={d.mid} label="Above 50-day average" />
          <Count b={d.long} label="Above 200-day average" />
        </div>
      </Card>

      {children}

      <Card title="What would change this">
        <dl className="text-sm">
          {watch.map(([name, text]) => (
            <div key={name} className="border-t border-line py-2.5 first:border-0 first:pt-0 last:pb-0">
              <dt className="font-medium">{name}</dt><dd className="mt-0.5 text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Stronger or weaker than the S&amp;P 500" aside="Past 3 months">
        {d.base != null && <p className="mb-3 text-sm text-muted">The S&amp;P 500 itself moved {p(d.base)}. These are the gaps from that, in percentage points.</p>}
        <ul>{strengthRows(lead)}</ul>
        {lag.length > 0 && <ul className="mt-2 border-t border-line pt-2">{strengthRows(lag)}</ul>}
      </Card>

      <Card title="What moves together" aside="Past year, week by week">
        <div className="space-y-5">
          {groups.map(([name, text, list]) => (
            <div key={name}>
              <p className="text-sm font-medium">{name}</p>
              <p className="text-sm text-muted">{text}</p>
              {list.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[...list].sort((x, y) => y.beta - x.beta).map((t) => (
                    <button key={t.id} type="button" className={chip} onClick={() => onPick(t.id)}>{t.name} <span className="text-xs tabular-nums text-muted">{t.beta.toFixed(1).replace('-0.0', '0.0').replace('-', '−')}×</span></button>
                  ))}
                </div>
              ) : <p className="mt-1 text-sm">None right now.</p>}
            </div>
          ))}
        </div>
        {d.ties.pairs.length > 0 && (
          <div className="mt-5 border-t border-line pt-4 text-sm">
            <p className="font-medium">Closest pairs</p>
            <p className="text-muted">Holding both adds little variety. 1.00 would be moving in lockstep.</p>
            <ul className="mt-2">
              {d.ties.pairs.slice(0, 5).map((x) => (
                <li key={x.a.id + x.b.id} className="flex justify-between gap-3 py-1"><span>{x.a.name} and {x.b.name}</span><span className="tabular-nums">{x.link.toFixed(2)}</span></li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-4 text-xs text-muted">2.0× means it has tended to move 2% when the Nasdaq moved 1%. New listings need 20 weeks to appear here.</p>
      </Card>

      <Card title="Reward against risk" aside="From each first buy price">
        <p className="text-sm text-muted">Above 1.0×, the sell price is further away than the stop. It says nothing about which one is likelier.</p>
        <table className="mt-3 w-full text-left text-sm tabular-nums">
          <thead className="text-xs text-muted">
            <tr><th className="py-1 font-normal">Symbol</th><th className="py-1 text-right font-normal">To sell</th><th className="py-1 text-right font-normal">To stop</th><th className="py-1 text-right font-normal">Ratio</th></tr>
          </thead>
          <tbody>
            {shown.map(({ r, up, down, ratio }) => (
              <tr key={r.quote.id} className="border-t border-line">
                <td className="py-1.5 pr-2">
                  <button type="button" className="flex min-h-[2rem] flex-wrap items-center gap-x-2 gap-y-1 text-left hover:underline" onClick={() => onPick(r.quote.id)}>
                    <span>{r.quote.name}</span>{live.some((x) => x.r === r) && <CallBadge kind={r.a!.call.kind} />}
                  </button>
                </td>
                <td className="py-1.5 text-right">{p(up)}</td><td className="py-1.5 pl-3 text-right">{p(-down)}</td>
                <td className={`py-1.5 pl-3 text-right font-medium ${ratio >= 1 ? GREEN : RED}`}>{ratio.toFixed(1)}×</td>
              </tr>
            ))}
          </tbody>
        </table>
        {d.pay.length > shown.length || all ? (
          <button type="button" className="mt-2 min-h-[2.5rem] text-sm text-accent" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${d.pay.length}`}</button>
        ) : null}
      </Card>
    </div>
  );
}
