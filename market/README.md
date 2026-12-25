# Market Signals data

- `config.json` — the watchlist. Add a line to `watch` with any Yahoo Finance symbol
  (`AAPL`, `005930.KS`, `BTC-USD`), a short `id`, a `name`, and its `home` index
  (`nasdaq`, `sp500`, `dow`, `kospi`, `kosdaq` or `btc`). Add `"kind": "index"` for an index, which
  can't be bought directly. Saving the file on `main` starts a collection by itself.
  `shares` is the number of shares (or coins) in billions, all classes, last checked
  2026-12-25. The page multiplies it by the price to get the market cap that sets the order.
  Update it after a stock split. Leave it out for an index or fund: indexes go first
  and funds last, each in file order.
- `collect.mjs` — fetches every day of history for each symbol once a day, and just the last
  few days on every other run. It keeps ten years for the charts and works out each rule's
  track record from all of it (`records.json`), using the same code as the page.
- `news.mjs` — picks about six market-wide headlines a day from the publishers' own RSS feeds
  (WSJ, CNBC, New York Times, Federal Reserve). They aren't shown: they are leads for the summary.
- `brief.mjs` — checks and publishes the news summary on the Market tab. Claude writes it each
  morning in a scheduled task called "Market news summary" and it goes to the `market-brief` branch.
  If a day is missed the last one stays, with its date, for four days.
- `trigger.gs` — a Google Apps Script timer that starts the collection every 2 hours,
  from the same project as the 그루브 timer. GitHub's own schedule is only a backup: it often
  skips runs for hours.
- `.github/workflows/market-signals.yml` — runs the collector and saves the result to
  the `market-data` branch. The page reads that branch from raw.githubusercontent.com,
  which only works while this repository is public.
- The rules, scores and price levels are worked out in the browser:
  `app/t/market-signals/signals.ts`.

Prices come from Yahoo Finance's unofficial chart feed. It is free and needs no key, but
Yahoo can change or block it without notice. If that happens the page keeps the last
prices and shows a warning.
