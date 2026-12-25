/**
 * Price collector for the Market Signals page (/t/market-signals/).
 *
 * Reads market/config.json, gets daily prices for each symbol from Yahoo Finance's
 * chart feed (free, unofficial, needs no key) and writes:
 *
 *   <out>/index.json     latest price for everything, plus the crypto fear & greed reading
 *   <out>/s/<id>.json    ten years of daily bars for one symbol: [date, open, high, low, close, volume]
 *   <out>/records.json   how each rule did on each symbol over ALL the history Yahoo has
 *                        (S&P 500 from 1927, Coca-Cola from 1962), dividends included
 *   <out>/news.json      a few market-wide headlines each morning: leads for the written summary (see news.mjs)
 *
 * The full history is downloaded once a day per symbol. Runs in between ask only for the
 * last few days and add them on, which keeps it light on Yahoo.
 *
 * If a symbol fails, its previous file is kept and it is listed under "failed", so
 * one bad ticker never blanks the page. Exits with code 2 if more than half fail.
 *
 *   node market/collect.mjs <out-folder>
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
// The same rules the page uses. Node 24 runs TypeScript directly.
import { RECORD_VERSION, buildRecord } from '../app/t/market-signals/signals.ts';
import { collectNews } from './news.mjs';

const OUT = process.argv[2] ?? 'market-store';
const UA = 'minchangyi-market-signals/1.0 (+https://minchangyi.com)';
const config = JSON.parse(await readFile(new URL('./config.json', import.meta.url), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const round = (n) => (n == null ? null : Number(n.toPrecision(8)));
/** Exchange-local calendar date for a unix timestamp. */
const localDate = (ts, offset) => new Date((ts + offset) * 1000).toISOString().slice(0, 10);

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    if (attempt === 2) throw new Error(`HTTP ${res.status}`);
    await sleep(5000);
  }
}

