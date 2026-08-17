# Turning on sync

About 15 minutes, once. After this, your prompts, decisions, and weekly list follow you
between your laptop and your phone.

**You don't have to do this to use the site.** Everything works right now — it just saves
to whichever browser you're in. The header says "this device only" until you finish these
steps, then it says "synced".

---

## What you're setting up

Two things, both in the Firebase project that already hosts the site:

- **Firestore** — a small database that holds your notes
- **Google sign-in** — so Firebase knows the data is yours

Nobody else can read it. The rules in `firestore.rules` only allow a signed-in person to
touch their own data, and there's an optional second lock at the end of this guide that
restricts it to your account specifically.

---

## Step 1 — Create the database

1. Open the [Firebase console](https://console.firebase.google.com) and pick the project
   hosting minchangyi.com.
2. Left sidebar → **Firestore Database** → **Create database**.
3. Choose a location near you (`nam5` is fine for the US). This can't be changed later, but
   it only affects speed.
4. When it asks about rules, pick **production mode**. You're replacing them in step 4
   anyway.

## Step 2 — Turn on Google sign-in

1. Left sidebar → **Authentication** → **Get started**.
2. Pick **Google** from the list of providers → toggle **Enable**.
3. Set a support email (yours) → **Save**.

Then, still in Authentication → **Settings** → **Authorized domains**, make sure
`minchangyi.com` is listed. Add it if it isn't. `localhost` is there by default, which is
what lets sign-in work while you're testing locally.

## Step 3 — Copy your config into the site

1. Firebase console → gear icon → **Project settings**.
2. Scroll to **Your apps**. If there's no web app yet, click the `</>` icon to create one
   (any nickname; skip the hosting step, you've already got that).
3. You'll see a block that looks like `const firebaseConfig = { apiKey: "...", ... }`.
4. Open `lib/firebaseConfig.ts` in this project and copy each value across.

Those values are safe to have in your code — Google designs them to be public. They say
*which* project to talk to; they don't grant access to it. Access comes from the rules.

## Step 4 — Publish the rules

From this folder:

```bash
firebase deploy --only firestore:rules
```

That uploads `firestore.rules`, which is what actually keeps your data private.

## Step 5 — Try it

```bash
npm run dev
```

Open the site, click **Turn on sync** in the header, pick your Google account. The badge
should turn into a green dot and say "synced".

Now write something in the Decision Log, then open the same page on your phone and sign in
with the same account. It should be there.

Deploy for real when you're happy:

```bash
npm run deploy
```

---

## The optional second lock

Right now any Google account could sign in and store *their* own separate data. They could
never see yours — but if you'd rather no one else can sign in at all, do this:

1. While signed in, click the green **synced** badge in the header. It shows your account
   ID (a long string of letters and numbers). Copy it.
2. Paste it into `ALLOWED_UID` in `lib/firebaseConfig.ts`.
3. Open `firestore.rules` and follow the comment at the top to hard-code the same ID, then
   run `firebase deploy --only firestore:rules` again.

Step 2 stops the website from syncing for anyone else. Step 3 is the one that actually
matters, because it's enforced by Google's servers rather than by your page.

---

## If something goes wrong

**"Sign-in failed"** — usually the domain isn't authorized. Authentication → Settings →
Authorized domains, add the one you're on.

**The popup opens and closes instantly** — a popup blocker. Allow popups for the site.

**Badge says "synced" but nothing appears on the other device** — check you signed in with
the same Google account on both. The badge shows the account ID; they should match.

**"Missing or insufficient permissions" in the browser console** — the rules didn't deploy.
Run `firebase deploy --only firestore:rules` again and watch for errors.

**Everything broke and you want out** — blank out the values in `lib/firebaseConfig.ts`.
The site falls back to browser-only storage and keeps working; your local data is untouched.

---

## What sync does and doesn't do

**Does:** keep your data current across every device you sign into, keep working offline and
catch up when you reconnect, and survive you clearing your browser.

**Doesn't:** merge two conflicting edits. If you change the same thing on your phone and
laptop while offline, the most recent edit wins and the other is lost. For one person's
notes that's the right trade — anything cleverer means resolving conflicts by hand.

**Cost:** free. The Firestore free tier is 50,000 reads and 20,000 writes a day. You are one
person writing notes; you will use a rounding error of that.
