'use client';

import { useEffect, useRef, useState } from 'react';
import { cap as capText, money } from './format';
import { STEPS, type Analysis, type CallKind, type Levels, type StrategyId, type SymbolRecord } from './signals';
import type { Quote } from './types';
import { CALLS, CallBadge, Change, GREEN, inkOf } from './ui';

export type Row = {
  quote: Quote; cap: number | null; a: Analysis | null;
  /** What each rule says about this symbol. */
  calls: { id: StrategyId; kind: CallKind }[];
  /** Every rule's results on this symbol; null when it's too new to have any. */
  record: SymbolRecord | null;
  /** Set only when a symbol has loaded but has too little history to analyze. */
  days?: number;
  /** Its price history couldn't be downloaded. */
  failed?: boolean;
};

/** Nothing left to wait for on this row. */
export const isDone = (r: Row) => !!(r.a || r.days || r.failed);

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
    <span className="block" role="img" aria-label={`Price ${money(price, currency)}. Stop ${money(l.stop, currency)}, buying range ${money(l.buy2, currency)} to ${money(l.buy1, currency)}, sell ${money(l.target1, currency)}.`}>
      <span className="relative block h-4">
        <span className="absolute inset-x-0 top-1.5 h-1 rounded-full bg-ink/10" />
        <span className="absolute top-1.5 h-1 rounded-full bg-emerald-600 dark:bg-emerald-400" style={{ left: at(l.buy2), right: `calc(100% - ${at(l.buy1)})` }} />
        <span className="absolute top-0.5 h-3 w-0.5 -translate-x-1/2 bg-red-600 dark:bg-red-400" style={{ left: at(l.stop) }} />
        <span className="absolute top-0.5 h-3 w-0.5 -translate-x-1/2 bg-ink" style={{ left: at(l.target1) }} />
        <span className="absolute top-0.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-surface bg-accent" style={{ left: at(price) }} />
      </span>
      {labels && (
        <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span><span className="mr-1.5 inline-block h-2.5 w-0.5 bg-red-600 dark:bg-red-400" />Stop</span>
          <span><span className="mr-1.5 inline-block h-1 w-3 rounded-full bg-emerald-600 align-middle dark:bg-emerald-400" />Buying range</span>
          <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-accent align-[-1px]" />Price now</span>
          <span><span className="mr-1.5 inline-block h-2.5 w-0.5 bg-ink" />Sell</span>
        </span>
      )}
    </span>
  );
}

