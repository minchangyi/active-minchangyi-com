'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bar, Ind, Levels, Signal } from './signals';
import { day, money } from './format';

export type Show = { averages: boolean; bands: boolean; signals: boolean; levels: boolean; log: boolean };

type Props = {
  bars: Bar[]; ind: Ind; signals: Signal[]; levels: Levels | null; show: Show;
  /** Index of the first and last bar on screen. */
  from: number; to: number; currency: string; label: string;
};

const PRICE_H = 300;
const VOL_H = 44;
const RSI_H = 76;
const GAP = 22;
const TOP = 10;
const H = TOP + PRICE_H + GAP + VOL_H + GAP + RSI_H + 20;

const LINES = [
  { key: 'ma20', name: '20-bar average', cls: 'stroke-[#2a78d6] dark:stroke-[#3987e5]', bg: 'bg-[#2a78d6] dark:bg-[#3987e5]' },
  { key: 'ma60', name: '60-bar average', cls: 'stroke-[#eb6834] dark:stroke-[#d95926]', bg: 'bg-[#eb6834] dark:bg-[#d95926]' },
  { key: 'ma100', name: '100-bar average', cls: 'stroke-[#4a3aa7] dark:stroke-[#9085e9]', bg: 'bg-[#4a3aa7] dark:bg-[#9085e9]' },
] as const;

const UP = 'stroke-emerald-600 dark:stroke-emerald-400';
const DOWN = 'stroke-red-600 fill-red-600 dark:stroke-red-400 dark:fill-red-400';

