# Putting the site on minchangyi.com

About 30 minutes of actual work, once. Then every future update is one command.

You've done this before for sezu.us, so most of it will look familiar. The one difference:
**don't run `firebase init` in this folder.** It would overwrite `firebase.json`, which is
already set up correctly. Step 5 below does the same job without touching it.

---

## Before you start

You need three things. You probably have the first already.

- **A terminal.** Open Spotlight (⌘ Space), type `Terminal`, hit enter.
- **Node.js 20 or newer.** Check by typing `node -v` and pressing enter. If you get a
  version number starting with 20, 22 or higher, you're set. If you get
  "command not found", download the **LTS** installer from
  [nodejs.org](https://nodejs.org) and run it.
- **The folder.** It's at `Desktop/Minchang Yi/minchangyi-com`.

### Getting the terminal into the right folder

This trips everyone up, so: type `cd ` (with a space after it), then **drag the
`minchangyi-com` folder from Finder into the terminal window**. It'll paste the path for
you. Press enter.

To check you're in the right place, type `ls` and press enter. You should see `app`,
`components`, `lib`, `package.json` and this file listed.

Every command below assumes you're in that folder.

---

## Step 1 — Install the site's dependencies

```bash
npm install
```

Takes a minute or two and prints a lot of text. It's downloading Next.js, React and
Tailwind into a `node_modules` folder. You only do this once.

Warnings in yellow are normal and safe to ignore. Only red `ERR!` lines matter.

## Step 2 — Check it actually runs

```bash
npm run dev
```

It'll print a local address, usually `http://localhost:3000`. Open that in your browser.
You should see the homepage with the tool cards, and `localhost:3000/nyc` should show
What's On.

When you're satisfied, press **Ctrl + C** in the terminal to stop it.

This step is optional but worth doing — it's much easier to fix a problem here than after
it's live.

## Step 3 — Install the Firebase command-line tool

```bash
npm install -g firebase-tools
```

If that fails with a permissions error, put `sudo ` in front of it and enter your Mac
password:

```bash
sudo npm install -g firebase-tools
```

## Step 4 — Sign in to Firebase

```bash
firebase login
```

A browser window opens. Pick the same Google account you use for sezu.us. Come back to the
terminal when it says you're logged in.

## Step 5 — Create a project and connect this folder to it

**Make a new project, separate from SEZU.** One project per site keeps things simple, and
this project will also hold your sync database later (see `SETUP-SYNC.md`). Sharing a
project with SEZU would mean extra configuration you don't need.

1. Go to the [Firebase console](https://console.firebase.google.com) → **Create a project**.
2. Name it something like `minchangyi-com`. Note the **project ID** it generates — it's
   shown under the name and might have numbers appended, like `minchangyi-com-4f2a1`.
3. Google Analytics: turn it **off**. This site is for you; you don't need visitor tracking.
4. Once it's created, click **Build → Hosting** in the left sidebar and click
   **Get started**. Click through the setup screens it shows — you can ignore the commands
   it suggests, since your folder is already configured.

Now link your folder to it. Back in the terminal:

```bash
firebase use --add
```

Pick your new project from the list with the arrow keys and press enter. When it asks for
an alias, type `default`.

This creates a small file called `.firebaserc` that just records which project this folder
publishes to. It does not touch `firebase.json`.

## Step 6 — Deploy

```bash
npm run deploy
```

This builds the site and uploads it. It takes a minute or so.

When it finishes it prints a **Hosting URL** — something like
`https://minchangyi-com.web.app`. Open it. **Your site is now live on the internet.**

Check `/nyc` works too: `https://your-project.web.app/nyc/`

Stop here if you like. That URL works forever and is a perfectly good place to keep your
tools. The next step is only about putting it on the domain you own.

---

## Step 7 — Connect minchangyi.com

1. Firebase console → **Hosting** → **Add custom domain**.
2. Type `minchangyi.com` → **Continue**.
3. It'll ask you to prove you own the domain by adding a **TXT record**, then to point the
   domain at Firebase with two **A records**. It shows you the exact values — keep this
   page open.
4. In a second tab, log in wherever you bought minchangyi.com (GoDaddy, Namecheap, Google
   Domains/Squarespace, Cloudflare — whichever you used) and find the **DNS** settings.
5. Add the records Firebase gave you:
   - The **TXT** record for verification, exactly as shown.
   - Two **A** records, both with host/name `@`, pointing to the two IP addresses Firebase
     lists (they usually start `151.101.`).
6. If there's already an A record or a parking page record for `@`, **delete it** — it'll
   fight with the new ones.
7. Back in Firebase, click **Verify**.

Then wait. Verification is usually minutes but DNS can take up to 24 hours to spread.
Firebase issues the HTTPS certificate automatically once it sees the records — the console
will show "Needs setup" → "Pending" → "Connected". You don't have to do anything during
that time.

### Also add www

Repeat step 7 with `www.minchangyi.com`. Firebase will offer to redirect it to the bare
domain — say yes. That way both addresses work.

---

## Every time you want to publish a change after this

That's the whole thing:

```bash
npm run deploy
```

One command, from that folder. Everything above was one-time setup.

This is what you'll run after the Thursday events refresh drops a new `events.ts` into the
folder — the file lands on your disk automatically, but nothing is live until you deploy.

**You no longer have to be at the Mac for this.** `GITHUB-DEPLOY.md` is set up and running,
so anything pushed to `main` builds and publishes itself in about two minutes. `npm run
deploy` still works and is quicker when you're already in the terminal; the two routes reach
the same place.

---

## If something goes wrong

**`command not found: npm`** — Node isn't installed. Go back to "Before you start".

**`command not found: firebase`** — step 3 didn't finish. Run it again with `sudo`.

**`Error: Failed to get Firebase project`** — you're not logged in, or the folder isn't
linked. Run `firebase login` then `firebase use --add` again.

**The deploy succeeds but the page is blank** — check you opened the `.web.app` URL from
the terminal output, not `localhost`. If it's genuinely blank, run `npm run build` on its
own and read the error.

**Domain shows a certificate warning** — the certificate is still being issued. Give it a
few more hours. This is normal for the first day.

**Domain still shows your old parking page** — either an old A record is still there, or
your browser cached it. Delete any leftover `@` A records, then try in a private window.

**You want to start over** — delete the `.firebaserc` file and run `firebase use --add`
again. Nothing else is affected.

---

## What comes after

Once the domain is connected, `SETUP-SYNC.md` is the natural next step — about 15 minutes,
in the same Firebase project you just made. That's what makes your saved events, prompts
and decisions follow you from your laptop to your phone. Until then the header says
"this device only", and everything still works, just per-browser.
