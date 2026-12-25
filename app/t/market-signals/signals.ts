/**
 * All the maths behind Market Signals. Plain functions, no React.
 *
 * Every rule uses only prices known at that bar's close, so what you see on an old
 * bar is what the rule would have said on that day.
 */

export type RawBar = [string, number, number, number, number, number];
export type Bar = { d: string; o: number; h: number; l: number; c: number; v: number };
type Line = (number | null)[];

export const toBars = (raw: RawBar[]): Bar[] => raw.map(([d, o, h, l, c, v]) => ({ d, o, h, l, c, v }));

// ---------------------------------------------------------------- timeframes

export type Frame = 'day' | 'week' | 'month';

/** Monday of the week a 'YYYY-MM-DD' falls in. UTC throughout, so no timezone drift. */
function weekKey(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  const t = Date.UTC(y, m - 1, day);
  const back = (new Date(t).getUTCDay() + 6) % 7;
  return new Date(t - back * 864e5).toISOString().slice(0, 10);
}

export function resample(bars: Bar[], frame: Frame): Bar[] {
  if (frame === 'day') return bars;
  const out: Bar[] = [];
  let key = '';
  for (const b of bars) {
    const k = frame === 'week' ? weekKey(b.d) : b.d.slice(0, 7);
    if (k !== key) {
      out.push({ ...b });
      key = k;
    } else {
      const last = out[out.length - 1];
      last.h = Math.max(last.h, b.h);
      last.l = Math.min(last.l, b.l);
      last.c = b.c;
      last.v += b.v;
      last.d = b.d;
    }
  }
  return out;
}

// ---------------------------------------------------------------- indicators

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

export function sma(xs: Line, n: number): Line {
  return xs.map((_, i) => {
    if (i < n - 1) return null;
    let sum = 0;
    for (let k = i - n + 1; k <= i; k++) {
      const x = xs[k];
      if (x == null) return null;
      sum += x;
    }
    return sum / n;
  });
}

const highest = (xs: number[], i: number, n: number) => Math.max(...xs.slice(Math.max(0, i - n + 1), i + 1));
const lowest = (xs: number[], i: number, n: number) => Math.min(...xs.slice(Math.max(0, i - n + 1), i + 1));

/** Wilder's RSI. */
export function rsi(c: number[], n = 14): Line {
  const out: Line = c.map(() => null);
  let up = 0;
  let down = 0;
  for (let i = 1; i < c.length; i++) {
    const ch = c[i] - c[i - 1];
    const u = Math.max(ch, 0);
    const d = Math.max(-ch, 0);
    if (i <= n) {
      up += u / n;
      down += d / n;
    } else {
      up = (up * (n - 1) + u) / n;
      down = (down * (n - 1) + d) / n;
    }
    if (i >= n) out[i] = up + down === 0 ? 50 : (100 * up) / (up + down);
  }
  return out;
}

export type Ind = {
  ma5: Line; ma20: Line; ma60: Line; ma100: Line;
  up: Line; lo: Line;
  /** Where the close sits in the Bollinger band: 0 = lower edge, 100 = upper edge. */
  pctB: Line;
  k: Line; cci: Line; rsi: Line; atr: Line; vol20: Line;
};

export function indicators(bars: Bar[]): Ind {
  const c = bars.map((b) => b.c);
  const h = bars.map((b) => b.h);
  const l = bars.map((b) => b.l);
  const ma20 = sma(c, 20);

  const sd = c.map((_, i) => {
    const m = ma20[i];
    if (m == null) return null;
    let s = 0;
    for (let k = i - 19; k <= i; k++) s += (c[k] - m) ** 2;
    return Math.sqrt(s / 20);
  });
  const up = ma20.map((m, i) => (m == null ? null : m + 2 * sd[i]!));
  const lo = ma20.map((m, i) => (m == null ? null : m - 2 * sd[i]!));
  const pctB = c.map((x, i) => (up[i] == null || up[i] === lo[i] ? null : (100 * (x - lo[i]!)) / (up[i]! - lo[i]!)));

  // Stochastic %K: 14 bars, smoothed over 3.
  const rawK: Line = c.map((x, i) => {
    if (i < 13) return null;
    const hi = highest(h, i, 14);
    const low = lowest(l, i, 14);
    return hi === low ? 50 : (100 * (x - low)) / (hi - low);
  });

  const tp = bars.map((b) => (b.h + b.l + b.c) / 3);
  const tpMa = sma(tp, 20);
  const cci: Line = tp.map((x, i) => {
    const m = tpMa[i];
    if (m == null) return null;
    let dev = 0;
    for (let k = i - 19; k <= i; k++) dev += Math.abs(tp[k] - m) / 20;
    return dev === 0 ? 0 : (x - m) / (0.015 * dev);
  });

  const atr: Line = c.map(() => null);
  let a = 0;
  for (let i = 1; i < bars.length; i++) {
    const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
    a = i <= 14 ? a + tr / 14 : (a * 13 + tr) / 14;
    if (i >= 14) atr[i] = a;
  }

  return {
    ma5: sma(c, 5), ma20, ma60: sma(c, 60), ma100: sma(c, 100),
    up, lo, pctB, k: sma(rawK, 3), cci, rsi: rsi(c), atr,
    vol20: sma(bars.map((b) => b.v), 20),
  };
}

