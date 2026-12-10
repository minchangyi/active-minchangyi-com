# 그루브 경쟁 요금 (rate tracker)

Served at https://minchangyi.com/groove-rates/ (private: noindex, not in the sitemap,
but anyone with the link can open it).

- `collector.py` — reads 여기어때 for every hotel in `config.json`, 30 nights ahead,
  stores it in `data/rates.db`, and writes `dashboard.html` from `dashboard_template.html`.
- `.github/workflows/groove-rates.yml` runs it every 2 hours and redeploys.
  The repo is public, so runs are free. It is started by an outside timer
  (`trigger.gs`, a Google Apps Script that calls GitHub's API) with GitHub's own
  schedule as a backup; a run skips itself if the last collection began under
  90 minutes ago, so the two never double up.
  History, the built page and `collector.log` live on the `rates-data` branch.
  Run it by hand from GitHub → Actions → Groove rates → Run workflow; untick
  "Collect from 여기어때" to only rebuild the page from saved history.
- The normal deploy (`firebase-hosting-merge.yml`) copies the latest page from
  `rates-data`, so pushing other changes to the site keeps it.

## How the comparison works

- **Middle price, not average.** "경쟁 중간가" is the median of competitors' cheapest
  price for the chosen room type, so a few expensive hotels don't skew it.
- **특가 제외 switch (on by default).** Rooms whose name marks a restricted deal
  (랜덤 배정, 도보전용, 타임딜 …, see `DEAL_WORDS` in `collector.py`) are left out of the
  comparison. Override the word list with `"deal_words": [...]` in `config.json`.
  Suggested prices always use the deal-excluded figures.
- **조식 포함** is detected from the room name and shown as a tag.
- **Peak nights** (red dates, "주말·연휴 프리미엄") are Friday, Saturday and the night
  before a public holiday. Sunday night counts as a weekday. Fixed-date holidays are built
  in; lunar holidays and substitute holidays go in `"holidays"` in `config.json`
  (2027 is filled in except 부처님오신날 — add it, and local event dates if useful,
  as `"YYYY-MM-DD": "이름"`).
- **Reference hotels.** `"ref": true` on a hotel in `config.json` keeps it on the page
  (tagged 참고) but out of the middle price, rank and suggested price. Currently set on
  에이본호텔, 라마다 군산, 베스트웨스턴 군산 and 맨션 브릿지.
- **Our room groups.** Rooms are grouped from their names; `"room_type_overrides"` in
  `config.json` corrects that per hotel. For 더 그루브, 코지 3룸, 펠리씨티 and 어프리씨티4
  are set to 패밀리 because their prices sit at the family-room level (about 1.3× the
  competitors' family middle price, the same premium as our doubles and twins).
  어프리씨티2 stays in 스위트·테마 (a two-person room).
- **추천가** = competitors' middle price × our usual premium × demand adjustment, then:
  it is never raised when 25%+ of competitors (3 or more) cut that night's price over the
  past day, or when the stay is within 2 days and half or more of our usual 여기어때
  allotment is unsold. Competitor rooms-left is compared with past runs at the same number
  of days before the stay (needs 3 days of history; 0 until then). Tunable under
  `"pricing"` in `config.json`.
- **임박 가격 변화** (추이 tab). The `pace` table keeps each hotel's cheapest price per
  room type at 10…0 days before every stay night (deals excluded, 120 days kept). The view
  chains the average day-over-day change into a curve from D-10 to the stay day, split by
  weekday and peak nights, with how often each hotel cuts its price on the day. A hotel
  appears once it has 3 nights of records; treat it as rough until about two weeks in.
- **Alerts** are grouped per hotel and night; "우리 순위" lists nights where our price rank
  changed since the previous run.
- The page shows a red banner when the last collection is more than 5 hours old.

## Housekeeping

- `prune()` keeps every run from the last 24 hours, the last run of each day for 7 days,
  and only each night's last-seen prices before that; per-hotel daily summaries for
  30 days (one per day after 2 days); change events for 14 days.
- The collector exits with code 2 when a run fails or is blocked; the workflow still
  publishes the last good data and marks the run failed so GitHub emails you.
- Add or remove hotels in `config.json` (`id` is the number in the 여기어때 address).
- The Google Apps Script upload is not configured here (no `apps_script_url`), on purpose.