export function Chart({ bars, ind, signals, levels, show, from, to, currency, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const g = useMemo(() => {
    if (!width) return null;
    const n = to - from + 1;
    const right = 62;
    const plot = width - right;
    const step = plot / n;
    const x = (i: number) => (i - from + 0.5) * step;
    const view = bars.slice(from, to + 1);

    let lo = Math.min(...view.map((b) => b.l));
    let hi = Math.max(...view.map((b) => b.h));
    const lv = show.levels && levels
      ? [
          { name: 'Sell 2', v: levels.target2, tone: 'up' },
          { name: 'Sell 1', v: levels.target1, tone: 'up' },
          { name: 'Buy 1', v: levels.buy1, tone: 'mid' },
          { name: 'Buy 2', v: levels.buy2, tone: 'mid' },
          { name: 'Stop', v: levels.stop, tone: 'down' },
        ]
      : [];
    for (const l of lv) {
      lo = Math.min(lo, l.v);
      hi = Math.max(hi, l.v);
    }
    const f = show.log ? Math.log : (v: number) => v;
    const inv = show.log ? Math.exp : (v: number) => v;
    const pad = (f(hi) - f(lo)) * 0.05 || 1;
    const a = f(lo) - pad;
    const b = f(hi) + pad;
    const y = (v: number) => TOP + PRICE_H * (1 - (f(v) - a) / (b - a));

    const line = (xs: (number | null)[]) => {
      let d = '';
      let pen = false;
      for (let i = from; i <= to; i++) {
        const v = xs[i];
        if (v == null) { pen = false; continue; }
        d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${Math.min(TOP + PRICE_H, Math.max(TOP, y(v))).toFixed(1)}`;
        pen = true;
      }
      return d;
    };

    // Candles while there is room for them, otherwise a plain closing line.
    const candles = step >= 2;
    const body = Math.max(1, Math.min(9, step * 0.62));
    let up = '';
    let down = '';
    let volUp = '';
    let volDown = '';
    const volTop = TOP + PRICE_H + GAP;
    const volMax = Math.max(1, ...view.map((v) => v.v));
    for (let i = from; i <= to; i++) {
      const q = bars[i];
      const cx = x(i);
      const isUp = q.c >= q.o;
      if (candles) {
        const [t, m] = [y(Math.max(q.o, q.c)), y(Math.min(q.o, q.c))];
        const height = Math.max(m - t, 0.8);
        const d = `M${cx.toFixed(1)} ${y(q.h).toFixed(1)}V${t.toFixed(1)}M${cx.toFixed(1)} ${(t + height).toFixed(1)}V${Math.max(y(q.l), t + height).toFixed(1)}M${(cx - body / 2).toFixed(1)} ${t.toFixed(1)}h${body.toFixed(1)}v${height.toFixed(1)}h${(-body).toFixed(1)}z`;
        if (isUp) up += d; else down += d;
      }
      const vh = (q.v / volMax) * VOL_H;
      const vw = Math.max(0.6, Math.min(9, step * 0.62));
      const vd = `M${(cx - vw / 2).toFixed(1)} ${(volTop + VOL_H - vh).toFixed(1)}h${vw.toFixed(1)}v${vh.toFixed(1)}h${(-vw).toFixed(1)}z`;
      if (isUp) volUp += vd; else volDown += vd;
    }

    let band = '';
    if (show.bands) {
      const top: string[] = [];
      const bottom: string[] = [];
      for (let i = from; i <= to; i++) {
        if (ind.up[i] == null) continue;
        const cl = (v: number) => Math.min(TOP + PRICE_H, Math.max(TOP, y(v))).toFixed(1);
        top.push(`${x(i).toFixed(1)} ${cl(ind.up[i]!)}`);
        bottom.unshift(`${x(i).toFixed(1)} ${cl(Math.max(ind.lo[i]!, 1e-6))}`);
      }
      if (top.length) band = `M${[...top, ...bottom].join('L')}Z`;
    }

    const rsiTop = volTop + VOL_H + GAP;
    const ry = (v: number) => rsiTop + RSI_H * (1 - v / 100);
    let rsi = '';
    for (let i = from; i <= to; i++) {
      const v = ind.rsi[i];
      if (v != null) rsi += `${rsi ? 'L' : 'M'}${x(i).toFixed(1)} ${ry(v).toFixed(1)}`;
    }

    // Right-hand labels, nudged apart so they never overlap.
    const tags = lv.map((l) => ({ ...l, line: y(l.v), at: y(l.v) })).sort((p, q) => p.at - q.at);
    for (let i = 1; i < tags.length; i++) tags[i].at = Math.max(tags[i].at, tags[i - 1].at + 23);
    const over = tags.length ? tags[tags.length - 1].at - (TOP + PRICE_H) : 0;
    if (over > 0) {
      tags[tags.length - 1].at -= over;
      for (let i = tags.length - 2; i >= 0; i--) tags[i].at = Math.min(tags[i].at, tags[i + 1].at - 23);
    }

    const grid = [0.1, 0.37, 0.63, 0.9].map((k) => inv(a + (b - a) * k));
    const marks = show.signals ? signals.filter((s) => s.i >= from && s.i <= to) : [];
    return { plot, step, x, y, up, down, volUp, volDown, volTop, band, line, candles, rsi, rsiTop, ry, tags, grid, marks };
  }, [bars, ind, signals, levels, show, from, to, width]);

  const pick = (clientX: number) => {
    if (!g || !box.current) return;
    const px = clientX - box.current.getBoundingClientRect().left;
    setHover(px < 0 || px > g.plot ? null : Math.min(to, Math.max(from, from + Math.floor(px / g.step))));
  };

  const at = hover != null && hover >= from && hover <= to ? hover : to;
  const q = bars[at];
  const text = 'fill-muted text-[10px]';

  return (
    <div>
      <div className="mb-2 flex min-h-[2.5rem] flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs tabular-nums text-muted">
        <span className="font-medium text-ink">{day(q.d, true)}</span>
        <span>Open {money(q.o, currency)}</span>
        <span>High {money(q.h, currency)}</span>
        <span>Low {money(q.l, currency)}</span>
        <span className="text-ink">Close {money(q.c, currency)}</span>
        {ind.rsi[at] != null && <span>RSI {ind.rsi[at]!.toFixed(0)}</span>}
      </div>

      <div
        ref={box}
        className="select-none"
        style={{ height: H, touchAction: 'pan-y' }}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        {g && (
          <svg width={width} height={H} role="img" aria-label={label}>
            {g.grid.map((v) => (
              <line key={v} x1={0} x2={g.plot} y1={g.y(v)} y2={g.y(v)} className="stroke-line" />
            ))}
            {g.band && <path d={g.band} className="fill-ink/[0.05] stroke-ink/20" strokeWidth={1} />}

            {g.tags.map((l) => (
              <g key={l.name}>
                <line
                  x1={0} x2={g.plot} y1={l.line} y2={l.line} strokeDasharray="4 4" strokeWidth={1}
                  className={l.tone === 'up' ? 'stroke-emerald-600 dark:stroke-emerald-400' : l.tone === 'down' ? 'stroke-red-600 dark:stroke-red-400' : 'stroke-ink/50'}
                />
                <line x1={g.plot} x2={g.plot + 6} y1={l.line} y2={l.at} className="stroke-ink/40" />
                <text x={g.plot + 8} y={l.at - 1} className="fill-ink text-[10px] font-medium">{l.name}</text>
                <text x={g.plot + 8} y={l.at + 10} className={`${text} tabular-nums`}>{money(l.v, currency)}</text>
              </g>
            ))}

            {g.candles ? (
              <>
                <path d={g.up} fill="none" strokeWidth={1} className={UP} />
                <path d={g.down} strokeWidth={1} className={DOWN} />
              </>
            ) : (
              <path d={g.line(bars.map((b) => b.c))} fill="none" strokeWidth={1.5} className="stroke-ink" />
            )}

            {show.averages && LINES.map((l) => (
              <path key={l.key} d={g.line(ind[l.key])} fill="none" strokeWidth={1.75} strokeLinejoin="round" className={l.cls} />
            ))}

            {g.marks.map((s) => {
              const b = bars[s.i];
              const buy = s.side === 'buy';
              const cx = g.x(s.i);
              const cy = buy ? Math.min(g.y(b.l) + 6, TOP + PRICE_H - 8) : Math.max(g.y(b.h) - 6, 9);
              return (
                <path
                  key={`${s.side}${s.i}`} strokeWidth={s.size ? 0.75 : 1.5}
                  d={!buy ? `M${cx} ${cy}l5.5 -9h-11z` : s.size ? `M${cx} ${cy}l3.5 6h-7z` : `M${cx} ${cy}l5.5 9h-11z`}
                  className={buy ? 'fill-emerald-600 stroke-surface dark:fill-emerald-400' : 'fill-red-600 stroke-surface dark:fill-red-400'}
                >
                  <title>{`${buy ? 'Buy' : 'Sell'} signal, ${day(b.d, true)}: ${s.note}`}</title>
                </path>
              );
            })}

            {/* Drawn after the lines, with a halo, so a line never strikes through a price. */}
            {g.grid.map((v) => (
              <text key={v} x={2} y={g.y(v) - 3} strokeWidth={3} strokeLinejoin="round" className={`${text} stroke-surface [paint-order:stroke]`}>{money(v, currency)}</text>
            ))}

            <text x={2} y={g.volTop - 5} className={text}>Volume</text>
            <path d={g.volUp} className="fill-emerald-600/50 dark:fill-emerald-400/50" />
            <path d={g.volDown} className="fill-red-600/50 dark:fill-red-400/50" />

            <text x={2} y={g.rsiTop - 5} className={text}>RSI 14</text>
            {[70, 30].map((v) => (
              <g key={v}>
                <line x1={0} x2={g.plot} y1={g.ry(v)} y2={g.ry(v)} strokeDasharray="3 4" className="stroke-ink/30" />
                <text x={g.plot + 8} y={g.ry(v) + 3} className={text}>{v}</text>
              </g>
            ))}
            <path d={g.rsi} fill="none" strokeWidth={1.5} className="stroke-ink" />

            <text x={0} y={H - 4} className={text}>{day(bars[from].d, true)}</text>
            <text x={g.plot} y={H - 4} textAnchor="end" className={text}>{day(bars[to].d, true)}</text>

            {hover != null && at === hover && (
              <line x1={g.x(hover)} x2={g.x(hover)} y1={TOP} y2={g.rsiTop + RSI_H} className="stroke-ink/50" />
            )}
          </svg>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {show.averages && LINES.map((l) => (
          <span key={l.key} className="inline-flex items-center gap-1.5">
            <span className={`h-0.5 w-4 ${l.bg}`} />{l.name}
          </span>
        ))}
        {show.bands && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-4 border border-ink/20 bg-ink/[0.05]" />Bollinger band
          </span>
        )}
        {show.signals && (
          <>
            <span><span className="text-emerald-600 dark:text-emerald-400">▲</span> Buy signal</span>
            <span><span className="text-red-600 dark:text-red-400">▼</span> Sell signal</span>
          </>
        )}
      </div>
    </div>
  );
}