// ---------------------------------------------------------------- strategies

export type Side = 'buy' | 'sell';
/** `size` is the share of the money this buy uses. Left out, it means all of it. Sells always sell everything. */
export type Signal = { i: number; side: Side; note: string; size?: number };
/** The step rules split their money into this many equal buys. */
export const STEPS = 20;
export type StrategyId = 'weekly' | 'dips' | 'bounce' | 'long' | 'contrarian' | 'trend' | 'breakout' | 'range';

export const STRATEGIES: { id: StrategyId; name: string; short: string; buy: string; sell: string }[] = [
  {
    id: 'weekly',
    name: 'Weekly steps',
    short: 'Weekly',
    buy: 'While Long trend is in, puts in 1/20 of the money at the end of each week, until all of it is in.',
    sell: 'Sells everything when Long trend turns to sell: a month ends below its 10-month average.',
  },
  {
    id: 'dips',
    name: 'Short dips',
    short: 'Short dips',
    buy: 'While Long trend is in, puts in 1/20 of the money on each small dip (the 2-day RSI falls below 30), until all of it is in.',
    sell: 'Sells everything when Long trend turns to sell: a month ends below its 10-month average.',
  },
  {
    id: 'bounce',
    name: 'Dip trades',
    short: 'Dip trades',
    buy: 'Goes all in on a small dip (the 2-day RSI below 30) while the price is above its 200-day average.',
    sell: 'Sells on the bounce: the first close above the 5-day average. Most trades last a few days.',
  },
  {
    id: 'long',
    name: 'Long trend',
    short: 'Long',
    buy: 'Ends a month above the average of its last 10 month-end prices.',
    sell: 'Ends a month below that average. Nothing changes in between, so it trades about twice a year.',
  },
  {
    id: 'contrarian',
    name: 'Buy the fear',
    short: 'Fear',
    buy: 'All four oscillators washed out at once, with the close in the bottom 15% of its 20-bar range. Stricter limits apply below the 100-bar average.',
    sell: 'At least three of the four overheated at once.',
  },
  {
    id: 'trend',
    name: 'Follow the trend',
    short: 'Trend',
    buy: 'The 20-bar average crosses above the 60, with the price above its 100-bar average.',
    sell: 'The 20-bar average crosses back below the 60.',
  },
  {
    id: 'breakout',
    name: 'Breakout',
    short: 'Breakout',
    buy: 'Closes above its 20-bar high on at least 1.2× normal volume, above the 60-bar average.',
    sell: 'Closes below its 10-bar low.',
  },
  {
    id: 'range',
    name: 'Range',
    short: 'Range',
    buy: 'The 60-bar average is flat and the price is in the bottom 10% of its 60-bar range.',
    sell: 'In the top 10% of that range.',
  },
];

/** Contrarian limits: [%B, stochastic, CCI, RSI]. */
export const LIMITS = {
  dip: [12, 22, -100, 36], // above the 100-bar average
  panic: [2, 15, -130, 28], // below it
  hot: [96, 88, 140, 75],
} as const;

export type Check = { name: string; value: number | null; limit: number; met: boolean };
const OSC = ['Bollinger %B', 'Stochastic %K', 'CCI', 'RSI'];

export function contrarianChecks(bars: Bar[], ind: Ind, i: number) {
  const vals = [ind.pctB[i], ind.k[i], ind.cci[i], ind.rsi[i]];
  const long = ind.ma100[i];
  const below = long != null && bars[i].c < long;
  const cold = below ? LIMITS.panic : LIMITS.dip;
  const make = (limits: readonly number[], hit: (v: number, lim: number) => boolean): Check[] =>
    vals.map((v, n) => ({ name: OSC[n], value: v, limit: limits[n], met: v != null && hit(v, limits[n]) }));
  const hi = highest(bars.map((b) => b.h).slice(0, i + 1), i, 20);
  const low = lowest(bars.map((b) => b.l).slice(0, i + 1), i, 20);
  return {
    below,
    buy: make(cold, (v, lim) => v <= lim),
    sell: make(LIMITS.hot, (v, lim) => v >= lim),
    rangePos: hi === low ? 50 : (100 * (bars[i].c - low)) / (hi - low),
  };
}

export const LONG_MONTHS = 10;

/** The next day this market trades. Crypto never closes; New York and Seoul both shut on December 25 and January 1. */
function nextDay(bars: Bar[]): string {
  const weekend = (d: Date) => d.getUTCDay() % 6 === 0;
  const day = new Date(`${bars[bars.length - 1].d}T00:00:00Z`);
  const always = bars.slice(-7).some((b) => weekend(new Date(`${b.d}T00:00:00Z`)));
  do day.setUTCDate(day.getUTCDate() + 1);
  while (!always && (weekend(day) || ['12-25', '01-01'].includes(day.toISOString().slice(5, 10))));
  return day.toISOString().slice(0, 10);
}

