/**
 * Price collector for the Market Signals page (/t/market-signals/).
 *
 * Reads market/config.json, gets ten years of daily prices for each symbol from
 * Yahoo Finance's chart feed (free, unofficial, needs no key) and writes:
 *
 *   <out>/index.json     latest price for everything, plus the crypto fear & greed reading
 *   <out>/s/<id>.json    daily bars for one symbol: [date, open, high, low, close, volume]
 *
 * If a symbol fails, its previous file is kept and it is listed under "failed", so
 * one bad ticker never blanks the page. Exits with code 2 if more than half fail.
 *
 *   node market/collect.mjs <out-folder>
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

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

async function load(symbol) {
  const json = await getJson(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=10y&interval=1d`,
  );
  const r = json.chart?.result?.[0];
  if (!r?.timestamp) throw new Error('no data');
  const { meta } = r;
  const q = r.indicators.quote[0];

  const byDate = new Map(); // the live bar can repeat a date; the later one wins
  r.timestamp.forEach((ts, i) => {
    const [o, h, l, c] = [q.open[i], q.high[i], q.low[i], q.close[i]];
    if (o == null || h == null || l == null || c == null || c <= 0) return;
    const d = localDate(ts, meta.gmtoffset);
    byDate.set(d, [d, round(o), round(Math.max(h, o, c)), round(Math.min(l, o, c)), round(c), q.volume[i] ?? 0]);
  });
  const bars = [...byDate.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (bars.length < 30) throw new Error(`only ${bars.length} bars`);

  const last = bars.at(-1);
  const session = meta.currentTradingPeriod?.regular;
  const now = Date.now() / 1000;
  const open = !!session && now >= session.start && now < session.end && last[0] === localDate(session.start, meta.gmtoffset);

  const price = round(meta.regularMarketPrice ?? last[4]);
  const pct = meta.regularMarketChangePercent;
  const prev = pct != null ? round(price / (1 + pct / 100)) : bars.at(-2)[4];
  return {
    bars,
    quote: {
      currency: meta.currency,
      price,
      prev,
      changePct: Number((pct ?? (price / prev - 1) * 100).toFixed(2)),
      asOf: new Date(meta.regularMarketTime * 1000).toISOString(),
      open, // true while today's bar is still moving
    },
  };
}

await mkdir(`${OUT}/s`, { recursive: true });
let previous = {};
try {
  previous = JSON.parse(await readFile(`${OUT}/index.json`, 'utf8'));
} catch {}

const index = { generated: new Date().toISOString(), watch: [], indices: [], macro: [], cryptoFearGreed: null, failed: [] };
let total = 0;
for (const group of ['watch', 'indices', 'macro']) {
  for (const item of config[group]) {
    total++;
    try {
      const { bars, quote } = await load(item.symbol);
      await writeFile(`${OUT}/s/${item.id}.json`, JSON.stringify({ id: item.id, bars }));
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

try {
  const f = (await getJson('https://api.alternative.me/fng/?limit=1')).data[0];
  index.cryptoFearGreed = { value: Number(f.value), label: f.value_classification, date: localDate(Number(f.timestamp), 0) };
} catch (e) {
  console.log(`FAIL crypto fear & greed  ${e.message}`);
  index.cryptoFearGreed = previous.cryptoFearGreed ?? null;
}

// Nothing usable came back: keep the old timestamp so the page shows its "old data" warning.
const blocked = index.failed.length > total / 2;
if (blocked && previous.generated) index.generated = previous.generated;
await writeFile(`${OUT}/index.json`, JSON.stringify(index));
process.exit(blocked ? 2 : 0);
