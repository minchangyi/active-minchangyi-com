# minchangyi.com

A personal tools site. Every tool runs entirely in the visitor's browser — no server, no database, no accounts. The whole site builds into a folder of plain files that Firebase serves.

Same stack as sezu.us, so the workflow should feel familiar.

---

## Running it

```bash
npm install     # once, the first time
npm run dev     # then open http://localhost:3000
```

The page reloads by itself whenever you save a file.

## Putting it live

Push to `main`. GitHub Actions builds the site and deploys it to Firebase by itself,
usually inside two minutes. Nothing to run, and it works with the laptop shut — that's the
normal path now, and `GITHUB-DEPLOY.md` is the record of how it was set up.

From your Mac you can still publish directly, which is quicker when you're already sitting
in the terminal:

```bash
npm run deploy
```

That runs the build and pushes it to Firebase in one step. Both routes end up in the same
place.

**First time ever? Follow `DEPLOY.md` instead** — it walks through the whole thing step by
step, including connecting the minchangyi.com domain and what to do when it goes wrong.

The short version, if you just need the reminder:

```bash
npm install -g firebase-tools     # if you don't already have it
firebase login
firebase use --add                # pick your Firebase project, call the alias "default"
```

Then in the Firebase console → Hosting → Add custom domain → `minchangyi.com`, and copy
the two DNS records it gives you into wherever you bought the domain.

---

## How to add a new tool

Three steps. Nothing else in the site needs touching.

**1. Add it to the registry.** Open `lib/tools.ts` and add an entry:

```ts
{
  slug: 'my-tool',                    // becomes minchangyi.com/t/my-tool
  name: 'My Tool',
  tagline: 'One line for the card.',
  description: 'A sentence or two shown at the top of the tool page.',
  icon: '🔧',
  category: 'Everyday',               // groups it on the homepage
  status: 'live',                     // 'planned' shows it greyed out and unclickable
  keywords: ['search', 'terms'],
}
```

**2. Copy the example folder.** Unit Scratchpad is parked — it lives in `parked/` rather
than on the site — but it's still the cleanest example of the three-file shape, so copy it
from there:

```bash
cp -r parked/unit-scratchpad app/t/my-tool
```

**3. Open `app/t/my-tool/page.tsx`** and change the one line near the top:

```ts
const SLUG = 'my-tool';
```

Then rewrite the two other files in that folder with your actual tool. Refresh the
homepage and it's there.

### Listing an idea before you build it

Set `status: 'planned'` in the registry and skip steps 2 and 3. It appears on the
homepage greyed out. When you're ready to build, flip it to `'live'` and add the folder.

### Giving a tool a short address

Most tools live at `/t/<slug>`. If you want a short one you'd type by hand, add
`path: 'nyc'` to the registry entry and put the folder at `app/nyc/` instead of
`app/t/nyc/`. Everything else — the homepage card, the sitemap — follows automatically.

Worth doing once or twice, not for everything. `/t/` being the default is what stops you
having to remember where each page lives. What's On (`/nyc`) is the one that uses it.

### Keeping a tool out of Google

Add `private: true` to its registry entry. That adds a "no search engines" tag and leaves
it out of the sitemap, so it won't turn up when someone googles your name.

It hides the page from Google, **not** from people — anyone who knows the address can still
open it. So don't put anything genuinely sensitive in the page's own code. Your saved data
is a different matter: that's protected properly by the Firestore rules.

---

## Saving data in a tool

Use `useSyncedState` instead of `useState`. Same shape, but it saves:

```ts
const [items, setItems, sync] = useSyncedState('my-tool-items', []);
```

It writes to this browser immediately — so the tool is instant, works offline, and works
before you've set up Firebase at all. If Firebase is configured and you're signed in, it
also mirrors to your private cloud document and picks up changes from your other devices.

`sync.loaded` tells you whether the saved value has come back yet. Show a "Loading…" line
until it's true, or the tool will flash empty for a moment.

Sync is off until you follow **SETUP-SYNC.md** (about 15 minutes). Until then the header
says "this device only" and everything still works.

---

## What each file does

```
lib/tools.ts            THE REGISTRY. The one file you edit most. Everything reads from it.
lib/site.ts             Site name, domain, tagline. Change once, updates everywhere.
lib/data.ts             Shapes and storage keys shared between tools, plus date helpers.
lib/sync.tsx            useSyncedState — saves to this browser and the cloud at once.
lib/firebase.ts         Starts Firebase, but only if it's configured.
lib/firebaseConfig.ts   ← paste your Firebase values here to turn on sync.
lib/useLocalStorage.ts  The simpler, browser-only version. Fine for throwaway state.

app/layout.tsx          The wrapper every page sits in — nav on top, footer below.
app/page.tsx            The homepage.
app/about/page.tsx      The about page.
app/globals.css         All the colors and shared styles, including dark mode.
app/sitemap.ts          Builds the sitemap from the registry, skipping private tools.

components/Nav.tsx        Header and footer.
components/SyncBadge.tsx  The sign-in control and sync indicator in the header.
components/ToolGrid.tsx   The homepage grid and filter box.
components/ToolShell.tsx  The frame around every tool page (back link, title, description).

DEPLOY.md               First-time setup: Firebase, deploying, connecting the domain.
GITHUB-DEPLOY.md        How pushing to main became the deploy. Done already; kept as the record.
SETUP-SYNC.md           Turning on sync so your saved data follows you between devices.
.github/workflows/      The automation that builds and deploys on every push to main.

app/nyc/                What's On. Edit events.ts to change the list.
app/t/bib-gourmand/     Bib Gourmands. Edit bibs.ts to change the restaurants.

parked/                 Six finished tools currently off the site, each with its registry
                        entry saved in parked/README.md. Outside app/, so nothing here is
                        built — and nothing here is broken.
parked/unit-scratchpad/ The worked example. Copy this folder to start a new tool.
  page.tsx                Wires the registry entry to the UI. Change SLUG and you're done.
  Scratchpad.tsx          The interactive part. Note 'use client' on line 1 — anything
                          with buttons, typing, or state needs that line.
  convert.ts              Plain logic, no React. Keeps the interactive file readable.

firebase.json           Deploy settings. Tells Firebase to serve the /out folder.
firestore.rules         Who can read your data. Deploy with `firebase deploy --only firestore:rules`.
next.config.mjs         Tells Next.js to build a static folder instead of running a server.
```

## Two rules worth remembering

**Anything interactive needs `'use client'` as the very first line of the file.** Buttons,
typing, anything that changes on screen. If you get an error mentioning hooks or
`useState`, that line is missing.

**There is no server.** Nothing runs on a machine you control between the browser and
Firebase. That means a tool can never hold a secret in its code — anything you type into
the source is visible to anyone who views the page.

The way around it, since you're the only user: have the tool ask *you* for a key once and
keep it in browser storage. It never enters the source, and a stranger who finds the page
just sees an empty box. That's how you'd add anything needing an API key later.
