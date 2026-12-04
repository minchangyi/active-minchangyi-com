# 그루브 경쟁 요금 (rate tracker)

Served at https://minchangyi.com/groove-rates/ (private: noindex, not in the sitemap,
but anyone with the link can open it).

- `collector.py` — reads 여기어때 for every hotel in `config.json`, 30 nights ahead,
  stores it in `data/rates.db`, and writes `dashboard.html` from `dashboard_template.html`.
  Same script as `~/groove-rate-tracker` on the Mac, plus `prune()` (keeps the last 14 runs
  in full, and only the last-seen price per night before that) and exit code 2 when a run
  fails or is blocked.
- `.github/workflows/groove-rates.yml` runs it at 09:13 and 17:13 KST and redeploys.
  History, the built page and `collector.log` live on the `rates-data` branch.
- The normal deploy (`firebase-hosting-merge.yml`) copies the latest page from
  `rates-data`, so pushing other changes to the site keeps it.

Add or remove hotels in `config.json` (`id` is the number in the 여기어때 address).
Run it now: GitHub → Actions → Groove rates → Run workflow.
The Google Apps Script upload is not configured here (no `apps_script_url`), on purpose.
