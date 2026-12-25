'use client';

import { useEffect, useRef } from 'react';
import { cap as capText, money, pct } from './format';
import type { Analysis, CallKind, Levels } from './signals';
import type { Quote } from './types';
import { CALLS, CallBadge, Change, inkOf } from './ui';

/** `days` is set only when a symbol has loaded but has too little history to analyze. */
export type Row = { quote: Quote; a: Analysis | null; clash: boolean; days?: number; cap: number | null };

/**
 * Stop on the left, sell price on the right, today's price as the dot. The green
 * stretch is the buying range, so a dot inside it means the price is there now.
 */
export function PriceTrack({ levels: l, price, currency, labels }: {
  levels: Levels; price: number; currency: string; labels?: boolean;
}) {
  const lo = Math.min(l.stop, price);
  const hi = Math.max(l.target1, price);
  const at = (v: number) => `${(3 + (94 * (v - lo)) / (hi - lo || 1)).toFixed(2)}%`;
  return (
    <div role="img" aria-label={`Price ${money(price, currency)}. Stop ${money(l.stop, currency)}, buying range ${money(l.buy2, currency)} to ${money(l.buy1, currency)}, sell ${money(l.target1, currency)}.`}>
      <div className="relative h-4">
        <span className="absolute inset-x-0 top-1.5 h-1 rounded-full bg-ink/10" />
        <span className="absolute top-1.5 h-1 rounded-full bg-emerald-600 dark:bg-emerald-400" style={{ left: at(l.buy2), right: `calc(100% - ${at(l.buy1)})` }} />
        <span className="absolute top-0.5 h-3 w-0.5 -translate-x-1/2 bg-red-600 dark:bg-red-400" style={{ left: at(l.stop) }} />
        <span className="absolute top-0.5 h-3 w-0.5 -translate-x-1/2 bg-ink" style={{ left: at(l.target1) }} />
        <span className="absolute top-0.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-surface bg-accent" style={{ left: at(price) }} />
      </div>
      {labels && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span><span className="mr-1.5 inline-block h-2.5 w-0.5 bg-red-600 dark:bg-red-400" />Stop</span>
          <span><span className="mr-1.5 inline-block h-1 w-3 rounded-full bg-emerald-600 align-middle dark:bg-emerald-400" />Buying range</span>
          <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-accent align-[-1px]" />Price now</span>
          <span><span className="mr-1.5 inline-block h-2.5 w-0.5 bg-ink" />Sell</span>
        </div>
      )}
    </div>
  );
}

function Point({ name, value, sub, className = '' }: { name: string; value: string; sub: string; className?: string }) {
  return (
    <span className="block tabular-nums">
      <span className="block text-xs text-muted lg:sr-only">{name}</span>
      <span className={`block font-medium ${className}`}>{value}</span>
      <span className="block text-xs text-muted">{sub}</span>
    </span>
  );
}

const COLS = 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.35fr)_repeat(3,minmax(0,1fr))_minmax(0,1.3fr)]';

