# Parked tools

Four tools were built and working, then taken off the site on 2026-08-17 to leave
What's On as the only thing on minchangyi.com. **Nothing here is broken.** They're just
outside `app/`, so Next.js doesn't build them.

Unit Scratchpad has since been brought back — it lives at `app/t/unit-scratchpad/` and
serves at `/t/unit-scratchpad/`. It's still the **copy-me template**: the cleanest example
of the three-file tool shape (`page.tsx` + component + plain-logic file). Copy that folder
when you build a new tool.

Three are still parked:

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