/** Bars that close a week or a month. The latest one counts as soon as the next trading day falls in a new one. */
function lastBars(bars: Bar[], keyOf: (d: string) => string): number[] {
  const out: number[] = [];
  bars.forEach((b, i) => {
    if (keyOf(b.d) !== keyOf(i + 1 < bars.length ? bars[i + 1].d : nextDay(bars))) out.push(i);
  });
  return out;
}
const monthKey = (d: string) => d.slice(0, 7);

/** The month-end price at which the long trend rule would change its mind this month. */
export function longTrendLine(bars: Bar[]): number | null {
  // Ending above the average of 10 months including this one is the same as ending above the 9 before it.
  const now = bars.length - 1; // on a month's last day, this month's own line still applies
  const before = lastBars(bars, monthKey).filter((i) => i < now).map((i) => bars[i]).slice(1 - LONG_MONTHS);
  return before.length < LONG_MONTHS - 1 ? null : before.reduce((sum, m) => sum + m.c, 0) / before.length;
}

const DIP = 30;
const dipped = (quick: Line, i: number) => quick[i] != null && quick[i]! < DIP;

/** Closing below this next would count as a small dip. Null while it's already in one. */
export function dipLine(bars: Bar[]): number | null {
  const c = bars.map((b) => b.c);
  const now = rsi(c, 2)[c.length - 1];
  if (now == null || now < DIP) return null;
  // The same running averages as rsi(), solved for the drop that brings the reading to DIP.
  let up = 0;
  let down = 0;
  for (let i = Math.max(1, c.length - 60); i < c.length; i++) {
    up = (up + Math.max(c[i] - c[i - 1], 0)) / 2;
    down = (down + Math.max(c[i - 1] - c[i], 0)) / 2;
  }
  return c[c.length - 1] - ((up * (100 - DIP)) / DIP - down);
}

/** Closing above this next would be a bounce: the same as closing above the 5-day average that day. */
export const bounceLine = (bars: Bar[]) => bars.slice(-4).reduce((s, b) => s + b.c, 0) / 4;

export function findSignals(bars: Bar[], ind: null, strategy: 'long'): Signal[];
export function findSignals(bars: Bar[], ind: Ind, strategy: StrategyId): Signal[];
export function findSignals(bars: Bar[], maybe: Ind | null, strategy: StrategyId): Signal[] {
  const ind = maybe as Ind; // only Long goes without indicators, and it never reads them
  const c = bars.map((b) => b.c);
  const out: Signal[] = [];
  if (strategy === 'weekly' || strategy === 'dips') {
    const trend = new Map(findSignals(bars, null, 'long').map((s) => [s.i, s.side]));
    const weeks = strategy === 'weekly' ? new Set(lastBars(bars, weekKey)) : null;
    const quick = rsi(c, 2);
    let up = false;
    let steps = 0;
    for (let i = 1; i < bars.length; i++) {
      if (trend.has(i)) up = trend.get(i) === 'buy';
      if (!up) {
        if (steps) out.push({ i, side: 'sell', note: 'Ended the month below its 10-month average' });
        steps = 0;
      } else if (steps < STEPS && (weeks ? weeks.has(i) : dipped(quick, i) && !dipped(quick, i - 1))) {
        steps++;
        out.push({ i, side: 'buy', size: 1 / STEPS, note: `Step ${steps} of ${STEPS}: ${weeks ? 'end of the week' : 'small dip'} in an uptrend` });
      }
    }
    return out;
  }
  if (strategy === 'bounce') {
    const quick = rsi(c, 2);
    const slow = sma(c, 200);
    const fast = sma(c, 5);
    let inside = false;
    for (let i = 0; i < bars.length; i++) {
      if (inside && c[i] > fast[i]!) {
        inside = false;
        out.push({ i, side: 'sell', note: 'Closed above its 5-day average' });
      } else if (!inside && slow[i] != null && c[i] > slow[i]! && dipped(quick, i)) {
        inside = true;
        out.push({ i, side: 'buy', note: 'Small dip above its 200-day average' });
      }
    }
    return out;
  }
  if (strategy === 'long') {
    const ends = lastBars(bars, monthKey).map((i) => ({ i, c: c[i] }));
    for (let k = LONG_MONTHS - 1; k < ends.length; k++) {
      let sum = 0;
      for (let j = k - LONG_MONTHS + 1; j <= k; j++) sum += ends[j].c;
      const side: Side = ends[k].c > sum / LONG_MONTHS ? 'buy' : 'sell';
      if (out[out.length - 1]?.side === side) continue;
      out.push({ i: ends[k].i, side, note: side === 'buy' ? 'Ended the month above its 10-month average' : 'Ended the month below its 10-month average' });
    }
    return out;
  }
  const h = bars.map((b) => b.h);
  const l = bars.map((b) => b.l);
  let lastBuy = -999;
  let lastSell = -999;
  let holding = false;
  const buy = (i: number, note: string, cool: number) => {
    if (i - lastBuy < cool) return;
    out.push({ i, side: 'buy', note });
    lastBuy = i;
    holding = true;
  };
  const sell = (i: number, note: string, cool: number) => {
    if (i - lastSell < cool) return;
    out.push({ i, side: 'sell', note });
    lastSell = i;
    holding = false;
  };

  for (let i = 100; i < bars.length; i++) {
    const c = bars[i].c;
    const [m20, m60, m100] = [ind.ma20[i]!, ind.ma60[i]!, ind.ma100[i]!];
    const [p20, p60] = [ind.ma20[i - 1]!, ind.ma60[i - 1]!];

    if (strategy === 'contrarian') {
      const below = c < m100;
      const cold = below ? LIMITS.panic : LIMITS.dip;
      const v = [ind.pctB[i], ind.k[i], ind.cci[i], ind.rsi[i]];
      if (v.some((x) => x == null)) continue;
      const nCold = v.filter((x, n) => x! <= cold[n]).length;
      const nHot = v.filter((x, n) => x! >= LIMITS.hot[n]).length;
      const hi = highest(h, i, 20);
      const low = lowest(l, i, 20);
      if (nCold === 4 && c - low <= 0.15 * (hi - low)) buy(i, below ? 'Panic' : 'Dip', 20);
      else if (nHot >= 3) sell(i, 'Overheated', 10);
    } else if (strategy === 'trend') {
      if (p20 <= p60 && m20 > m60 && c > m100) buy(i, 'Averages crossed up', 1);
      else if (p20 >= p60 && m20 < m60) sell(i, 'Averages crossed down', 1);
    } else if (strategy === 'breakout') {
      const vol = ind.vol20[i];
      const loud = !vol || bars[i].v >= 1.2 * vol;
      if (!holding && c > highest(h, i - 1, 20) && loud && c > m60) buy(i, 'New 20-bar high', 1);
      else if (holding && c < lowest(l, i - 1, 10)) sell(i, 'New 10-bar low', 1);
    } else {
      const flat = i >= 120 && Math.abs(m60 / ind.ma60[i - 20]! - 1) < 0.03;
      const hi = highest(h, i, 60);
      const low = lowest(l, i, 60);
      const pos = (c - low) / (hi - low || 1);
      if (flat && pos <= 0.1) buy(i, 'Bottom of range', 10);
      else if (flat && pos >= 0.9) sell(i, 'Top of range', 10);
    }
  }
  return out;
}

