# Deploying from anywhere (including your phone)

About 20 minutes, once, on your Mac. After this you never need the terminal to publish
again — and neither do I, which is what makes phone-only building possible.

## What you end up with

Right now: you change a file → you open Terminal → `npm run deploy`.

After this: anything changes on GitHub → GitHub builds and deploys it by itself → live in
about two minutes.

Which means from your phone you can say *"add a tip calculator"*, I edit the files and push
them to GitHub, and the site updates. No laptop involved. The Thursday events refresh can
publish itself too, instead of waiting for you.

You also get version history for free: every change recorded, anything revertable. That
matters more now that the site is live.

---

## Part A — Put the code on GitHub

We'll use the **GitHub Desktop** app rather than the terminal. Pushing code from the command
line needs access tokens and is the single most common place people get stuck; the app
handles all of that with a login button.

### A1. Make a GitHub account

If you don't have one: [github.com/signup](https://github.com/signup). Free. Any username.

### A2. Install GitHub Desktop

Download from [desktop.github.com](https://desktop.github.com), open it, and sign in with
the account from A1.

### A3. Add this project

1. In GitHub Desktop: **File → Add Local Repository**.
2. Click **Choose…** and select `Desktop/Minchang Yi/minchangyi-com`.
3. It'll say *"this directory does not appear to be a Git repository"* — click the
   **create a repository** link in that message.
4. Name: `minchangyi-com`. Leave the rest as-is. Click **Create Repository**.

### A4. Publish it

1. Click **Publish repository** at the top.
2. **Keep "Keep this code private" ticked.** Your events list, links and notes are in here.
3. Click **Publish repository**.

Your code is now on GitHub. The repo address will be
`github.com/YOUR-USERNAME/minchangyi-com`.

> Private repos still get free GitHub Actions minutes — 2,000 a month. A deploy uses about
> two, so you'd have to publish 30 times a day to run out.

---

## Part B — Let GitHub deploy to Firebase

GitHub needs its own permission to publish to Firebase. Firebase has a command that creates
that permission and wires up the automation in one go.

In Terminal:

```
cd "/Users/minchangyi/Desktop/Minchang Yi/minchangyi-com" && firebase init hosting:github
```

It asks a short series of questions. Answer them like this:

| It asks | Answer |
| --- | --- |
| For which GitHub repository…? | `YOUR-USERNAME/minchangyi-com` |
| Set up the workflow to run a build script before every deploy? | **Yes** |
| What script should be run before every deploy? | `npm ci && npm run build` |
| Set up automatic deployment to your site's live channel when a PR is merged? | **Yes** |
| What is the name of the GitHub branch associated with your site's live channel? | `main` |
| **File firebase.json already exists. Overwrite?** | **No** — this one matters |

A browser window opens partway through so GitHub can grant access. Approve it.

When it finishes, it will have created a `.github/workflows/` folder in your project. That's
the automation. Commit and push it: back in GitHub Desktop you'll see the new files listed —
type a summary like `add deploy automation` and click **Commit to main**, then **Push
origin**.

---

## Part C — Check it works

1. Go to `github.com/YOUR-USERNAME/minchangyi-com` and click the **Actions** tab.
2. You should see a run either in progress (yellow dot) or finished (green tick).
3. If it's green, open minchangyi.com — it was just published by GitHub, not by you.

A red X means it failed. Click into the run, and send me what the red step says — the usual
culprit is the Node version, which is a one-line fix in the workflow file.

---

## How you use it after this

**From your phone**, in a Cowork session:

> "add a page that converts tips"
> "the Sep 26 event is wrong, remove it"
> "make the homepage headline shorter"

I edit the files, push to GitHub, GitHub deploys, and the change is live in about two
minutes. You confirm on your phone.

**On your Mac**, if you'd rather work locally, nothing changes about how you edit — but
publishing becomes: commit and push in GitHub Desktop instead of `npm run deploy`. Both
still work; pushing is just the one that also works when the laptop is shut.

**The Thursday events refresh** should be switched over once this is running, so it pushes
its updated list straight to GitHub and publishes itself. Ask me to update it and I'll
change the scheduled task.

---

## If something goes wrong

**GitHub Desktop can't find the folder** — make sure you picked `minchangyi-com`, the folder
with `package.json` in it, not the `Minchang Yi` folder above it.

**`firebase init hosting:github` says you're not logged in** — run `firebase login` first.

**It asks to overwrite `firebase.json`** — say No. That file is hand-configured and the
default would break the site's caching and URLs.

**The Action fails on `npm ci`** — usually `package-lock.json` being out of step. Run
`npm install` locally, then commit and push the updated lock file.

**The Action goes green but the site didn't change** — you're probably looking at a cached
page. Hard-refresh, or check in a private window.

**You want to undo something you published** — that's what the history is for. Tell me what
to roll back and I'll revert that commit; GitHub redeploys the previous version
automatically.
