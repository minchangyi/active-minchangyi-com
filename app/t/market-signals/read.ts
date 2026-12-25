/** Works out the Market read: what the whole list is doing, not one symbol. No React. */
import { resample, sma, type Bar, type Tone } from './signals';
import type { Row } from './Board';

export type Breadth = { days: number; above: number; of: number; before: number };

/** How many symbols sit above their own average now, and how many did about a month ago. */
export function breadth(all: Bar[][], days: number): Breadth {
  const count = (back: number) => {
    let above = 0;
    let of = 0;
    for (const bars of all) {
      const c = bars.map((b) => b.c);
      const i = c.length - 1 - back;
      const m = i >= 0 ? sma(c.slice(0, i + 1).slice(-days), days).at(-1) : null;
      if (m == null) continue;
      of++;
      if (c[i] > m) above++;
    }
    return { above, of };
  };
  return { days, ...count(0), before: count(21).above };
}

export function headline(short: Breadth, long: Breadth): { title: string; text: string; tone: Tone } {
  const s = short.above / (short.of || 1);
  const l = long.above / (long.of || 1);
  if (s >= 0.6 && l >= 0.6) return { tone: 'good', title: 'Rising broadly', text: 'Most of your list is above both its short and long averages.' };
  if (s >= 0.6) return { tone: 'mixed', title: 'Rebounding, not repaired', text: `Most of your list has turned up lately, but ${l < 0.5 ? 'most of it is still below' : 'only about half of it is above'} its long average.` };
  if (l >= 0.6) return { tone: 'mixed', title: 'Dipping in an uptrend', text: `${s < 0.5 ? 'Most' : 'Almost half'} of your list has slipped lately, but the longer trend is still up.` };
  if (s < 0.4 && l < 0.4) return { tone: 'bad', title: 'Falling broadly', text: 'Most of your list is below both its short and long averages.' };
  return { tone: 'mixed', title: 'Mixed', text: 'Your list is split, with no clear direction.' };
}

/** Change since the close about three months ago. */
export function threeMonths(bars: Bar[]): number | null {
  const last = bars[bars.length - 1];
  const d = new Date(`${last.d}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 3);
  const then = d.toISOString().slice(0, 10);
  if (bars[0].d > then) return null;
  let base = bars[0];
  for (const b of bars) if (b.d <= then) base = b;
  return last.c / base.c - 1;
}

export type Tie = { id: string; name: string; beta: number; link: number };
export type Pair = { a: Tie; b: Tie; link: number };

/** Slope and correlation of y against x, or null when there's too little to go on. */
function fit(x: number[], y: number[]): { beta: number; link: number } | null {
  if (x.length < 20) return null;
  const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
  const [mx, my] = [mean(x), mean(y)];
  let xy = 0;
  let xx = 0;
  let yy = 0;
  x.forEach((v, i) => { xy += (v - mx) * (y[i] - my); xx += (v - mx) ** 2; yy += (y[i] - my) ** 2; });
  return xx && yy ? { beta: xy / xx, link: xy / Math.sqrt(xx * yy) } : null;
}

/**
 * How each symbol moves with the Nasdaq and with each other, from the past year of weekly changes.
 * Weekly, because Korea closes before New York opens and daily moves wouldn't line up.
 */
export function ties(rows: Row[], market: Bar[]): { each: Tie[]; pairs: Pair[] } {
  const weekOf = (d: string) => Math.floor((Date.parse(`${d}T00:00:00Z`) / 864e5 + 3) / 7);
  const byWeek = (bars: Bar[]) => new Map(resample(bars, 'week').map((b) => [weekOf(b.d), b.c]));
  const base = byWeek(market);
  const weeks = [...base.keys()].sort((a, b) => a - b).slice(-54, -1); // finished weeks only
  const moves = (own: Map<number, number>) => weeks.slice(1).map((w, i) => {
    const [now, then] = [own.get(w), own.get(weeks[i])];
    return now && then ? Math.log(now / then) : null;
  });
  const both = (x: (number | null)[], y: (number | null)[]) => {
    const keep = x.map((v, i) => v != null && y[i] != null);
    return fit(x.filter((_, i) => keep[i]) as number[], y.filter((_, i) => keep[i]) as number[]);
  };
  const nasdaq = moves(base);
  const found: { tie: Tie; m: (number | null)[] }[] = [];
  for (const { quote, a } of rows) {
    if (!a || quote.kind === 'index') continue;
    const m = moves(byWeek(a.bars));
    const f = both(nasdaq, m);
    if (f) found.push({ tie: { id: quote.id, name: quote.name, ...f }, m });
  }
  const pairs: Pair[] = [];
  found.forEach((x, i) => found.slice(i + 1).forEach((y) => {
    const f = both(x.m, y.m);
    if (f && f.link >= 0.7) pairs.push({ a: x.tie, b: y.tie, link: f.link });
  }));
  return { each: found.map((x) => x.tie), pairs: pairs.sort((x, y) => y.link - x.link) };
}

/** From the first buy price: how far to the first sell, how far to the stop, and one over the other. */
export function payoff(r: Row): { up: number; down: number; ratio: number } | null {
  const l = r.a?.levels;
  if (!l) return null;
  const up = l.target1 / l.buy1 - 1;
  const down = 1 - l.stop / l.buy1;
  return { up, down, ratio: up / down };
}