// ---------------------------------------------------------------- track record
//
// Worked out by the collector (market/collect.mjs) from every day of history Yahoo has,
// then read by the page. Change RECORD_VERSION when anything here or in findSignals changes.

export const RECORD_VERSION = 3;
const WARMUP = 273; // 13 months, so every rule and holding start on the same day
const COST = 0.001; // lost to the spread and fees on each trade

/** One day of full history. `adj` is the close with dividends reinvested. */
export type FullBar = Bar & { adj: number };
export type Outcome = { n: number; avg: number; up: number };
/** Yearly return, deepest fall from a peak, share of days invested, trades a year. All fractions. */
export type Result = { yearly: number; worst: number; invested: number; trades: number };
export type StrategyRecord = {
  rule: Result; hold: Result;
  /** The same comparison before and since 2010, when each has at least 3 years. */
  eras: { name: string; rule: Result; hold: Result }[];
  /** What the price did over the next 20 and 60 trading days. */
  after: { days: number; buy: Outcome; sell: Outcome; any: Outcome }[];
};
export type SymbolRecord = { from: string; years: number; rules: Record<StrategyId, StrategyRecord> };
export type Records = { version: number; made: Record<string, string>; symbols: Record<string, SymbolRecord> };

/** Drops everything up to the last broken adjusted price. A few old Yahoo histories have negative ones. */
export function cleanHistory(bars: FullBar[]): FullBar[] {
  let start = 0;
  bars.forEach((b, i) => {
    const jump = i ? b.adj / bars[i - 1].adj : 1;
    if (!(b.adj > 0) || jump > 3 || jump < 0.25) start = i + 1;
  });
  return bars.slice(start);
}

/**
 * Acts at the next day's open. Dividends count, and money not invested earns `bill` (a yearly rate).
 * A stretch that starts mid-trade starts with that share already invested.
 */
function simulate(bars: FullBar[], signals: Signal[], bill: number[], perYear: number, from: number, to: number): Result {
  const orders = new Map(signals.map((s) => [s.i, s]));
  let part = 0; // share of the planned money that has been put in
  for (const s of signals) if (s.i < from) part = s.side === 'sell' ? 0 : Math.min(1, part + (s.size ?? 1));
  let stock = part;
  let cash = 1 - part;
  let plan = 1; // what there was to invest when the first buy was made
  let peak = 1;
  let worst = 0;
  let invested = 0;
  let trades = 0;
  for (let i = from; i < to; i++) {
    const b = bars[i];
    const open = (b.o * b.adj) / b.c;
    stock *= open / bars[i - 1].adj;
    const order = i > from ? orders.get(i - 1) : undefined;
    if (order?.side === 'sell' && part) {
      cash += stock * (1 - COST);
      stock = part = 0;
      trades++;
    } else if (order?.side === 'buy' && part < 1) {
      if (!part) plan = cash;
      part = Math.min(1, part + (order.size ?? 1));
      const spend = part > 1 - 1e-9 ? cash : Math.min(cash, plan * order.size!);
      if (part > 1 - 1e-9) part = 1;
      cash -= spend;
      stock += spend * (1 - COST);
      trades++;
    }
    stock *= b.adj / open;
    cash *= 1 + bill[i] / perYear;
    const worth = stock + cash;
    invested += stock / worth;
    peak = Math.max(peak, worth);
    worst = Math.min(worst, worth / peak - 1);
  }
  const years = (to - from) / perYear;
  return { yearly: (stock + cash) ** (1 / years) - 1, worst, invested: invested / (to - from), trades: trades / years };
}