export function Board({ rows, selected, onPick }: { rows: Row[]; selected: string; onPick: (id: string) => void }) {
  return (
    <div className="card overflow-hidden !p-0">
      <div aria-hidden className={`hidden gap-4 border-b border-line px-5 py-2.5 text-xs text-muted lg:grid ${COLS}`}>
        <span>Symbol, by market cap</span><span>Call</span><span>Buy at</span><span>Sell at</span><span>Stop</span><span>Stop to sell</span>
      </div>
      <ul>
        {rows.map(({ quote: q, a, clash, days, cap }, i) => {
          const l = a?.levels;
          const kind = a?.call.kind;
          const gap = (v: number) => pct((v / q.price - 1) * 100);
          return (
            <li key={q.id} className="border-t border-line first:border-0">
              {cap == null && (i === 0 || rows[i - 1].cap != null) && (
                <p className="border-b border-line bg-ink/[0.03] px-4 py-1.5 text-xs text-muted lg:px-5">Indexes and funds</p>
              )}
              <button
                type="button" onClick={() => onPick(q.id)} aria-current={q.id === selected || undefined}
                className={`grid w-full grid-cols-3 items-center gap-x-3 gap-y-2 px-4 py-3 text-left text-sm transition hover:bg-ink/[0.04] lg:gap-4 lg:px-5 ${COLS} ${q.id === selected ? 'bg-accent/[0.08]' : ''}`}
              >
                <span className="col-span-2 min-w-0 lg:col-span-1">
                  <span className="block truncate font-semibold">{q.name}{cap != null && <span className="ml-2 text-xs font-normal tabular-nums text-muted">{capText(cap)}</span>}</span>
                  <span className="block text-xs tabular-nums"><span className="text-sm">{money(q.price, q.currency)}</span> <Change value={q.changePct} /></span>
                </span>
                <span className="justify-self-end lg:justify-self-start">
                  {kind ? <CallBadge kind={kind} /> : <span className="text-xs text-muted">{days ? 'Too new' : 'Loading…'}</span>}
                </span>
                {a && !l && <span className="col-span-3 text-xs text-muted lg:col-span-4">{a.call.why}, so no prices yet</span>}
                {a && l && (
                  <>
                    <Point name="Buy at" className={kind === 'avoid' || kind === 'sell' ? '' : inkOf('good')} value={kind === 'buy' ? 'Now' : money(l.buy1, q.currency)} sub={kind === 'buy' ? 'signal fired' : gap(l.buy1)} />
                    <Point name="Sell at" value={kind === 'sell' ? 'Now' : money(l.target1, q.currency)} sub={kind === 'sell' ? 'signal fired' : gap(l.target1)} />
                    <Point name="Stop" className={inkOf('bad')} value={money(l.stop, q.currency)} sub={gap(l.stop)} />
                    <span className="col-span-3 lg:col-span-1">
                      <PriceTrack levels={l} price={q.price} currency={q.currency} />
                      <span className="mt-0.5 block text-xs text-muted">{a.call.why}{clash && ' · rules disagree'}</span>
                    </span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Stays at the top of the screen while you read, so the next symbol is one tap away. */
export function Switcher({ rows, selected, onPick }: { rows: Row[]; selected: string; onPick: (id: string) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const i = Math.max(0, rows.findIndex((r) => r.quote.id === selected));
  const step = (by: number) => onPick(rows[(i + by + rows.length) % rows.length].quote.id);

  // Keep the chosen symbol in view without moving the page itself.
  useEffect(() => {
    const box = strip.current;
    const el = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box && el) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }, [selected]);

  const arrow = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line text-lg hover:bg-ink/[0.04]';
  return (
    <div className="sticky top-0 z-20 -mx-5 flex items-center gap-2 border-b border-line bg-bg/95 px-5 py-2 backdrop-blur">
      <button type="button" className={arrow} aria-label="Previous symbol" onClick={() => step(-1)}>‹</button>
      <div ref={strip} className="relative flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Symbol">
        {rows.map(({ quote: q, a }) => {
          const kind: CallKind | undefined = a?.call.kind;
          const on = q.id === selected;
          return (
            <button
              key={q.id} type="button" aria-pressed={on} onClick={() => onPick(q.id)}
              className={`h-10 shrink-0 whitespace-nowrap rounded-lg border px-3 text-sm ${on ? 'border-accent bg-accent/10 font-medium' : 'border-line text-muted hover:text-ink'}`}
            >
              {kind && <span className={`mr-1.5 ${inkOf(CALLS[kind].tone)}`}><span aria-hidden>{CALLS[kind].mark}</span><span className="sr-only">{CALLS[kind].text}</span></span>}
              {q.name}
            </button>
          );
        })}
      </div>
      <button type="button" className={arrow} aria-label="Next symbol" onClick={() => step(1)}>›</button>
    </div>
  );
}
