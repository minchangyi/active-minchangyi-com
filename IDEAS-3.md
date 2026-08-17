# Tools for an audience of one

If nobody else is meant to use these, two limits I gave you earlier stop applying. Worth
knowing before you read the ideas, because they change what's worth building.

## Unlock 1: you can use paid APIs after all

I said you can't use anything needing an API key, because the key would sit in your page
source for anyone to steal. That's true for a key you *ship*. It isn't true for a key
**you paste in once and your browser remembers**.

A tool can have a settings box: paste your key, it goes into browser storage, it never
touches the source code and nobody else ever sees it. If a stranger finds the page, they
just see an empty box.

That opens up AI features, paid data, weather, currency, anything. Use it deliberately —
one shared "Settings" page where all your keys live, and every tool reads from there.

## Unlock 2: you can have real sync

Browser storage is stuck on one device, which is a real problem once these tools hold
things you care about. Since you're the only user, there's a clean fix: **Firestore, which
you already have** — it comes with the Firebase project hosting the site.

One Google sign-in button, security rules locked to your account only, and every tool
syncs between your laptop and phone instantly. Free at your volume. It's maybe an hour of
setup once, and then every tool below gets it for free.

Without it, half these ideas are notes trapped on one laptop. With it, they're actually
usable. I'd do this before building the ideas that store anything.

---

# 10 ideas

## 1. Start Page ⭐ build this first

**What it does.** Replaces your browser's new-tab page. Your actual links — Firebase
console, App Store Connect, Search Console, AdSense, your repos — arranged how you think,
not alphabetically. Today's date and week number. A short list of what you said you'd do
this week. One search box that jumps to any link with two keystrokes.

**Why first.** It's the front door to everything else on this list, so every tool you build
later gets a home the moment it exists. And it's the one you'd see fifty times a day, which
means it's the one that actually changes how your day feels.

**The good part about it being private.** You can hardcode everything. No settings screen,
no "add a link" UI — just edit a list in the file when you want a new link. That's an hour
of work instead of a weekend.

**Effort.** An evening. Then set it as your new-tab page and keep tweaking it forever.

---

## 2. Prompt Library

**What it does.** Your reusable prompts, saved with fill-in-the-blank slots. Pick one, fill
the blanks, hit copy. Tag them, search them, keep the ones that worked.

**Why it's worth building.** You run a lot of Claude sessions, and the good prompts are
currently scattered across old chats where you can't find them. The fill-in-the-blank part
is what makes it more than a notes file — "review this for X, focusing on Y" becomes two
boxes and a copy button instead of a rewrite each time.

**Nice extra.** A "last used" timestamp. After a month you'll see which prompts you
actually reach for, which is worth knowing.

**Effort.** An evening. Add the variable-filling on day two.

---

## 3. Cheatsheet

**What it does.** One searchable page of the things you re-look-up. The deploy command for
each site. The Xcode setting you always forget. Your Firebase project IDs. The exact
wording of the App Review reply that worked. Search box at the top, everything on one page.

**Why private makes it possible.** A public cheatsheet has to be general and therefore
useless. This one is *your* commands, with *your* project names filled in, including the
things you'd never publish. That's the whole value.

**The trap.** Don't build an editor. Keep the content in a markdown file you edit directly
and let the page render it — otherwise you'll spend the time building a CMS and never write
the content.

**Effort.** An afternoon. Grows forever after that.

---

## 4. Decision Log

**What it does.** Record a decision, the options you rejected, and what you expected to
happen. That's it. Later it resurfaces the entry and asks: did that work out?

**Why it's the most underrated thing here.** You're making a steady stream of real
decisions — six apps, naming, scope, what to build next — and right now the reasoning
evaporates. Six months later you can't remember why Newt kept the name Newton in the code,
and you re-litigate it. Two sentences at the time would have saved that.

**The part that makes it work.** The resurfacing. A log you never reread is a diary. Have
the Start Page show one old decision a day and it becomes something else entirely.

**Effort.** An evening. The value shows up in month three, which is why almost nobody
builds one.

---

## 5. Daily Note

**What it does.** Opens straight into today's note, already dated, cursor in the box.
Yesterday is one key away. Everything is searchable, and the whole history exports as
markdown files.