const outcome = (xs: number[]): Outcome => ({
  n: xs.length,
  avg: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0,
  up: xs.length ? xs.filter((x) => x > 0).length / xs.length : 0,
});

/**
 * How each rule did on one symbol. `bill` is the short-term interest rate on each bar's date.
 * An index's price leaves out dividends, so for those cash earns nothing either; otherwise
 * sitting out would look better than it was.
 */
export function buildRecord(raw: FullBar[], bill: number[], opts: { crypto: boolean; index: boolean }): SymbolRecord | null {
  const bars = cleanHistory(raw);
  const rate = opts.index ? bars.map(() => 0) : bill.slice(raw.length - bars.length);
  const perYear = opts.crypto ? 365 : 252;
  if (bars.length < WARMUP + perYear) return null;
  const ind = indicators(bars);
  const all: Signal[] = [{ i: 0, side: 'buy', note: '' }];
  const split = bars.findIndex((b) => b.d >= '2010');
  const spans: [string, number, number][] = [['Before 2010', WARMUP, split], ['Since 2010', Math.max(WARMUP, split), bars.length]];
  const long = split > WARMUP && spans.every(([, a, z]) => z - a >= 3 * perYear);
  const ahead = (i: number, n: number) => (i + n < bars.length ? bars[i + n].c / bars[i + 1].o - 1 : null);
  const look = (list: number[], n: number) => outcome(list.map((i) => ahead(i, n)).filter((x): x is number => x != null));
  const every = bars.map((_, i) => i).slice(WARMUP);

  const rules = {} as Record<StrategyId, StrategyRecord>;
  for (const { id } of STRATEGIES) {
    const signals = findSignals(bars, ind, id);
    const pair = (a: number, z: number) => ({ rule: simulate(bars, signals, rate, perYear, a, z), hold: simulate(bars, all, rate, perYear, a, z) });
    const at = (want: Side) => signals.filter((s) => s.side === want && s.i >= WARMUP).map((s) => s.i);
    rules[id] = {
      ...pair(WARMUP, bars.length),
      eras: long ? spans.map(([name, a, z]) => ({ name, ...pair(a, z) })) : [],
      after: [20, 60].map((days) => ({ days, buy: look(at('buy'), days), sell: look(at('sell'), days), any: look(every, days) })),
    };
  }
  return { from: bars[WARMUP].d, years: (bars.length - WARMUP) / perYear, rules };
}

// ---------------------------------------------------------------- price levels

export type Levels = {
  buy1: number; buy2: number; stop: number; target1: number; target2: number;
  /** Reward for each 1 of risk, buying half at each buy level and selling at the first target. */
  ratio: number;
  buy1Why: string; buy2Why: string; target1Why: string; target2Why: string;
};

/**
 * `now` means a buy signal has just fired, so the first buy is today's price. Otherwise it
 * is a price worth waiting for: the 20-day average in an uptrend, the lower Bollinger band
 * anywhere else.
 */
export function priceLevels(bars: Bar[], ind: Ind, now = false): Levels | null {
  const i = bars.length - 1;
  const atr = ind.atr[i];
  const lower = ind.lo[i];
  const upper = ind.up[i];
  if (atr == null || lower == null || upper == null) return null;
  const c = bars[i].c;
  const highs = bars.map((b) => b.h);
  const lows = bars.map((b) => b.l);

  const [m20, m60, m100] = [ind.ma20[i], ind.ma60[i], ind.ma100[i]];
  const uptrend = m20 != null && m60 != null && m100 != null && c > m20 && m20 > m60 && c > m100;
  const buy1 = now ? c : uptrend ? m20 : Math.min(lower, c);
  const low60 = lowest(lows, i, 60);
  const usable = low60 < buy1 - atr && low60 > buy1 - 4 * atr;
  const buy2 = usable ? low60 : buy1 - 2 * atr;
  const stop = buy2 - 0.5 * atr;

  const high20 = highest(highs, i, 20);
  const high60 = highest(highs, i, 60);
  const nearHigh = high20 > c + 0.5 * atr;
  const target1 = nearHigh ? high20 : c + 2 * atr;
  const further = high60 > target1 + 0.5 * atr;
  const target2 = further ? high60 : target1 + 2 * atr;

  const entry = (buy1 + buy2) / 2;
  if (stop <= 0) return null;
  return {
    buy1, buy2, stop, target1, target2,
    ratio: (target1 - entry) / (entry - stop),
    buy1Why: now ? 'A buy signal just fired' : uptrend ? '20-day average, in an uptrend' : lower <= c ? 'Lower Bollinger band' : 'Already under the lower band',
    buy2Why: usable ? '60-day low' : '2 ATR below the first',
    target1Why: nearHigh ? '20-day high' : '2 ATR above the price',
    target2Why: further ? '60-day high' : '2 ATR past the first sell',
  };
}