async function fetchBars(symbol, days) {
  const now = Math.floor(Date.now() / 1000);
  const range = days ? `range=${days}d` : `period1=-2208988800&period2=${now}`; // from 1900, or whenever it starts
  const json = await getJson(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${range}&interval=1d`,
  );
  const r = json.chart?.result?.[0];
  if (!r?.timestamp) throw new Error('no data');
  const { meta } = r;
  const q = r.indicators.quote[0];
  const adjusted = r.indicators.adjclose?.[0]?.adjclose;
  const adj = new Map();
  const byDate = new Map(); // the live bar can repeat a date; the later one wins
  r.timestamp.forEach((ts, i) => {
    const [o, h, l, c] = [q.open[i], q.high[i], q.low[i], q.close[i]];
    if (o == null || h == null || l == null || c == null || c <= 0) return;
    const d = localDate(ts, meta.gmtoffset);
    byDate.set(d, [d, round(o), round(Math.max(h, o, c)), round(Math.min(l, o, c)), round(c), q.volume[i] ?? 0]);
    adj.set(d, adjusted?.[i] ?? c);
  });
  return { meta, adj, bars: [...byDate.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1)) };
}

/** Adds recent bars to saved history. Returns null if they don't line up (a gap, or a stock split). */
export function join(saved, recent) {
  if (!saved?.length || !recent.length) return null;
  const first = recent[0];
  const match = saved.find((b) => b[0] === first[0]);
  if (!match || Math.abs(match[4] / first[4] - 1) > 0.02) return null;
  return [...saved.filter((b) => b[0] < first[0]), ...recent];
}

const today = new Date().toISOString().slice(0, 10);
const tenYearsAgo = `${Number(today.slice(0, 4)) - 10}${today.slice(4)}`;
let bills = null; // yearly interest rate on 13-week US Treasury bills, by date

async function load(symbol, id, item, records) {
  let saved = null;
  try {
    saved = JSON.parse(await readFile(`${OUT}/s/${id}.json`, 'utf8'));
  } catch {}

  let meta;
  let bars = null;
  let full = today;
  const wantRecord = records && records.made[id] !== today;
  if (saved?.full === today && !wantRecord) {
    const recent = await fetchBars(symbol, 5);
    meta = recent.meta;
    bars = join(saved.bars, recent.bars);
    full = saved.full;
  }
  if (!bars) {
    const all = await fetchBars(symbol);
    meta = all.meta;
    bars = all.bars.filter((b) => b[0] >= tenYearsAgo);
    full = today;
    if (records) {
      const first = all.bars.map(([d, o, h, l, c, v]) => ({ d, o, h, l, c, v, adj: all.adj.get(d) }));
      let rate = 0;
      const bill = first.map((b) => (rate = bills?.get(b.d) ?? rate));
      const made = buildRecord(first, bill, { crypto: meta.instrumentType === 'CRYPTOCURRENCY', index: item.kind === 'index' });
      if (made) records.symbols[id] = JSON.parse(JSON.stringify(made, (_, x) => (typeof x === 'number' ? Number(x.toPrecision(5)) : x)));
      else delete records.symbols[id];
      records.made[id] = today;
    }
  }
  if (bars.length < 2) throw new Error(`only ${bars.length} bars`);

  const last = bars.at(-1);
  const session = meta.currentTradingPeriod?.regular;
  const now = Date.now() / 1000;
  const open = !!session && now >= session.start && now < session.end && last[0] === localDate(session.start, meta.gmtoffset);

  const price = round(meta.regularMarketPrice ?? last[4]);
  // Measured from the bars, because Yahoo's own figure drops to 0 on a holiday. The last bar is
  // the one the price belongs to, unless today's hasn't been filled in yet.
  const isLast = last[0] === localDate(meta.regularMarketTime, meta.gmtoffset) || Math.abs(price / last[4] - 1) < 1e-5;
  const prev = bars.at(isLast ? -2 : -1)[4];
  const lastHundred = bars.slice(-100);
  return {
    bars,
    full,
    quote: {
      currency: meta.currency,
      price,
      prev,
      changePct: Number(((price / prev - 1) * 100).toFixed(2)),
      asOf: new Date(meta.regularMarketTime * 1000).toISOString(),
      open, // true while today's bar is still moving
      ma100: round(lastHundred.reduce((sum, b) => sum + b[4], 0) / lastHundred.length),
      tail: bars.slice(-5), // lets an open page update without downloading the history again
    },
  };
}

await mkdir(`${OUT}/s`, { recursive: true });
let previous = {};
try {
  previous = JSON.parse(await readFile(`${OUT}/index.json`, 'utf8'));
} catch {}

let records = { version: RECORD_VERSION, made: {}, symbols: {} };
try {
  const old = JSON.parse(await readFile(`${OUT}/records.json`, 'utf8'));
  if (old.version === RECORD_VERSION) records = old;
} catch {}
const listed = new Set(config.watch.map((w) => w.id));
for (const id of Object.keys(records.made)) if (!listed.has(id)) { delete records.made[id]; delete records.symbols[id]; }
if (config.watch.some((w) => records.made[w.id] !== today)) {
  try {
    const { bars } = await fetchBars('^IRX');
    bills = new Map(bars.map((b) => [b[0], b[4] / 100]));
  } catch (e) {
    // Without the interest rate the records would be wrong, so leave yesterday's in place.
    console.log(`FAIL ^IRX  ${e.message}: track records not updated`);
  }
}

const index = { generated: new Date().toISOString(), watch: [], indices: [], macro: [], cryptoFearGreed: null, failed: [] };
let total = 0;
const done = new Map(); // some indexes are on the watchlist too; ask Yahoo once
for (const group of ['watch', 'indices', 'macro']) {
  for (const item of config[group]) {
    total++;
    try {
      const { bars, full, quote } = done.get(item.symbol) ?? (await load(item.symbol, item.id, item, group === 'watch' && bills ? records : null));
      done.set(item.symbol, { bars, full, quote });
      await writeFile(`${OUT}/s/${item.id}.json`, JSON.stringify({ id: item.id, full, bars }));
      index[group].push({ ...item, ...quote });
      console.log(`ok   ${item.symbol}  ${bars.length} bars  ${quote.price}`);
    } catch (e) {
      console.log(`FAIL ${item.symbol}  ${e.message}`);
      index.failed.push(item.id);
      const old = previous[group]?.find((x) => x.id === item.id);
      if (old) index[group].push({ ...old, ...item, open: false });
    }
    await sleep(400);
  }
}

// Symbols taken off the list leave their file behind.
const keep = new Set(['watch', 'indices', 'macro'].flatMap((g) => config[g].map((x) => `${x.id}.json`)));
for (const f of await readdir(`${OUT}/s`)) if (!keep.has(f)) await rm(`${OUT}/s/${f}`);

try {
  const f = (await getJson('https://api.alternative.me/fng/?limit=1')).data[0];
  index.cryptoFearGreed = { value: Number(f.value), label: f.value_classification, date: localDate(Number(f.timestamp), 0) };
} catch (e) {
  console.log(`FAIL crypto fear & greed  ${e.message}`);
  index.cryptoFearGreed = previous.cryptoFearGreed ?? null;
}

// The first run after 6 in the morning, New York time, chooses the day's headlines.
let news = { day: '', items: [] };
try {
  news = JSON.parse(await readFile(`${OUT}/news.json`, 'utf8'));
} catch {}
const [day, hour] = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' }).format(new Date()).split(/[ :]/);
if (!news.items.length || (news.day !== day && Number(hour) >= 6)) {
  const items = await collectNews(UA);
  // Too few means the feeds are down. Keep yesterday's and try again next run.
  if (items.length >= 3) news = { day, items };
}
await writeFile(`${OUT}/news.json`, JSON.stringify(news));

// Nothing usable came back: keep the old timestamp so the page shows its "old data" warning.
const blocked = index.failed.length > total / 2;
if (blocked && previous.generated) index.generated = previous.generated;
await writeFile(`${OUT}/records.json`, JSON.stringify(records));
await writeFile(`${OUT}/index.json`, JSON.stringify(index));
process.exit(blocked ? 2 : 0);