**Why it beats a notes app.** No app to open, no file to name, no folder to choose. The
friction of *deciding where to put it* is the reason most notes don't get written. This one
has exactly one place to put things.

**Keep it dumb.** No tags, no folders, no linking. Date, text, search. The moment it grows
features it becomes a thing you maintain instead of a thing you use.

**Effort.** An evening.

---

## 6. Style Linter

**What it does.** Paste a draft. It flags *your* specific tics — the crutch words you
overuse, sentences past a length you've decided is too long, the constructions you know you
lean on. You define the list; it's not a generic grammar checker.

**Why yours would be better than an off-the-shelf one.** Generic checkers flag things you
don't care about and miss the two or three habits that are actually yours. You know what
yours are, or you will after running it a few times.

**How to start it.** Run a month of your writing through a word-frequency count first, look
at what shows up too often, and seed the list from that. The tool is easy; knowing what to
flag is the real work.

**Effort.** An evening for the tool, plus ongoing tuning of the list.

---

## 7. Income Dashboard

**What it does.** One page showing what's actually coming in — AdSense, App Store sales,
anything else — as a trend, not a set of separate portals you check at different times.
Drop in the CSV exports, or type numbers monthly if that's easier.

**Why it's worth it.** Right now the answer to "how is this going" lives in three dashboards
that each show a different time window and none of which show the total. Seeing one line
across everything is a different feeling, especially as the apps start earning alongside
SEZU.

**Be honest about the effort.** Both Apple and Google make you download the reports by hand,
so this has a monthly chore attached. If that chore is the thing that kills it, the version
where you type in six numbers once a month works nearly as well.

**Effort.** A weekend with CSV parsing. An evening for the type-it-in version.

---

## 8. Stuff Log

**What it does.** What you own that has a warranty or a renewal — laptop, appliances,
domains, insurance. When you bought it, what it cost, when the coverage ends, where the
receipt is. Warns you about anything ending in the next two months.

**Why it's genuinely useful.** Warranty claims fail because you can't find the receipt.
Domains lapse because the renewal email landed in a folder. Both are entirely preventable
by a list you look at occasionally, and neither is worth a subscription service.

**Effort.** An evening. One of the few here that's basically done once it's built.

---

## 9. Weekly Review

**What it does.** Five questions, once a week. What moved, what stalled, what's next. It
opens with *last week's answers already on screen*, so you're always writing against what
you said seven days ago.

**Why the pre-filling matters.** A blank review form gets skipped. One that says "last week
you said you'd finish the Post Planner" is much harder to close without answering.

**Pairs with.** Decision Log and Start Page — the review is where you'd notice the pattern
across both.

**Effort.** An evening, assuming sync is already in place.

---

## 10. Session Notes

**What it does.** A log of what you asked Claude to build, what came back, and whether it
worked. Searchable, with the prompt attached.

**Why it fits you specifically.** You're running several Cowork sessions at once, sometimes
on the same files, and the record of what each one did disappears when the session ends.
When something breaks a week later, "which session touched this and what was I trying to
do" is currently unanswerable.

**Keep it to three fields.** What I wanted, what happened, would I do it that way again.
Anything more and you won't fill it in.

**Effort.** An evening. Real payoff around the tenth entry.

---

# One change to the site itself

Right now the homepage lists everything publicly and the sitemap tells Google about it.
Since these are yours, it's worth adding a `private: true` flag to the registry that:

- keeps those tools off the sitemap and adds a `noindex` tag, so they don't show up in
  search results
- optionally hides them from the homepage unless you visit a specific URL

They'd still technically be reachable by anyone who guessed the address, so this isn't
security — don't put anything genuinely sensitive in the page source regardless. But it
keeps your private notepad from turning up when someone googles your name, which is
probably the actual concern.

Say the word and I'll add it.

---

# If you only build two

**Start Page**, then **Prompt Library**. The first one you'll see fifty times a day, which
is the only reliable way a personal tool survives past week two. The second saves you real
time immediately.

Then **Decision Log** — not because it feels useful now, but because it's the one you'll be
glad about in six months, and it costs an evening.

**Before any of them, set up the Firestore sync.** Otherwise you'll build three tools you
like and then discover none of them exist on your phone.