// ---------------------------------------------------------------- stages

export type Step = { label: string; on: boolean };

export function cautionSteps(bars: Bar[], ind: Ind): Step[] {
  const i = bars.length - 1;
  const c = bars[i].c;
  const under = (m: number | null) => m != null && c < m;
  const m60 = ind.ma60[i];
  const m60Before = ind.ma60[i - 10] ?? null;
  return [
    { label: 'Below the 20-bar average', on: under(ind.ma20[i]) },
    { label: 'Below the 60-bar average', on: under(m60) },
    { label: 'Below the 100-bar average', on: under(ind.ma100[i]) },
    { label: '60-bar average falling', on: m60 != null && m60Before != null && m60 < m60Before },
  ];
}

export function recoverySteps(bars: Bar[], ind: Ind): Step[] {
  const i = bars.length - 1;
  const c = bars[i].c;
  const lows = bars.map((b) => b.l);
  const [m5, m20] = [ind.ma5[i], ind.ma20[i]];
  return [
    { label: 'Higher low than the 20 bars before', on: i > 30 && lowest(lows, i, 10) > lowest(lows, i - 10, 20) },
    { label: 'Back above the 20-bar average', on: m20 != null && c > m20 },
    { label: '5-bar average above the 20', on: m5 != null && m20 != null && m5 > m20 },
  ];
}

// ---------------------------------------------------------------- market backdrop

export type Tone = 'good' | 'mixed' | 'bad';
export type MacroRead = { score: number; tone: Tone; tag: string; note: string };

const grade = (v: number, steps: [number, number, Tone, string, string][]): MacroRead => {
  const s = steps.find(([below]) => v < below) ?? steps[steps.length - 1];
  return { score: s[1], tone: s[2], tag: s[3], note: s[4] };
};

export const readVix = (v: number) =>
  grade(v, [
    [18, 75, 'good', 'Calm', 'Under 18: small daily swings'],
    [22, 55, 'mixed', 'Normal', '18 to 22: ordinary nerves'],
    [28, 35, 'bad', 'Tense', '22 to 28: big swings likely'],
    [Infinity, 20, 'bad', 'Fear', 'Over 28: stress'],
  ]);
export const readDollar = (v: number) =>
  grade(v, [
    [100, 70, 'good', 'Soft', 'Under 100: easier for stocks and Korea'],
    [106, 50, 'mixed', 'Firm', '100 to 106: neutral to firm'],
    [Infinity, 30, 'bad', 'Strong', 'Over 106: a squeeze on risky assets'],
  ]);
export const readTenYear = (v: number) =>
  grade(v, [
    [4, 65, 'good', 'Easy', 'Under 4%: supportive of valuations'],
    [4.5, 52, 'mixed', 'Normal', '4 to 4.5%: neutral'],
    [5, 42, 'mixed', 'High', '4.5 to 5%: a drag on growth stocks'],
    [Infinity, 28, 'bad', 'Tight', 'Over 5%: heavy on growth stocks'],
  ]);

/** The index a stock belongs to, measured against its 100-day average. */
export function readIndex(name: string, price: number, ma100: number): MacroRead {
  const gap = (price / ma100 - 1) * 100;
  const tone: Tone = gap > 1 ? 'good' : gap < -1 ? 'bad' : 'mixed';
  return {
    score: clamp(50 + gap * 4, 15, 85),
    tone,
    tag: tone === 'good' ? 'Uptrend' : tone === 'bad' ? 'Downtrend' : 'Flat',
    note: `${name} is ${Math.abs(gap).toFixed(1)}% ${gap >= 0 ? 'above' : 'below'} its 100-day average`,
  };
}

// ---------------------------------------------------------------- scorecard

export type View = { name: string; score: number; weight: number; why: string };
export type Lean = 'buy' | 'wait' | 'out';
export const leanOf = (score: number): Lean => (score >= 60 ? 'buy' : score < 40 ? 'out' : 'wait');

