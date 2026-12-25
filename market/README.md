# Market Signals data

- `config.json` — the watchlist. Add a line to `watch` with any Yahoo Finance symbol
  (`AAPL`, `005930.KS`, `BTC-USD`), a short `id`, a `name`, and its `home` index
  (`nasdaq`, `sp500`, `dow`, `kospi`, `kosdaq` or `btc`).
- `collect.mjs` — fetches ten years of daily prices for each symbol.
- `.github/workflows/market-signals.yml` — runs it on a schedule and saves the result to
  the `market-data` branch. The page reads that branch from raw.githubusercontent.com,
  which only works while this repository is public.
- The rules, scores and price levels are worked out in the browser:
  `app/t/market-signals/signals.ts`.

Prices come from Yahoo Finance's unofficial chart feed. It is free and needs no key, but
Yahoo can change or block it without notice. If that happens the page keeps the last
prices and shows a warning.
