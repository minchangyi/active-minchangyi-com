/**
 * ============================================================
 *  THE TOOL REGISTRY  —  the one file you edit to add a tool
 * ============================================================
 *
 * This is the single source of truth for the whole site.
 * The homepage grid, the search box, the nav, and the sitemap
 * all read from this list. Nothing else needs updating.
 *
 * TO ADD A NEW TOOL:
 *   1. Add an entry to the TOOLS array below.
 *   2. Create the folder  app/t/<your-slug>/page.tsx
 *      (copy app/t/unit-scratchpad — it's the worked example)
 *   3. Done. It shows up on the homepage automatically.
 *
 * The `status` field lets you list an idea before you build it —
 * "planned" tools appear greyed out and are not clickable.
 *
 * The `private` field marks a tool as yours: it gets a "no search
 * engines" tag and stays out of the sitemap, so it won't turn up
 * when someone googles your name.
 *
 * NOTE (2026-08-18): the everyday tools — Calculator, Unit Scratchpad and
 * Paste Cleaner — were parked again, leaving What's On and Bib Gourmands.
 * Everything parked is in `parked/` with its registry entry saved in
 * `parked/README.md`; moving a folder back into app/t/ and pasting its
 * entry below is all it takes to revive one. Six are parked.
 */

export type ToolStatus = 'live' | 'beta' | 'planned';

export type Tool = {
  /** URL segment. The page lives at app/t/<slug>/page.tsx and serves at /t/<slug> */
  slug: string;
  /**
   * Optional short address. Set this and the page serves at /<path>/ instead of
   * /t/<slug>/, with its folder at app/<path>/page.tsx. Only worth it for a page
   * you type by hand — every exception is one more thing to remember.
   */
  path?: string;
  /** Shown on the card and as the page title */
  name: string;
  /** One line. Shown on the card. Keep it under ~70 characters. */
  tagline: string;
  /** Longer description, shown at the top of the tool's own page. */
  description: string;
  /** A single emoji or short string used as the card icon. */
  icon: string;
  /** Groups tools on the homepage. Add new categories freely. */
  category: string;
  /** live = built, beta = works but rough, planned = idea only (not clickable) */
  status: ToolStatus;
  /** Words you might search for. Powers the homepage filter box. */
  keywords: string[];
  /**
   * Yours only. Adds a noindex tag and keeps the page out of the sitemap.
   * NOTE: this hides the page from Google, not from people. Anyone who knows
   * the address can still open it, so don't put secrets in the page itself.
   */
  private?: boolean;
};

export const TOOLS: Tool[] = [
  {
    slug: 'nyc',
    path: 'nyc',
    name: "What's On",
    tagline: 'Worth leaving the apartment for, NYC and NJ.',
    description:
      'The things happening around New York and Jersey City that I would actually go to, with the past ones hidden and the ones closing soon pushed up. Refreshed every Thursday. A kept list, not a feed.',
    icon: '\u{1F5FD}',
    category: 'Mine',
    status: 'live',
    private: true,
    keywords: ['nyc', 'new york', 'nj', 'jersey', 'events', 'concerts', 'festivals', 'museums', 'weekend', 'things to do'],
  },




  {
    slug: 'bib-gourmand',
    name: 'Bib Gourmands',
    tagline: 'Michelin\u2019s good-value picks in New York, Seoul and Busan.',
    description:
      'The MICHELIN Bib Gourmands I could account for across New York, Seoul and Busan \u2014 the Inspectors\u2019 value award, roughly two courses and a drink for $40 or 45,000 won. Filter by city or district, search a cuisine, or see them on a map.',
    icon: '\u{1F37D}\uFE0F',
    category: 'Food',
    status: 'live',
    keywords: ['michelin', 'bib gourmand', 'restaurants', 'nyc', 'new york', 'brooklyn', 'queens', 'seoul', 'busan', 'korea', 'korean', 'eating out', 'dinner', 'cheap eats', 'value'],
  },

  {
    slug: 'groove-rates',
    // Not a Next page: the collector writes public/groove-rates/index.html at deploy
    // time (see .github/workflows/groove-rates.yml and rates/README.md).
    path: 'groove-rates',
    name: '그루브 경쟁 요금',
    tagline: 'The Groove vs. 17 Gunsan hotels on 여기어때, next 30 nights.',
    description:
      'Competitor rates for 더 그루브 호텔, collected from 여기어때 twice a day: cheapest price by room type, rooms left, price drops and sell-outs, trends and a suggested rate.',
    icon: '\u{1F3E8}',
    category: 'Mine',
    status: 'live',
    private: true,
    keywords: ['hotel', 'groove', '그루브', '군산', 'gunsan', 'rates', '요금', '여기어때', 'competitors'],
  },

  {
    slug: 'market-signals',
    name: 'Market Signals',
    tagline: 'Buy and sell rules, price levels, and fear and greed.',
    description:
      'My watchlist run through fixed chart rules: a score, price levels, the market backdrop and a fear and greed gauge, next to how each rule has actually done.',
    icon: '\u{1F4C8}',
    category: 'Mine',
    status: 'live',
    private: true,
    keywords: ['stocks', 'market', 'signals', 'rsi', 'bollinger', 'fear', 'greed', 'kospi', 'nasdaq', 'bitcoin', 'chart', 'watchlist', '주식', '공포탐욕'],
  },

  // The six parked tools are in `parked/`, with their registry entries saved
  // in `parked/README.md`. The unbuilt ideas are still written up in
  // IDEAS.md, IDEAS-2.md and IDEAS-3.md.
];

// ---------------------------------------------------------------------------
// Helpers used by the pages. You should not need to touch anything below here.
// ---------------------------------------------------------------------------

export const LIVE_TOOLS = TOOLS.filter((t) => t.status !== 'planned');

/** Only these get listed for search engines. */
export const PUBLIC_TOOLS = LIVE_TOOLS.filter((t) => !t.private);

export function getTool(slug: string): Tool | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

/** Where a tool actually lives. Everything that links to a tool uses this. */
export function toolHref(tool: Tool): string {
  return tool.path ? `/${tool.path}/` : `/t/${tool.slug}/`;
}

/**
 * Builds the <head> tags for a tool page, including the "no search engines"
 * tag for anything marked private. Every tool page uses this.
 */
export function toolMetadata(slug: string) {
  const tool = getTool(slug);
  if (!tool) return {};
  return {
    title: tool.name,
    description: tool.description,
    ...(tool.private ? { robots: { index: false, follow: false } } : {}),
  };
}