export function scorecard(bars: Bar[], ind: Ind, macro: MacroRead[]): { total: number; views: View[]; agree: number } {
  const i = bars.length - 1;
  const c = bars[i].c;

  const points: [boolean | null, number][] = [
    [ind.ma20[i] == null ? null : c > ind.ma20[i]!, 10],
    [ind.ma60[i] == null ? null : c > ind.ma60[i]!, 12],
    [ind.ma100[i] == null ? null : c > ind.ma100[i]!, 15],
    [ind.ma60[i] == null ? null : ind.ma20[i]! > ind.ma60[i]!, 13],
  ];
  const trend = points.reduce((s, [yes, w]) => s + (yes == null ? 0 : yes ? w : -w), 50);
  const above = points.slice(0, 3).filter(([yes]) => yes).length;

  // Oversold scores high here: this view likes to buy weakness.
  const parts = [
    100 - (ind.pctB[i] ?? 50),
    100 - (ind.k[i] ?? 50),
    (100 * (75 - (ind.rsi[i] ?? 51.5))) / (75 - 28),
    (100 * (140 - (ind.cci[i] ?? 5))) / 270,
  ].map((x) => clamp(x));
  const reversion = parts.reduce((a, b) => a + b, 0) / 4;

  let upVol = 0;
  let allVol = 0;
  for (let k = Math.max(1, i - 19); k <= i; k++) {
    allVol += bars[k].v;
    if (bars[k].c > bars[k - 1].c) upVol += bars[k].v;
  }
  let pv = 0;
  let vv = 0;
  for (let k = Math.max(0, i - 59); k <= i; k++) {
    pv += ((bars[k].h + bars[k].l + bars[k].c) / 3) * bars[k].v;
    vv += bars[k].v;
  }
  const share = allVol ? upVol / allVol : 0.5;
  const paid = vv ? pv / vv : c;
  const flow = 0.6 * clamp(((share - 0.3) / 0.4) * 100) + 0.4 * (c >= paid ? 70 : 30);

  const backdrop = macro.length ? macro.reduce((s, m) => s + m.score, 0) / macro.length : 50;

  const views: View[] = [
    { name: 'Trend', score: trend, weight: 0.3, why: `Above ${above} of 3 moving averages` },
    { name: 'Buying weakness', score: reversion, weight: 0.25, why: reversion >= 60 ? 'Looks oversold' : reversion < 40 ? 'Looks stretched' : 'Neither cheap nor stretched' },
    { name: 'Volume', score: flow, weight: 0.2, why: `${Math.round(share * 100)}% of 20-bar volume came on up days; price is ${c >= paid ? 'above' : 'below'} the average paid over 60 bars` },
    { name: 'Market backdrop', score: backdrop, weight: 0.25, why: `${macro.filter((m) => m.tone === 'bad').length} of ${macro.length} readings are negative` },
  ].map((v) => ({ ...v, score: Math.round(v.score) }));
  const total = Math.round(views.reduce((s, v) => s + v.score * v.weight, 0));
  const lean = leanOf(total);
  const agree = views.filter((v) => leanOf(v.score) === lean).length;
  return { total, views, agree };
}

// ---------------------------------------------------------------- the call

/**
 * buy / sell: the chosen rule fired within the last 3 days.
 * leanBuy: no signal, but the score is 60 or more.
 * avoid: no signal, and either 3+ trend warnings are on or the score is under 40.
 * wait: everything else.
 * hold: long trend rule only, which is always either in or out: in, with no change lately.
 */
export type CallKind = 'buy' | 'leanBuy' | 'wait' | 'hold' | 'avoid' | 'sell';
export type Call = { kind: CallKind; why: string; /** Which of the STEPS buys this is, on a fresh step. */ step?: number };
export const FRESH_DAYS = 3;
/** The step and dip rules move faster, so their buys go stale sooner. */
export const STEP_DAYS = 1;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthOf = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

export function makeCall(bars: Bar[], signals: Signal[], caution: Step[], total: number, strategy: StrategyId): Call {
  // Every rule leans on the 100-day average, so a new listing can't be judged yet.
  if (bars.length <= 100) return { kind: 'wait', why: `Too new to judge: ${bars.length} days of trading` };
  const last = signals[signals.length - 1];
  const age = last ? bars.length - 1 - last.i : Infinity;
  if (strategy === 'weekly' || strategy === 'dips') {
    const trend = findSignals(bars, null, 'long').at(-1);
    if (!trend) return { kind: 'wait', why: 'Too new: this rule needs 10 months' };
    if (trend.side === 'sell') {
      if (last?.side === 'sell' && age <= FRESH_DAYS) return { kind: 'sell', why: 'Ended the month below its 10-month average' };
      return { kind: 'avoid', why: `Below its 10-month average since ${monthOf(bars[trend.i].d)}` };
    }
    const step = signals.length - 1 - signals.findLastIndex((s) => s.side === 'sell');
    if (step && age <= STEP_DAYS) return { kind: 'buy', why: `Time for step ${step} of ${STEPS}`, step };
    if (step === STEPS) return { kind: 'hold', why: `All ${STEPS} steps bought` };
    if (step) return { kind: 'hold', why: `${step} of ${STEPS} steps bought` };
    return { kind: 'wait', why: `In an uptrend, waiting for ${strategy === 'weekly' ? 'the end of the week' : 'a small dip'}` };
  }
  if (strategy === 'bounce') {
    const slow = sma(bars.map((b) => b.c), 200).at(-1);
    if (slow == null) return { kind: 'wait', why: 'Too new: this rule needs 200 days' };
    if (last && age <= STEP_DAYS) return { kind: last.side, why: last.note };
    if (last?.side === 'buy') return { kind: 'hold', why: 'Bought a small dip, waiting for the bounce' };
    return bars[bars.length - 1].c > slow
      ? { kind: 'wait', why: 'Above its 200-day average, waiting for a small dip' }
      : { kind: 'avoid', why: 'Below its 200-day average' };
  }
  if (age <= FRESH_DAYS) {
    const when = age === 0 ? 'on the latest day' : age === 1 ? '1 trading day ago' : `${age} trading days ago`;
    return { kind: last.side, why: `${last.side === 'buy' ? 'Buy' : 'Sell'} signal ${when}` };
  }
  if (strategy === 'long') {
    if (!last) return { kind: 'wait', why: 'Too new: this rule needs 10 months' };
    const since = monthOf(bars[last.i].d);
    return last.side === 'buy'
      ? { kind: 'hold', why: `Above its 10-month average since ${since}` }
      : { kind: 'avoid', why: `Below its 10-month average since ${since}` };
  }
  const warnings = caution.filter((s) => s.on).length;
  if (warnings >= 3) return { kind: 'avoid', why: `${warnings} of 4 trend warnings` };
  if (total >= 60) return { kind: 'leanBuy', why: `Score ${total}, no fresh signal` };
  if (total < 40) return { kind: 'avoid', why: `Low score, ${total}` };
  return { kind: 'wait', why: `Score ${total}, no fresh signal` };
}

