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
 * NOTE (2026-08-17): the site was cut back to What's On only. The tools
 * that used to live here are in `parked/` with their registry entries
 * saved in `parked/README.md` — moving a folder back into app/t/ and
 * pasting its entry below is all it takes to revive one. Unit Scratchpad
 * came back that way; three are still parked.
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
    slug: 'calculator',
    name: 'Calculator',
    tagline: 'Sums, tips, percentages and which box is actually cheaper.',
    description:
      'A calculator you can type a whole sentence of maths into, plus the three sums that otherwise send me hunting for my phone: splitting a bill, working out a percentage, and comparing two shelf prices.',
    icon: '\u{1F9EE}',
    category: 'Everyday',
    status: 'live',
    keywords: ['calculator', 'maths', 'math', 'tip', 'split', 'bill', 'percent', 'percentage', 'unit price', 'compare', 'cheaper'],
  },

  {
    slug: 'unit-scratchpad',
    name: 'Unit Scratchpad',
    tagline: 'Type a messy line, get every conversion at once.',
    description:
      'A single input box that understands things like "180 lb", "3 cups", or "72f" and instantly shows every sensible conversion. No dropdowns, no picking units from a menu.',
    icon: '⇄',
    category: 'Everyday',
    status: 'live',
    keywords: ['convert', 'units', 'metric', 'imperial', 'temperature', 'weight', 'volume'],
  },

  {
    slug: 'paste-cleaner',
    name: 'Paste Cleaner',
    tagline: 'Strips the junk out of anything copied from Word or a PDF.',
    description:
      'Paste in text that came out of Word, a PDF or an email and get it back clean: curly quotes straightened, non-breaking and zero-width characters gone, hyphenated line breaks rejoined. Every fix is switchable, and it will show you exactly where the invisible characters are hiding.',
    icon: '\u{1F9F9}',
    category: 'Everyday',
    status: 'live',
    keywords: ['paste', 'clean', 'text', 'word', 'pdf', 'quotes', 'smart quotes', 'invisible', 'zero width', 'whitespace', 'strip formatting'],
  },

  {
    slug: 'bib-gourmand',
    name: 'Bib Gourmands',
    tagline: 'Michelin\u2019s good-value picks around New York, in one list.',
    description:
      'Every MICHELIN Bib Gourmand I could account for in the 2025 New York selection \u2014 the Inspectors\u2019 value award, roughly two courses and a drink for $40 or less. Filter by borough or search a cuisine; each one opens a map.',
    icon: '\u{1F37D}\uFE0F',
    category: 'Food',
    status: 'live',
    keywords: ['michelin', 'bib gourmand', 'restaurants', 'nyc', 'new york', 'brooklyn', 'queens', 'eating out', 'dinner', 'cheap eats', 'value'],
  },

  // The three still-parked tools are in `parked/`, with their registry
  // entries saved in `parked/README.md`. The unbuilt ideas are still written
  // up in IDEAS.md, IDEAS-2.md and IDEAS-3.md.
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