/** Only the symbols that need a decision, so they are never lost in a long list. */
export function Today({ rows, ready, quiet, onPick }: { rows: Row[]; ready: boolean; /** What to say when nothing has fired. */ quiet: string; onPick: (id: string) => void }) {
  const act = rows
    .filter((r) => r.a && ['buy', 'sell', 'leanBuy'].includes(r.a.call.kind))
    .sort((x, y) => CALLS[x.a!.call.kind].order - CALLS[y.a!.call.kind].order);
  const [all, setAll] = useState(false);
  if (!ready) return <div className="h-11 animate-pulse rounded-lg bg-ink/5 motion-reduce:animate-none" />;
  if (!act.length) return <p className="py-2.5 text-sm text-muted">{quiet}</p>;
  const short = act.length > 6 && !all;
  return (
    <>
    <ul className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
      {(short ? act.slice(0, 5) : act).map(({ quote: q, a }) => {
        const { kind } = a!.call;
        const fired = kind === 'buy' || kind === 'sell';
        return (
          <li key={q.id}>
            <button type="button" onClick={() => onPick(q.id)}
              className="flex min-h-[2.75rem] w-full items-center gap-2.5 rounded-lg border border-line bg-surface py-1.5 pl-2 pr-3 text-left text-sm transition hover:border-ink/30 active:scale-[0.99]">
              <CallBadge kind={kind} />
              <span className="font-medium">{q.name}</span>
              <span className="ml-auto tabular-nums text-muted sm:ml-0">{a!.call.step ? `step ${a!.call.step} of ${STEPS}, ${money(q.price, q.currency)}` : fired ? `now, near ${money(q.price, q.currency)}` : a!.levels ? `at ${money(a!.levels.buy1, q.currency)}` : ''}</span>
            </button>
          </li>
        );
      })}
    </ul>
    {act.length > 6 && (
      <button type="button" className="mt-1 min-h-[2.5rem] text-sm text-accent" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${act.length}`}</button>
    )}
    </>
  );
}

/** The list runs indexes, then anything with a market cap, then funds. */
export const groupOf = (r: Row) => (r.quote.kind === 'index' ? 0 : r.cap != null ? 1 : 2);
const GROUPS = ['Indexes', 'Companies and crypto', 'Funds'];

export function List({ rows, selected, onPick }: { rows: Row[]; selected: string; onPick: (id: string) => void }) {
  const box = useRef<HTMLUListElement>(null);

  // On a wide screen the list scrolls by itself: keep the chosen row in view.
  useEffect(() => {
    const pane = box.current;
    const el = pane?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!pane || !el || pane.scrollHeight <= pane.clientHeight) return;
    const top = el.offsetTop - pane.offsetTop;
    if (top < pane.scrollTop) pane.scrollTop = top;
    else if (top + el.offsetHeight > pane.scrollTop + pane.clientHeight) pane.scrollTop = top + el.offsetHeight - pane.clientHeight;
  }, [selected]);

  return (
    <ul ref={box} className="card min-h-0 overflow-hidden !p-0 lg:overflow-y-auto">
      {rows.map((row, i) => {
        const { quote: q, a, cap, days, failed } = row;
        const group = groupOf(row);
        const l = a?.levels;
        const kind = a?.call.kind;
        const act = kind === 'buy' || kind === 'leanBuy';
        const on = q.id === selected;
        return (
          <li key={q.id} className="border-t border-line first:border-0">
            {(i === 0 || groupOf(rows[i - 1]) !== group) && (
              <p className="border-b border-line bg-ink/[0.03] px-4 py-1.5 text-xs text-muted">{GROUPS[group]}</p>
            )}
            <button
              type="button" onClick={() => onPick(q.id)} aria-current={on}
              className={`block w-full px-4 py-3 text-left transition-colors hover:bg-ink/[0.04] active:bg-ink/[0.07] focus-visible:-outline-offset-2 ${on ? 'lg:bg-accent/10' : ''}`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate font-semibold">
                  {q.name}
                  {cap != null && <span className="ml-1.5 text-xs font-normal tabular-nums text-muted">{capText(cap)}</span>}
                </span>
                {kind ? <CallBadge kind={kind} /> : days ? <span className="text-sm text-muted">Too new</span>
                  : failed ? <span className="text-sm text-muted">No history</span>
                  : <span className="h-6 w-16 animate-pulse rounded-md bg-ink/5 motion-reduce:animate-none"><span className="sr-only">Loading</span></span>}
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-4">
                <span className="whitespace-nowrap text-sm tabular-nums">{money(q.price, q.currency)} <span className="text-xs"><Change value={q.changePct} /></span></span>
                {l && <span className="w-28 shrink-0"><PriceTrack levels={l} price={q.price} currency={q.currency} /></span>}
              </span>
              {l ? (
                <span className="mt-1 grid grid-cols-3 gap-x-2 text-xs tabular-nums">
                  <span><span className="text-muted">Buy </span><span className={act ? `font-medium ${GREEN}` : ''}>{kind === 'buy' ? 'now' : money(l.buy1, q.currency)}</span></span>
                  <span className="text-center"><span className="text-muted">Sell </span><span className={kind === 'sell' ? `font-medium ${inkOf('bad')}` : ''}>{kind === 'sell' ? 'now' : money(l.target1, q.currency)}</span></span>
                  <span className="text-right"><span className="text-muted">Stop </span>{money(l.stop, q.currency)}</span>
                </span>
              ) : a ? (
                <span className="mt-1 block text-xs text-muted">{a.call.why}</span>
              ) : !days ? <span className="mt-1 block h-4" /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Phone only: back to the list, and every other symbol one tap away. */
export function TopStrip({ rows, selected, onPick, onBack }: {
  rows: Row[]; selected: string; onPick: (id: string) => void; onBack: () => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const seen = useRef(false);
  const ready = rows.every((r) => r.a || r.days); // the marks widen the names, so center again once they're in
  useEffect(() => {
    const box = strip.current;
    const el = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box && el) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: seen.current ? 'smooth' : 'auto' });
    seen.current = ready;
  }, [selected, ready]);
  return (
    <div className="sticky top-0 z-20 -mx-5 mb-4 flex items-center gap-2 border-b border-line bg-bg/95 py-2 pl-3 backdrop-blur lg:hidden">
      <h1 className="sr-only">Market Signals</h1>
      <button type="button" onClick={onBack} className="flex h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-accent active:bg-ink/5">
        <span aria-hidden className="text-lg leading-none">‹</span> List
      </button>
      <div ref={strip} className="relative flex min-w-0 flex-1 gap-1.5 overflow-x-auto pr-5 [scrollbar-width:none]" role="group" aria-label="Symbol">
        {rows.map(({ quote: q, a }) => {
          const on = q.id === selected;
          return (
            <button key={q.id} type="button" aria-pressed={on} onClick={() => onPick(q.id)}
              className={`h-10 shrink-0 whitespace-nowrap rounded-lg px-3 text-sm ${on ? 'bg-ink/10 font-medium' : 'text-muted active:bg-ink/5'}`}>
              {a && <Mark kind={a.call.kind} />}{q.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const Mark = ({ kind }: { kind: CallKind }) => (
  <span className={`mr-1.5 ${inkOf(CALLS[kind].tone)}`}><span aria-hidden>{CALLS[kind].mark}</span><span className="sr-only">{CALLS[kind].text}, </span></span>
);

/** Phone only: previous and next, where a thumb already is. */
export function BottomBar({ rows, selected, onPick }: { rows: Row[]; selected: string; onPick: (id: string) => void }) {
  const i = Math.max(0, rows.findIndex((r) => r.quote.id === selected));
  const [prev, next] = [rows[i - 1], rows[i + 1]];
  const side = 'flex h-12 min-w-0 flex-1 items-center gap-2 rounded-lg px-3 text-sm active:bg-ink/5 disabled:opacity-0';
  return (
    <nav aria-label="Previous and next symbol" className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-line bg-bg/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <button type="button" className={side} disabled={!prev} onClick={() => prev && onPick(prev.quote.id)}>
        <span aria-hidden className="text-lg text-muted">‹</span><span className="sr-only">Previous: </span>
        <span className="truncate">{prev?.a && <Mark kind={prev.a.call.kind} />}{prev?.quote.name}</span>
      </button>
      <span className="shrink-0 text-xs tabular-nums text-muted">{i + 1} of {rows.length}</span>
      <button type="button" className={`${side} justify-end`} disabled={!next} onClick={() => next && onPick(next.quote.id)}>
        <span className="sr-only">Next: </span>
        <span className="truncate">{next?.a && <Mark kind={next.a.call.kind} />}{next?.quote.name}</span>
        <span aria-hidden className="text-lg text-muted">›</span>
      </button>
    </nav>
  );
}