/** Everything the page shows about one symbol, from its daily bars. */
export function analyze(bars: Bar[], strategy: StrategyId, reads: MacroRead[]) {
  const ind = indicators(bars);
  const signals = findSignals(bars, ind, strategy);
  const caution = cautionSteps(bars, ind);
  const card = scorecard(bars, ind, reads);
  const call = makeCall(bars, signals, caution, card.total, strategy);
  return {
    bars, ind, signals, caution, card, call,
    recovery: recoverySteps(bars, ind),
    // A new listing's first wild weeks make these levels meaningless, so show none.
    levels: bars.length > 100 ? priceLevels(bars, ind, call.kind === 'buy') : null,
    checks: contrarianChecks(bars, ind, bars.length - 1),
    longLine: longTrendLine(bars),
    dipLine: dipLine(bars),
    slow: sma(bars.map((b) => b.c), 200).at(-1) ?? null,
  };
}
export type Analysis = ReturnType<typeof analyze>;

// ---------------------------------------------------------------- fear & greed

export type Mood = { d: string; value: number; parts: { name: string; value: number }[] };
export const moodLabel = (v: number) =>
  v < 25 ? 'Extreme fear' : v < 45 ? 'Fear' : v <= 55 ? 'Neutral' : v <= 75 ? 'Greed' : 'Extreme greed';

/** Share of the past five years' readings that sit below today's (at least one year's worth). */
function rank(xs: Line, i: number): number | null {
  const x = xs[i];
  if (x == null) return null;
  let n = Math.min(1260, i + 1);
  while (n > 252 && xs[i - n + 1] == null) n--;
  if (n < 252 || xs[i - n + 1] == null) return null;
  let below = 0;
  for (let k = i - n + 1; k < i; k++) if (xs[k]! < x) below++;
  return (100 * below) / (n - 1);
}

/** Six price-based readings, each 0 (fear) to 100 (greed), averaged. */
export function fearGreed(bars: Bar[], days = 260): Mood[] {
  const c = bars.map((b) => b.c);
  const over = (a: Line, b: Line): Line => a.map((x, i) => (x == null || b[i] == null ? null : x / b[i]! - 1));
  const momentum = over(c, sma(c, 125));
  const short = over(c, sma(c, 20));
  const long = over(sma(c, 50), sma(c, 200));
  const r = rsi(c);
  const drops = sma(c.map((x, i) => (i ? Math.min(0, x / c[i - 1] - 1) ** 2 : 0)), 20);
  const out: Mood[] = [];
  for (let i = Math.max(0, c.length - days); i < c.length; i++) {
    const year = c.slice(Math.max(0, i - 251), i + 1);
    const hi = Math.max(...year);
    const lo = Math.min(...year);
    const vol = rank(drops, i);
    const list: [string, number | null][] = [
      ['Momentum (vs 125-day average)', rank(momentum, i)],
      ['Calm (few sharp drops)', vol == null ? null : 100 - vol],
      ['RSI', r[i] == null ? null : clamp(((r[i]! - 30) / 40) * 100)],
      ['Place in 52-week range', hi === lo ? 50 : (100 * (c[i] - lo)) / (hi - lo)],
      ['Short-term trend', rank(short, i)],
      ['Long-term trend', rank(long, i)],
    ];
    if (list.some(([, v]) => v == null)) continue;
    const parts = list.map(([name, v]) => ({ name, value: Math.round(v!) }));
    out.push({ d: bars[i].d, value: Math.round(list.reduce((s, [, v]) => s + v!, 0) / list.length), parts });
  }
  return out;
}

// ---------------------------------------------------------------- position size

export function positionSize(account: number, riskPct: number, entry: number, stop: number, fractional: boolean) {
  if (!(account > 0 && riskPct > 0 && entry > 0 && stop > 0 && stop < entry)) return null;
  const budget = (account * riskPct) / 100;
  const byRisk = budget / (entry - stop);
  const byCash = account / entry;
  const raw = Math.min(byRisk, byCash);
  const units = fractional ? Math.floor(raw * 1e4) / 1e4 : Math.floor(raw);
  return { units, cost: units * entry, share: (units * entry) / account, loss: units * (entry - stop), capped: byCash < byRisk };
}
