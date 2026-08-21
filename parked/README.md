# Parked tools

Six tools were built and working, then taken off the site to keep minchangyi.com down to
the two pages that get used. **Nothing here is broken.** They're just outside `app/`, so
Next.js doesn't build them.

- `calculator/` — Calculator. A whole sentence of maths in one box, plus tips, percentages
  and unit-price comparison. Parked 2026-08-18.
- `paste-cleaner/` — Paste Cleaner. Strips the damage out of text copied from Word or a
  PDF, and shows you where the invisible characters are. Parked 2026-08-18.
- `unit-scratchpad/` — Unit Scratchpad. Type `180 lb`, get every conversion. Parked
  2026-08-18. Still the **copy-me template**: the cleanest example of the three-file tool
  shape (`page.tsx` + component + plain-logic file). Copy this folder when you build a new
  tool, even though it isn't live.
- `start/` — Start Page. Every link, two keystrokes away. Its `links.ts` still lists the
  old tool addresses; fix those if you bring it back.
- `prompts/` — Prompt Library. Reusable prompts with fill-in-the-blank slots.
- `decisions/` — Decision Log. What you decided, why, and whether it worked.

## To bring one back

Two steps.

**1. Move the folder into `app/t/`:**

```bash
mkdir -p app/t
mv parked/prompts app/t/prompts
```

**2. Add its entry back to `lib/tools.ts`.** The entries are preserved below — paste the one
you want into the `TOOLS` array.

```ts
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
    icon: '\u21c4',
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
    slug: 'start',
    name: 'Start Page',
    tagline: 'Every link I use, two keystrokes away.',
    description:
      'The page I open in every new tab. My links, what I said I would do this week, and one old decision to look back at.',
    icon: '◧',
    category: 'Mine',
    status: 'live',
    private: true,
    keywords: ['home', 'start', 'links', 'launcher', 'dashboard', 'new tab'],
  },
  {
    slug: 'prompts',
    name: 'Prompt Library',
    tagline: 'Prompts worth keeping, with the blanks filled in for me.',
    description:
      'Reusable prompts with fill-in-the-blank slots. Pick one, fill the blanks, copy. Sorted so the ones I actually use stay near the top.',
    icon: '❯',
    category: 'Mine',
    status: 'live',
    private: true,
    keywords: ['prompt', 'claude', 'ai', 'template', 'snippet', 'library'],
  },
  {
    slug: 'decisions',
    name: 'Decision Log',
    tagline: 'What I decided, why, and whether it worked.',
    description:
      'Two sentences at the time saves an hour of re-litigating it later. Old decisions come back around to ask how they turned out.',
    icon: '⚖',
    category: 'Mine',
    status: 'live',
    private: true,
    keywords: ['decision', 'log', 'why', 'record', 'review', 'journal'],
  },
```

Then push to `main` — GitHub Actions builds and deploys it. (`npm run deploy` from your
Mac still works too.)

## Your saved data is still there

Anything you typed into the Prompt Library or Decision Log lives in your browser, not in
these files. Taking the pages off the site doesn't erase it — put the page back and it
reappears, as long as you're in the same browser.
