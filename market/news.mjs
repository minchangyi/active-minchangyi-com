/**
 * Picks a handful of market-wide headlines, one or two per theme. The page doesn't show them:
 * they are leads for the summary Claude writes each morning (see brief.mjs).
 *
 * The feeds are the publishers' own RSS. Only the headline, source, time and link are
 * kept, never the article text.
 */
const FEEDS = [
  ['WSJ', 'https://feeds.content.dowjones.io/public/rss/RSSMarketsMain', 'www.wsj.com'],
  ['CNBC', 'https://www.cnbc.com/id/20910258/device/rss/rss.html', 'www.cnbc.com'], // economy
  ['CNBC', 'https://www.cnbc.com/id/10000664/device/rss/rss.html', 'www.cnbc.com'], // finance
  ['CNBC', 'https://www.cnbc.com/id/100003114/device/rss/rss.html', 'www.cnbc.com'], // top news
  ['New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml', 'www.nytimes.com'],
  ['Federal Reserve', 'https://www.federalreserve.gov/feeds/press_monetary.xml', 'www.federalreserve.gov'],
];

/** The first theme that fits a headline wins, so the order matters. */
const THEMES = [
  ['Stocks', /\b(stocks?|stock market|wall street|s&p 500|nasdaq|dow|ipos?|sell-?offs?|(bear|bull) market|kospi)\b/i],
  ['Interest rates', /\b(fed|fed['’]s|federal (reserve|open market)|fomc|central banks?|interest rates?|rate (hikes?|cuts?)|(raises?|cuts?|holds?) rates|bonds?|yields?|treasury|treasuries)\b/i],
  ['Trade', /\b(tariffs?|trade (truce|deals?|wars?|talks|blacklist)|export (bills?|controls?|curbs?|limits?)|chip export|sanctions)\b/i],
  ['Economy', /\b(inflation|consumer (prices|spending|confidence)|consumers|price increases|wholesale prices|jobless|unemployment|payrolls|jobs report|hiring|gdp|recession|economy|economic growth)\b/i],
  ['AI and chips', /(\bA\.?I\.?(?=[\s,:;’'-]|$)|\b(chips?|chip ?makers?|semiconductors?|nvidia|openai|anthropic|micron|data centers?)\b)/i],
];
/** Advice, lists, personal finance and features. */
const FILLER = /\b(you|your|my|how to|what to|here['’]?s|best|picks?|shopping|watch list|buy now|should|christmas|holiday|movies?|hotel|indicator|says early investor|cast|quiz|see how|opinion|risk report|stock build|minutes of the board)\b|\?|\blive\b|^\d+ /i;
/** Side stories, and other countries' news, give way to American and Korean market news of the same age. */
const ASIDE = /\b(bitcoin|crypto\w*|cyber\w*|hedge funds?|bankers|scandal|smuggling|india|india['’]s|modi['’]s|singapore|japan|japan['’]s|australian?|canada|canadian|u\.?k\.?|britain|british|european?|ecb|france|germany|brazil)\b/i;

const HOUR = 36e5;
const MAX_AGE = 96 * HOUR; // long enough to cover a holiday weekend
const SHOWN = 6;

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&(\w+);/g, (all, n) => NAMED[n] ?? all);

/** Reads one feed. Skips anything without a clear headline, date and link to that publisher. */
export function parse(xml, source, host) {
  const out = [];
  for (const [item] of xml.matchAll(/<item[ >][\s\S]*?<\/item>/g)) {
    const get = (tag) => {
      const m = item.match(new RegExp(`<${tag}(?: [^>]*)?>([\\s\\S]*?)</${tag}>`));
      return m ? decode(m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')).replace(/\s+/g, ' ').trim() : '';
    };
    const at = Date.parse(get('pubDate'));
    const title = get('title');
    let link;
    try { link = new URL(get('link')); } catch { continue; }
    if (!title || title.length > 200 || Number.isNaN(at) || link.protocol !== 'https:' || link.host !== host) continue;
    link.search = ''; // tracking tags
    out.push({ title, source, at, link: link.href });
  }
  return out;
}

const words = (s) => new Set(s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
/** Two headlines about the same story share a good part of their longer words. */
function same(a, b) {
  const [x, y] = [words(a), words(b)];
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both >= 2 && both / Math.min(x.size, y.size) >= 0.4;
}

/** One story per theme first, then the next newest, at most two per theme and three per source. */
export function pick(items, now) {
  const ranked = items
    .filter((n) => n.at <= now + HOUR && now - n.at <= MAX_AGE && !FILLER.test(n.title))
    .map((n) => ({ ...n, theme: THEMES.find(([, re]) => re.test(n.title))?.[0], late: now - n.at + (ASIDE.test(n.title) ? 48 * HOUR : 0) }))
    .filter((n) => n.theme)
    .sort((a, b) => a.late - b.late);
  const out = [];
  const take = (n, perTheme) => {
    if (out.length >= SHOWN || out.includes(n) || out.some((o) => same(o.title, n.title))) return;
    if (out.filter((o) => o.theme === n.theme).length >= perTheme || out.filter((o) => o.source === n.source).length >= 3) return;
    out.push(n);
  };
  for (const n of ranked) take(n, 1);
  for (const n of ranked) take(n, 2);
  const order = THEMES.map(([name]) => name);
  return out
    .sort((a, b) => order.indexOf(a.theme) - order.indexOf(b.theme) || b.at - a.at)
    .map(({ title, source, at, link, theme }) => ({ theme, title, source, link, at: new Date(at).toISOString() }));
}

export async function collectNews(ua, now = Date.now()) {
  const all = [];
  for (const [source, url, host] of FEEDS) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const found = parse(await res.text(), source, host);
      all.push(...found);
      console.log(`news ${source}  ${found.length} headlines`);
    } catch (e) {
      console.log(`FAIL news ${source}  ${e.message}`);
    }
  }
  return pick(all, now);
}
