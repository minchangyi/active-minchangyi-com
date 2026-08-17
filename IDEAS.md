# 5 tools to build on minchangyi.com

All five are already listed in `lib/tools.ts`. One is built; the other four show up
greyed out as "Planned" until you make them. They're picked around what you actually
do — shipping the sibling apps and promoting them — rather than generic web-tool filler.

Ordered roughly easiest to hardest.

---

## 1. Unit Scratchpad — ✅ already built

**What it does.** One box. Type `180 lb` or `72f` or `3 cups` and every sensible
conversion appears at once. Click any result to copy it.

**Why it's the example.** It's the smallest complete tool that still uses every part of
the framework: registry entry, a client component with state, separate logic file,
browser storage, keyboard focus, dark mode. When you build the others, copy this folder
and you inherit all of it.

**Where to take it next.** Currency (needs a free exchange-rate API), or pixel/point
conversions for iOS screen sizes — @1x/@2x/@3x is the kind of math you do constantly.

---

## 2. App Store Kit

**What it does.** Drop in one screenshot or a 1024px icon. Get back every size Apple
asks for, correctly named, in a zip. Optionally frames screenshots in a device bezel
with a caption on top, which is what the App Store listing actually wants.

**Why it fits.** You are about to do this six times over — Daniel, Will, May, Ronnie,
Raphael, Newt — and then again on every update. It's the single most repetitive part of
shipping an app, and it's pure image resizing, which browsers do natively.

**The tricky part.** Getting the icon corner rounding right, and remembering that Apple
rejects icons with transparency. Both are a few lines once you know.

**How it's built.** HTML `<canvas>` for resizing, `JSZip` for the download. No server.
Apple's required sizes go in a plain list at the top of the file so you update one array
when Apple changes the rules.

**Rough effort.** An afternoon for icons. Another for screenshots with bezels.

---

## 3. Post Planner

**What it does.** Write a caption once. See it rendered as it will actually appear on
Instagram and on Threads, side by side, with the "…more" truncation point marked and a
live character count. Saves everything you've written to a library you can search and reuse.

**Why it fits.** You're promoting on both platforms with the same material, and the
awkward part is that they cut copy at different lengths and treat line breaks
differently. Seeing the cut line before you post is the whole value.

**The tricky part.** Nothing technically. The work is in getting the previews visually
honest — wrong font size or wrong truncation point makes the tool useless.

**How it's built.** Pure layout and string handling, plus `useLocalStorage` for the
library. This is the easiest of the four to get right and the fastest to feel useful.

**Rough effort.** An evening.

---

## 4. Launch Board

**What it does.** One page showing every app you're shipping and where it stands — in
review, live, blocked, next up — with the version number, submission date, and a note
field. Edit inline, no save button.

**Why it fits.** You have six sibling apps at six different stages. Right now that state
lives in your head and in scattered chats. One glanceable page is worth more than it
sounds, especially the morning after a rejection when you're trying to remember which
version was in review.

**The tricky part.** Restraint. The temptation is to turn it into a project manager. Keep
it to one screen and one row per app or it becomes another thing to maintain.

**How it's built.** A list in browser storage, plus export/import as a JSON file so you
can move it between your Mac and phone. This is the tool that most tempts you toward a
login — resist it; a file you export is simpler and you own it.

**Rough effort.** An evening, plus ongoing restraint.

---

## 5. Pixel Studio

**What it does.** A grid canvas for drawing sprites. Lock a palette so everything across
the six apps stays visually consistent, draw with a pencil and fill bucket, and export
clean PNGs at 1x through 8x with no blurring. Save palettes and reuse them.

**Why it fits.** Every one of your apps is pixel art, and they're meant to look like
siblings. A shared, locked palette is what actually makes that true. This is also the
one tool here that other people would find and use, which makes it the best candidate if
you ever want the site to bring in traffic the way SEZU does.

**The tricky part.** Undo history and making the canvas feel responsive rather than
laggy. Both solvable, but this is real work, not an evening.

**How it's built.** `<canvas>` with `imageSmoothingEnabled = false` (that one property is
what keeps pixels sharp when you scale up). Export via `canvas.toBlob()`. Palettes and
drawings in browser storage, with file export so nothing is trapped in a browser you
might clear.

**Rough effort.** A few sessions. Build it after the other three so you're comfortable
with the framework first.

---

## Suggested order

**Post Planner** first — smallest, and you'll use it this week promoting Daniel.
Then **App Store Kit**, which pays for itself the next time you submit.
Then **Launch Board**.
Save **Pixel Studio** for when you want a bigger project.

## One thing to decide early

Every one of these stores data in the browser, which means clearing your browser history
wipes it. For Post Planner and Launch Board that would actually hurt. The fix is a small
one — an "Export" button that downloads a JSON file and an "Import" that reads it back —
and it's worth building into the first tool that stores anything you'd miss, then copying
that pattern to the rest.
