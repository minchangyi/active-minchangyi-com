# 10 more tools — nothing to do with the apps

A different angle from the first list. These are general-purpose, and most of them lean
on the one real advantage your site has over the competition: **there is no server, so
nothing you drop in can possibly be uploaded anywhere.**

That matters more than it sounds. Almost every free PDF tool, image compressor, and CSV
viewer online works by sending your file to a company's server. People paste bank
statements, contracts, and medical forms into those. Your site physically cannot do that,
and saying so honestly on the page is a real reason for someone to use yours instead.

So the pattern worth chasing: **things people currently do on sketchy upload sites.**

Full write-ups for the top five, shorter notes for the rest.

---

## 1. PDF Workbench ⭐ my pick

**What it does.** Drop in one or more PDFs. Merge them, split one into pieces, reorder or
rotate pages, delete pages, extract a range, or export a page as an image. Page thumbnails
you can drag around. Download when done.

**Why it's the strongest idea here.** It is the single most-searched-for thing on this
list, the existing free options are genuinely bad and genuinely invasive, and the privacy
claim is unarguable rather than marketing. It is also the tool *you* will use — every
scanned form, contract, and tax document ends up needing one of these operations.

**The tricky part.** "Compress PDF" is the operation everyone wants and the one that's
hardest to do well, because real compression means re-encoding the embedded images. Ship
without it. Merge, split, reorder, rotate, and delete cover most of the need and are all
straightforward.

**How it's built.** `pdf-lib` does the page surgery. `pdf.js` renders the thumbnails so
people can see what they're dragging. Both are mature and run fully in the browser.

**Effort.** A weekend for merge and split. Another for drag-to-reorder thumbnails, which
is where most of the polish lives.

---

## 2. Photo Prep

**What it does.** Drop in photos. Resize, compress, convert format, and strip metadata —
in one pass, on a whole batch. Especially: **HEIC to JPG**, which is the thing every Mac
and iPhone user needs constantly and which no built-in tool does in bulk.

**Why it's worth building.** HEIC conversion alone justifies it. Beyond that, the metadata
stripping is quietly important: photos straight off a phone carry GPS coordinates, and
people post them without knowing. A tool that shows you "this photo says exactly where
your house is" and offers one button to remove it is doing real work.

**The tricky part.** HEIC needs a WebAssembly decoder (`libheif-js`), which is a chunky
download. Load it only when someone actually drops a HEIC file, so the page stays fast for
everyone else.

**How it's built.** Canvas for resize and convert, `browser-image-compression` for quality
targeting, `exifr` to read metadata before you strip it. Batch through a queue with a
progress bar — dropping 200 photos should not freeze the tab.

**Effort.** A weekend without HEIC, a bit more with it.

---

## 3. Paste Cleaner

**What it does.** Paste text in, get clean text out. Fixes the damage that copying out of
Word, Google Docs, PDFs, and emails does: curly quotes, em-dash lookalikes, non-breaking
spaces, zero-width characters, hard line breaks mid-sentence, double spaces, stray
hyphenation from PDF columns. Shows you exactly what it changed, and lets you toggle each
fix.

**Why it's worth building.** You write for a living, so you hit this constantly — and the
invisible-character problem in particular is maddening because you can't see the thing
that's breaking your layout. A tool that highlights invisible characters is worth the
whole build on its own.

**The tricky part.** Restraint about the em dash. A lot of "cleaners" mangle intentional
punctuation. Every fix should be individually switchable and off by default if it's a
judgment call.

**How it's built.** Pure string handling, no libraries. This is the easiest real tool on
the list and probably the one you'd use most.

**Effort.** An evening.

---

## 4. Sheet Peek

**What it does.** Drop a CSV or Excel file and immediately get a proper sortable, filterable
table, plus a summary of each column — type, range, how many blanks, most common values —
and one-click quick charts.

**Why it's worth building.** Opening a CSV is annoying out of proportion to how simple it
should be. Excel mangles things, Numbers is slow, and online viewers want your data.
The column summary is the part that makes it more than a table: drop a file and instantly
see that a column you assumed was numeric has 40 blanks in it.

**The tricky part.** Staying fast past about 50,000 rows. Render only visible rows
(virtualized scrolling) or the tab locks up.

**How it's built.** `papaparse` for CSV, `sheetjs` for Excel. Charts are optional and can
come later — the table and the column summary carry it.

**Effort.** A weekend for table and summary. Charts add another.

---

## 5. Subscription Tracker

**What it does.** A single page listing what you pay for, how much, and when it renews.
Shows the real monthly and annual totals, flags what's renewing in the next 30 days, and
sorts by "most expensive per use."

**Why it's worth building.** Subscription cost is the classic thing nobody has an accurate
number for, and the moment you total it up you cancel something. It also doesn't belong in
a spreadsheet, because the useful part is the renewal warning.

**The tricky part.** Reminders. A static site can't email you, so the warning only works
when you visit. Be honest about that on the page rather than pretending otherwise.

**How it's built.** A list in browser storage plus JSON export/import. This is one of the
tools that genuinely needs the export button — losing it to a cleared cache would be
irritating enough to stop using it.

**Effort.** An evening, plus the export/import.

---

## The other five, shorter

**6. Screenshot Framer.** Drop a screenshot, get it on a padded gradient background with
rounded corners and a soft shadow — the look everyone uses for social posts and slides.
Optional device frame. Pure canvas work, maybe an evening, and immediately useful to you
for both promo posts and SEZU article images.

**7. Contrast Checker.** Two colors in, WCAG pass/fail out, with a "nudge this until it
passes" slider that most checkers don't have. Small, and one of the few things a designer
opens weekly. Pairs naturally with a palette generator on the same page.

**8. Time Zone Strip.** Pick a few cities and see a single horizontal bar of aligned hours,
with the workable overlap shaded. Drag a handle to pick a time and read it off in every
zone at once. Far better than converting one time at a time. Uses the browser's built-in
timezone support — no library needed.

**9. Redactor.** Black out parts of an image or PDF page *permanently*. The reason this
matters: drawing a black rectangle in Preview or Acrobat often leaves the underlying text
selectable, and people have leaked real information that way. Doing it properly means
flattening the page to an image with the box burned in. Genuinely useful, and a good story.

**10. Quick Bits.** One page, several micro-tools that are too small to deserve their own:
QR code generator, passphrase generator, random picker, character counter, case converter,
timestamp converter. Each is 20 lines. Bundling them keeps your homepage from filling with
thin cards, and it's a good place to dump anything small you build later.

---

## What genuinely won't work here

Worth knowing before you get attached to an idea. With no server, you cannot build:

- Anything needing a secret API key — it would sit in the page source for anyone to steal.
  That rules out most AI features, paid data feeds, and anything billed per request.
- Anything that syncs between your phone and laptop, or between two people. Browser
  storage is per-device and per-browser.
- Anything that emails, texts, or notifies you when you're not on the page.
- Anything that needs to remember something for a visitor who comes back on a different
  device.

Free public APIs with no key are fine (exchange rates, weather, holidays), and so is
anything that only reads files the visitor drops in — which is most of this list.

---

## If you only build one

**PDF Workbench.** Biggest real-world need, clearest reason to use yours over the
alternatives, and the most likely to bring people to the site on its own.

**If you want a win this week instead:** Paste Cleaner. One evening, no libraries, and
you'd use it the next day.
