#!/usr/bin/env python3
"""
더 그루브 호텔 경쟁사 요금 수집기 (Groove Hotel competitor rate collector)

- 여기어때(yeogi.com) 공개 객실 정보를 하루 한 번 읽어서
  호텔별/날짜별 최저가, 정가, 잔여 객실, 대실가를 저장합니다.
- 전일(직전 수집) 대비 가격 인하, 매진을 찾아냅니다.
- dashboard.html (휴대폰용 대시보드)을 만들고,
  설정되어 있으면 Google Apps Script 웹앱으로 데이터를 보냅니다.

Python 3.8+ 표준 라이브러리만 사용합니다. 설치할 것이 없습니다.
사용법:  python3 collector.py            (전체 수집)
        python3 collector.py --days 3   (테스트: 3일치만)
        python3 collector.py --no-fetch (수집 없이 대시보드만 다시 생성)
"""
import argparse
import json
import os
import re
import random
import sqlite3
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = os.path.dirname(os.path.abspath(__file__))
KST = timezone(timedelta(hours=9))
API = ("https://www.yeogi.com/api/gateway/web-product-api/places/{id}/rooms"
       "?checkIn={ci}&checkOut={co}&channeling=false&personal={g}&isBusinessExternal=false")
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")


def log(msg):
    line = f"[{datetime.now(KST):%Y-%m-%d %H:%M:%S}] {msg}"
    print(line, flush=True)
    with open(os.path.join(BASE, "collector.log"), "a", encoding="utf-8") as f:
        f.write(line + "\n")


def load_config():
    with open(os.path.join(BASE, "config.json"), encoding="utf-8") as f:
        return json.load(f)


# ---------------------------------------------------------------- database
def db_connect():
    os.makedirs(os.path.join(BASE, "data"), exist_ok=True)
    con = sqlite3.connect(os.path.join(BASE, "data", "rates.db"))
    con.executescript("""
    CREATE TABLE IF NOT EXISTS runs(
        run_id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, ok INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS rooms(
        run_id INTEGER, hotel_id INTEGER, stay_date TEXT, room_id INTEGER,
        room_name TEXT, sale INTEGER, strike INTEGER, stock INTEGER,
        sold_out INTEGER, rent_sale INTEGER);
    CREATE TABLE IF NOT EXISTS hotel_day(
        run_id INTEGER, hotel_id INTEGER, stay_date TEXT, min_price INTEGER,
        min_strike INTEGER, avail INTEGER, types_open INTEGER, types_total INTEGER,
        rent_min INTEGER);
    CREATE TABLE IF NOT EXISTS events(
        run_id INTEGER, ts TEXT, kind TEXT, hotel_id INTEGER, stay_date TEXT,
        room_name TEXT, before INTEGER, after INTEGER);
    CREATE INDEX IF NOT EXISTS ix_hd ON hotel_day(run_id, hotel_id, stay_date);
    CREATE INDEX IF NOT EXISTS ix_rm ON rooms(run_id, hotel_id, stay_date);
    CREATE INDEX IF NOT EXISTS ix_rm_hist ON rooms(hotel_id, stay_date, run_id);
    CREATE TABLE IF NOT EXISTS pace(
        hotel_id INTEGER, stay_date TEXT, lead INTEGER, rtype TEXT, price INTEGER,
        stock INTEGER, run_id INTEGER, PRIMARY KEY(hotel_id, stay_date, lead, rtype));
    CREATE TABLE IF NOT EXISTS hotel_meta(
        hotel_id INTEGER PRIMARY KEY, name TEXT, lat REAL, lng REAL,
        rating REAL, reviews INTEGER, updated TEXT);
    """)
    cols = {r[1] for r in con.execute("PRAGMA table_info(rooms)")}
    for c in ("base_cap", "max_cap"):
        if c not in cols:
            con.execute(f"ALTER TABLE rooms ADD COLUMN {c} INTEGER")
    con.commit()
    return con


# ---------------------------------------------------------------- room types
# 비교 가능한 객실끼리 묶습니다. 순서대로 먼저 맞는 규칙이 적용됩니다.
ROOM_TYPES = [
    ("double", "더블 2인"),
    ("twin", "트윈·3인"),
    ("family", "패밀리 4인+"),
    ("theme", "스위트·테마"),
]
SKIP_WORDS = ("대실", "빠른입실", "빠른 입실", "늦은퇴실", "늦은 퇴실")
FAMILY_WORDS = ("패밀리", "family", "포베드", "온돌", "4인")
THEME_WORDS = ("스위트", "suite", "파티", "테라스", "스파", "사우나", "히노끼", "월풀", "미니풀",
               "풀빌라", "루프탑", "바베큐", "글램핑", "노래방", "자쿠지")
TWIN_WORDS = ("트윈", "twin", "2베드", "투베드", "쓰리베드", "트리플", "triple")


# 조건이 붙은 특가: 객실 랜덤 배정, 도보(차량 없는 손님) 전용, 타임딜 등.
# 같은 조건의 객실이 아니므로 '특가 제외' 비교에서는 뺍니다.
# config.json 의 "deal_words" 로 바꿀 수 있습니다.
DEAL_WORDS = ("랜덤", "도보전용", "도보 전용", "도보특가", "타임딜", "타임특가", "타임 특가",
              "선착순", "마감특가", "당일특가")
DEAL_ONLY = re.compile(r"^\s*(오픈|평일|주말|프리미엄|오늘의?)?\s*특가\s*$")
NO_BREAKFAST = ("조식 불포함", "조식불포함", "조식 미포함", "조식미포함", "룸온리", "룸 온리")
# 날짜가 고정된 공휴일. 설날·추석 같은 음력 공휴일과 대체공휴일은 config.json "holidays" 에 적습니다.
FIXED_HOLIDAYS = {"01-01": "신정", "03-01": "삼일절", "05-05": "어린이날", "06-06": "현충일",
                  "08-15": "광복절", "10-03": "개천절", "10-09": "한글날", "12-25": "성탄절"}


def is_deal(name, words=None):
    n = name or ""
    return bool(DEAL_ONLY.match(n)) or any(w in n for w in (words or DEAL_WORDS))


def has_breakfast(name):
    n = name or ""
    return "조식" in n and not any(w in n for w in NO_BREAKFAST)


def holiday_map(cfg):
    """{YYYY-MM-DD: 이름}. 작년~내년의 고정 공휴일 + config 의 holidays."""
    year = datetime.now(KST).year
    out = {f"{y}-{md}": name for y in (year - 1, year, year + 1)
           for md, name in FIXED_HOLIDAYS.items()}
    out.update(cfg.get("holidays") or {})
    return out


def is_peak(ds, hol):
    """숙박 요금이 오르는 밤: 금·토요일, 그리고 다음 날이 공휴일인 밤."""
    d = datetime.strptime(ds, "%Y-%m-%d")
    return d.weekday() in (4, 5) or (d + timedelta(days=1)).strftime("%Y-%m-%d") in hol


def room_type(name, base_cap, max_cap, overrides=None):
    """객실 이름과 인원으로 비교 그룹을 정합니다. None 이면 비교에서 뺍니다."""
    n = (name or "").lower()
    for key, t in (overrides or {}).items():
        if key.lower() in n:
            return None if t == "skip" else t
    if any(w in n for w in SKIP_WORDS) or max_cap == 1:
        return None
    if (base_cap or 0) >= 4 or any(w in n for w in FAMILY_WORDS):
        return "family"
    if any(w in n for w in THEME_WORDS):
        return "theme"
    if base_cap == 3 or any(w in n for w in TWIN_WORDS):
        return "twin"
    return "double"


# ---------------------------------------------------------------- fetching
class Blocked(Exception):
    pass


def fetch_rooms(hotel_id, day, guests):
    ci = day.strftime("%Y-%m-%d")
    co = (day + timedelta(days=1)).strftime("%Y-%m-%d")
    url = API.format(id=hotel_id, ci=ci, co=co, g=guests)
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "ko-KR,ko;q=0.9",
        "Referer": f"https://www.yeogi.com/domestic-accommodations/{hotel_id}",
    })
    last = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                body = r.read().decode("utf-8")
            if body.lstrip().startswith("<"):
                raise Blocked("HTML 응답 (Cloudflare 차단 가능성)")
            return json.loads(body)["body"]
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (403, 429, 503):
                time.sleep(10 * (attempt + 1))
                if attempt == 2:
                    raise Blocked(f"HTTP {e.code}")
            else:
                time.sleep(3)
        except Blocked:
            raise
        except Exception as e:  # network hiccup
            last = e
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"{hotel_id} {ci}: {last}")


def parse_rooms(body):
    out = []
    for r in body.get("rooms") or []:
        stay = r.get("stay") or {}
        rent = r.get("rent") or {}
        price = stay.get("price") or {}
        sale = price.get("salePrice") or price.get("discountPrice")
        strike = price.get("strikePrice")
        sold_out = 0 if sale else 1
        stock = (stay.get("stockCount") or 0) if sale else 0
        rent_sale = (rent.get("price") or {}).get("salePrice")
        cap_text = " ".join(str((p.get("content") or {}).get("text") or "")
                            for p in (r.get("promotions") or []))
        base_cap = re.search(r"기준\s*(\d+)\s*인", cap_text)
        max_cap = re.search(r"최대\s*(\d+)\s*인", cap_text)
        out.append({
            "room_id": r.get("id"), "name": (r.get("name") or "").strip(),
            "sale": sale, "strike": strike, "stock": stock,
            "sold_out": sold_out, "rent_sale": rent_sale,
            "base_cap": int(base_cap.group(1)) if base_cap else None,
            "max_cap": int(max_cap.group(1)) if max_cap else None,
        })
    return out


def summarize(rooms):
    open_rooms = [r for r in rooms if r["sale"]]
    rents = [r["rent_sale"] for r in rooms if r["rent_sale"]]
    if open_rooms:
        cheapest = min(open_rooms, key=lambda r: r["sale"])
        min_price, min_strike = cheapest["sale"], cheapest["strike"]
    else:
        min_price = min_strike = None
    return {
        "min_price": min_price, "min_strike": min_strike,
        "avail": sum(r["stock"] for r in open_rooms),
        "types_open": len(open_rooms), "types_total": len(rooms),
        "rent_min": min(rents) if rents else None,
    }


def save_meta(con, hotel_id, body):
    m = (body or {}).get("meta") or {}
    loc = m.get("location") or {}
    rv = m.get("review") or {}
    if loc.get("latitude") is None:
        return
    con.execute("INSERT OR REPLACE INTO hotel_meta VALUES(?,?,?,?,?,?,?)",
                (hotel_id, m.get("name"), loc.get("latitude"), loc.get("longitude"),
                 rv.get("rate"), rv.get("count"), datetime.now(KST).strftime("%Y-%m-%d")))


def ensure_meta(con, cfg):
    """위치·평점 정보가 없는 호텔만 한 번 읽어 옵니다 (호텔당 1건)."""
    have = {r[0] for r in con.execute("SELECT hotel_id FROM hotel_meta")}
    day = datetime.now(KST).date() + timedelta(days=7)
    for h in cfg["hotels"]:
        if h["id"] in have:
            continue
        try:
            save_meta(con, h["id"], fetch_rooms(h["id"], day, cfg.get("guests", 2)))
            time.sleep(1)
        except Exception as e:
            log(f"위치 정보 실패 {h['name']}: {e}")
    con.commit()


def distance_km(a_lat, a_lng, b_lat, b_lng):
    import math
    r = 6371.0
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dp, dl = p2 - p1, math.radians(b_lng - a_lng)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def collect(con, cfg, days):
    today = datetime.now(KST).date()
    dates = [today + timedelta(days=i) for i in range(days)]
    ts = datetime.now(KST).strftime("%Y-%m-%d %H:%M")
    cur = con.execute("INSERT INTO runs(ts) VALUES(?)", (ts,))
    run_id = cur.lastrowid
    con.commit()
    total = len(dates) * len(cfg["hotels"])
    n = errors = 0
    log(f"수집 시작: 호텔 {len(cfg['hotels'])}곳 x {len(dates)}일 = {total}건 (run {run_id})")
    for h in cfg["hotels"]:
        for d in dates:
            n += 1
            try:
                body = fetch_rooms(h["id"], d, cfg.get("guests", 2))
            except Blocked as e:
                log(f"차단됨: {e}. 수집을 중단합니다. 몇 시간 뒤 다시 시도하세요.")
                con.commit()
                return run_id, False
            except Exception as e:
                errors += 1
                log(f"오류 {h['name']} {d}: {e}")
                continue
            rooms = parse_rooms(body)
            ds = d.strftime("%Y-%m-%d")
            if d == dates[0]:
                save_meta(con, h["id"], body)
            con.executemany(
                "INSERT INTO rooms(run_id, hotel_id, stay_date, room_id, room_name, sale, strike,"
                " stock, sold_out, rent_sale, base_cap, max_cap) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                [(run_id, h["id"], ds, r["room_id"], r["name"], r["sale"], r["strike"],
                  r["stock"], r["sold_out"], r["rent_sale"], r["base_cap"], r["max_cap"])
                 for r in rooms])
            s = summarize(rooms)
            con.execute(
                "INSERT INTO hotel_day VALUES(?,?,?,?,?,?,?,?,?)",
                (run_id, h["id"], ds, s["min_price"], s["min_strike"], s["avail"],
                 s["types_open"], s["types_total"], s["rent_min"]))
            if n % 30 == 0:
                con.commit()
                log(f"  진행 {n}/{total}")
            time.sleep(cfg.get("delay_seconds", 1.2) + random.random() * 0.6)
    ok = errors < total * 0.2
    # 인원 정보가 없는 예전 기록은 같은 객실의 최신 인원 정보로 채웁니다
    con.execute("""
        UPDATE rooms SET
          base_cap=(SELECT r2.base_cap FROM rooms r2 WHERE r2.hotel_id=rooms.hotel_id
                    AND r2.room_id=rooms.room_id AND r2.base_cap IS NOT NULL LIMIT 1),
          max_cap=(SELECT r2.max_cap FROM rooms r2 WHERE r2.hotel_id=rooms.hotel_id
                   AND r2.room_id=rooms.room_id AND r2.max_cap IS NOT NULL LIMIT 1)
        WHERE base_cap IS NULL""")
    con.execute("UPDATE runs SET ok=? WHERE run_id=?", (1 if ok else 0, run_id))
    con.commit()
    log(f"수집 완료: {n - errors}/{total}건 성공")
    return run_id, ok


# ---------------------------------------------------------------- change detection
def detect_events(con, run_id):
    prev = con.execute(
        "SELECT run_id FROM runs WHERE ok=1 AND run_id<? ORDER BY run_id DESC LIMIT 1",
        (run_id,)).fetchone()
    if not prev:
        return 0
    prev_id = prev[0]
    ts = con.execute("SELECT ts FROM runs WHERE run_id=?", (run_id,)).fetchone()[0]
    events = []
    # 객실별 가격 인하 / 인상
    for hid, ds, name, before, after in con.execute("""
        SELECT c.hotel_id, c.stay_date, c.room_name, p.sale, c.sale
        FROM rooms c JOIN rooms p
          ON p.run_id=? AND p.hotel_id=c.hotel_id AND p.stay_date=c.stay_date
         AND p.room_id=c.room_id
        WHERE c.run_id=? AND c.sale IS NOT NULL AND p.sale IS NOT NULL
          AND c.sale<>p.sale""", (prev_id, run_id)):
        events.append((run_id, ts, "drop" if after < before else "rise",
                       hid, ds, name, before, after))
    # 호텔 전체 매진 / 재오픈
    for hid, ds, pa, ca, pp, cp in con.execute("""
        SELECT c.hotel_id, c.stay_date, p.avail, c.avail, p.min_price, c.min_price
        FROM hotel_day c JOIN hotel_day p
          ON p.run_id=? AND p.hotel_id=c.hotel_id AND p.stay_date=c.stay_date
        WHERE c.run_id=?""", (prev_id, run_id)):
        if pp and not cp:
            events.append((run_id, ts, "soldout", hid, ds, "", pa, 0))
        elif cp and not pp:
            events.append((run_id, ts, "reopen", hid, ds, "", 0, ca))
    con.executemany("INSERT INTO events VALUES(?,?,?,?,?,?,?,?)", events)
    con.commit()
    return len(events)


# ---------------------------------------------------------------- dashboard data
def build_data(con, cfg):
    """대시보드용 데이터. 호텔·날짜·객실그룹별 최저가/잔여객실을 계산합니다.
    그룹 "_" 는 그룹 구분 없이 전체 최저가입니다."""
    # 최근 24시간의 수집은 전부, 그 전 7일은 하루 마지막 수집만 (prune 과 같은 기준). 최신이 앞.
    allr = con.execute("SELECT run_id, ts FROM runs WHERE ok=1 ORDER BY run_id DESC").fetchall()
    if not allr:
        return None
    t_last = datetime.strptime(allr[0][1], "%Y-%m-%d %H:%M")
    day_cut = (t_last - timedelta(hours=24)).strftime("%Y-%m-%d %H:%M")
    week_cut = (t_last - timedelta(days=7)).strftime("%Y-%m-%d %H:%M")
    runs, seen_day = [], set()
    for rid, ts in allr:
        if ts < week_cut:
            break
        if ts >= day_cut or ts[:10] not in seen_day:
            runs.append((rid, ts))
        seen_day.add(ts[:10])
    last_id, last_ts = runs[0]
    prev_id = runs[1][0] if len(runs) > 1 else None
    today = datetime.now(KST).strftime("%Y-%m-%d")
    over = {str(k): v for k, v in (cfg.get("room_type_overrides") or {}).items()}
    ts_of = {r[0]: r[1] for r in runs}

    def classify(hid, name, bc, mc):
        return room_type(name, bc, mc, over.get(str(hid)))

    deal_words = cfg.get("deal_words")

    def agg(run_id, compact=True):
        """{hid: {date: {type: [min, strike, avail, open, total]}}}, 대실가 {hid:{date:min}}
        type 뒤에 "!" 가 붙은 키는 조건부 특가를 뺀 값입니다. compact 이면 기본값과 같을 때
        생략하고, 그 유형에 특가 객실뿐이면 None 입니다."""
        out, rent, room_list, types_of = {}, {}, {}, {}
        for hid, ds, name, sale, strike, stock, rs, bc, mc in con.execute(
                "SELECT hotel_id, stay_date, room_name, sale, strike, stock, rent_sale, "
                "base_cap, max_cap FROM rooms WHERE run_id=? AND stay_date>=? "
                "ORDER BY sale IS NULL, sale", (run_id, today)):
            h, t = str(hid), classify(hid, name, bc, mc)
            deal = is_deal(name, deal_words)
            types_of[(h, name)] = (t, deal)
            room_list.setdefault(h, {}).setdefault(ds, []).append(
                [name, sale, strike, stock, t or "-",
                 ("d" if deal else "") + ("b" if has_breakfast(name) else "")])
            if rs:
                cur_r = rent.setdefault(h, {}).get(ds)
                rent[h][ds] = rs if cur_r is None else min(cur_r, rs)
            keys = ["_"] + ([t] if t else [])
            if not deal:
                keys += [k + "!" for k in keys]
            for k in keys:
                g = out.setdefault(h, {}).setdefault(ds, {}).setdefault(k, [None, None, 0, 0, 0])
                g[4] += 1
                if sale:
                    g[3] += 1
                    g[2] += stock or 0
                    if g[0] is None or sale < g[0]:
                        g[0], g[1] = sale, strike
        for days in out.values():
            for g in days.values():
                for k in [k for k in g if not k.endswith("!")]:
                    if k + "!" not in g:
                        g[k + "!"] = None
                    elif compact and g[k + "!"] == g[k]:
                        del g[k + "!"]
        return out, rent, room_list, types_of

    cur, rent, rooms, types_of = agg(last_id)
    for h, days in rent.items():
        for ds, v in days.items():
            if h in cur and ds in cur[h]:
                cur[h][ds]["_"].append(v)
    dates = sorted({ds for h in cur.values() for ds in h})
    # 추천가의 '경쟁 인하' 판단은 직전 수집(몇 시간 전)이 아니라 약 하루 전 수집과 비교합니다
    limit = (datetime.strptime(last_ts, "%Y-%m-%d %H:%M") - timedelta(hours=20)).strftime("%Y-%m-%d %H:%M")
    day_id = next((rid for rid, ts in runs[1:] if ts <= limit), runs[-1][0] if prev_id else None)
    day_ago = agg(day_id)[0] if day_id else {}
    prev = {}
    if prev_id:
        p, _, _, _ = agg(prev_id)
        prev = {h: {ds: {k: (v and [v[0], v[2]]) for k, v in g.items()} for ds, g in days.items()}
                for h, days in p.items()}
    trend = {}
    for rid, _ in reversed(runs):
        a, _, _, _ = agg(rid, compact=False)
        for h, days in a.items():
            for ds, g in days.items():
                for k, v in g.items():
                    trend.setdefault(h, {}).setdefault(ds, {}).setdefault(k, []).append(
                        [ts_of[rid][5:13] + "시", v[0] if v else None])
    for days in trend.values():  # 특가 제외 추이가 기본 추이와 같으면 생략
        for g in days.values():
            for k in [k for k in g if k.endswith("!")]:
                if g[k] == g.get(k[:-1]):
                    del g[k]
    since = (datetime.now(KST) - timedelta(days=7)).strftime("%Y-%m-%d")
    events = []
    for e in con.execute(
            "SELECT ts, kind, hotel_id, stay_date, room_name, before, after FROM events "
            "WHERE ts>=? AND stay_date>=? ORDER BY ts DESC, kind, stay_date LIMIT 600",
            (since, today)):
        e = list(e)
        known = (str(e[2]), e[4]) in types_of
        t, deal = types_of.get((str(e[2]), e[4]), (None, is_deal(e[4], deal_words)))
        if e[1] in ("drop", "rise") and t is None and known:
            continue  # 대실/빠른입실 같은 비교 제외 상품
        e += [t or "-", 1 if deal else 0]
        events.append(e)
    data = {
        "generated": last_ts, "prev_generated": runs[1][1] if prev_id else None,
        "my_id": str(cfg["my_hotel_id"]),
        "drop_alert_percent": cfg.get("drop_alert_percent", 5),
        "room_types": [{"id": k, "name": v} for k, v in ROOM_TYPES],
        "hol": holiday_map(cfg),
        "hotels": hotel_list(con, cfg),
        "dates": dates, "cur": cur, "prev": prev, "rooms": rooms,
        "trend": trend, "events": events,
    }
    data["history"] = build_history(con, cfg, over)
    data["pace"] = build_pace(con, data["hol"])
    data["suggest"] = build_suggestions(con, cfg, data, last_id, day_ago)
    return data


def hotel_list(con, cfg):
    meta = {r[0]: r[1:] for r in con.execute(
        "SELECT hotel_id, lat, lng, rating, reviews FROM hotel_meta")}
    me = meta.get(cfg["my_hotel_id"])
    out = []
    for h in cfg["hotels"]:
        m = meta.get(h["id"])
        km = round(distance_km(me[0], me[1], m[0], m[1]), 1) if (me and m) else None
        out.append({"id": str(h["id"]), "name": h["name"], "area": h.get("area", ""),
                    "km": km, "rating": m[2] if m else None, "reviews": m[3] if m else None,
                    "ref": bool(h.get("ref"))})
    return out


def build_history(con, cfg, over, days_back=400):
    """숙박일별 '마지막으로 본' 최저가. 지난 날짜는 숙박 당일(또는 마지막 수집) 가격입니다.
    {"dates": [...], "v": {hotel: {type: [가격 또는 null, ...]}}}"""
    start = (datetime.now(KST) - timedelta(days=days_back)).strftime("%Y-%m-%d")
    best = {}
    for hid, ds, name, sale, bc, mc in con.execute("""
        SELECT r.hotel_id, r.stay_date, r.room_name, r.sale, r.base_cap, r.max_cap
        FROM rooms r JOIN (
            SELECT hotel_id, stay_date, MAX(run_id) AS m FROM rooms
            WHERE stay_date>=? AND run_id IN (SELECT run_id FROM runs WHERE ok=1)
            GROUP BY hotel_id, stay_date) x
          ON r.hotel_id=x.hotel_id AND r.stay_date=x.stay_date AND r.run_id=x.m
        WHERE r.sale IS NOT NULL""", (start,)):
        h = str(hid)
        t = room_type(name, bc, mc, over.get(h))
        keys = ["_", t] if t else ["_"]
        if not is_deal(name, cfg.get("deal_words")):
            keys += [k + "!" for k in keys]
        for k in keys:
            key = (h, k, ds)
            if key not in best or sale < best[key]:
                best[key] = sale
    dates = sorted({k[2] for k in best})
    idx = {d: i for i, d in enumerate(dates)}
    v = {}
    for (h, k, ds), price in best.items():
        v.setdefault(h, {}).setdefault(k, [None] * len(dates))[idx[ds]] = price
    for g in v.values():  # 특가 제외 기록: 없으면 전부 None, 기본값과 같으면 생략
        for k in [k for k in g if not k.endswith("!")]:
            if k + "!" not in g:
                g[k + "!"] = [None] * len(dates)
            elif g[k + "!"] == g[k]:
                del g[k + "!"]
    return {"dates": dates, "v": v}


def _median(xs):
    xs = sorted(x for x in xs if x is not None)
    if not xs:
        return None
    n = len(xs)
    return xs[n // 2] if n % 2 else (xs[n // 2 - 1] + xs[n // 2]) / 2


# ---------------------------------------------------------------- 임박 가격 변화
PACE_LEADS = 10       # 숙박 며칠 전부터의 가격 변화를 볼지
PACE_KEEP_DAYS = 120  # 숙박일 기준으로 며칠치를 남길지


def _days_between(a, b, _cache={}):
    for x in (a, b):
        if x not in _cache:
            _cache[x] = datetime.strptime(x, "%Y-%m-%d")
    return (_cache[a] - _cache[b]).days


def update_pace(con, cfg):
    """숙박일까지 남은 날(lead)별 최저가를 따로 모아 둡니다: 호텔·숙박일·유형마다 하루 한 줄.
    rooms 표는 약 일주일치만 통째로 남기므로, 임박 가격 변화를 길게 보려면 이 요약이 필요합니다.
    남아 있는 수집 기록을 매번 다시 계산하므로 객실 분류를 바꾸면 최근 기록에도 반영됩니다.
    같은 날 두 번 수집하면 나중 수집이 남습니다. 가격은 조건부 특가를 뺀 최저가, 매진이면 NULL."""
    over = {str(k): v for k, v in (cfg.get("room_type_overrides") or {}).items()}
    deal_words = cfg.get("deal_words")
    run_day = {rid: ts[:10] for rid, ts in con.execute("SELECT run_id, ts FROM runs WHERE ok=1")}
    best = {}
    for rid, hid, ds, name, sale, stock, bc, mc in con.execute(
            "SELECT run_id, hotel_id, stay_date, room_name, sale, stock, base_cap, max_cap "
            "FROM rooms ORDER BY run_id"):
        day = run_day.get(rid)
        if not day:
            continue
        lead = _days_between(ds, day)
        if not 0 <= lead <= PACE_LEADS or is_deal(name, deal_words):
            continue
        t = room_type(name, bc, mc, over.get(str(hid)))
        for k in ("_", t) if t else ("_",):
            cur = best.get((hid, ds, lead, k))
            if cur is None or cur[0] != rid:
                cur = best[(hid, ds, lead, k)] = [rid, None, 0]
            if sale:
                cur[2] += stock or 0
                if cur[1] is None or sale < cur[1]:
                    cur[1] = sale
    con.executemany("INSERT OR REPLACE INTO pace VALUES(?,?,?,?,?,?,?)",
                    [(hid, ds, lead, k, v[1], v[2], v[0]) for (hid, ds, lead, k), v in best.items()])
    cutoff = (datetime.now(KST) - timedelta(days=PACE_KEEP_DAYS)).strftime("%Y-%m-%d")
    con.execute("DELETE FROM pace WHERE stay_date < ?", (cutoff,))
    con.commit()


def build_pace(con, hol):
    """호텔·유형별로 '숙박 N일 전 → 당일' 가격이 평균적으로 어떻게 움직이는지.

    같은 숙박일의 가격을 하루 간격으로 짝지어 (전날 대비 비율) 평균을 내고, 그 비율을
    숙박 10일 전 = 100 에서부터 차례로 곱합니다. 이렇게 하면 평일·주말처럼 가격대가 다른
    날짜를 섞어도 되고, 기록이 이틀만 있어도 그릴 수 있습니다 (적을수록 들쭉날쭉합니다).
    {"v": {hotel: {type: {a|w|p: {"i": [당일..10일 전 지수], "n": [구간별 표본 수],
    "c": [당일 인하 횟수, 당일 표본 수]}}}}}   a=전체, w=평일, p=주말·연휴 밤"""
    by = {}
    for hid, ds, lead, k, price in con.execute(
            "SELECT hotel_id, stay_date, lead, rtype, price FROM pace"):
        by.setdefault((str(hid), k, ds), {})[lead] = price
    acc, peak = {}, {}
    for (h, k, ds), p in by.items():
        if ds not in peak:
            peak[ds] = is_peak(ds, hol)
        for L in range(PACE_LEADS):
            before, after = p.get(L + 1), p.get(L)
            if not before or not after:
                continue  # 하루 전 기록이 없거나 매진
            ratio = max(0.5, min(2.0, after / before))
            for nt in ("a", "p" if peak[ds] else "w"):
                e = acc.setdefault((h, k, nt), {"r": [[0.0, 0] for _ in range(PACE_LEADS)],
                                                "c": [0, 0]})
                e["r"][L][0] += ratio
                e["r"][L][1] += 1
                if L == 0:
                    e["c"][1] += 1
                    e["c"][0] += 1 if after < before else 0
    v = {}
    for (h, k, nt), e in acc.items():
        idx = [100.0] * (PACE_LEADS + 1)
        for L in range(PACE_LEADS - 1, -1, -1):
            total, n = e["r"][L]
            idx[L] = idx[L + 1] * (total / n if n else 1)
        v.setdefault(h, {}).setdefault(k, {})[nt] = {
            "i": [round(x, 1) for x in idx], "n": [n for _, n in e["r"]], "c": e["c"]}
    days = con.execute(
        "SELECT COUNT(DISTINCT substr(ts,1,10)) FROM runs "
        "WHERE run_id IN (SELECT DISTINCT run_id FROM pace)").fetchone()[0]
    return {"leads": PACE_LEADS, "days": days, "v": v}


def lead_baseline(con, cur_run, hol, min_days=3):
    """{(hotel_id, 숙박까지 남은 날, 성수기밤 여부): 평소 잔여객실}.
    객실은 숙박일이 가까워질수록 원래 줄어들므로, '같은 시점'의 지난 기록끼리 비교합니다.
    서로 다른 수집일이 min_days 일 이상 쌓인 경우에만 값을 만듭니다."""
    seen = {}
    for hid, ds, ts, avail in con.execute(
            "SELECT hd.hotel_id, hd.stay_date, r.ts, hd.avail FROM hotel_day hd "
            "JOIN runs r ON r.run_id=hd.run_id WHERE r.ok=1 AND hd.run_id<>? "
            "ORDER BY hd.run_id", (cur_run,)):
        run_day = ts[:10]
        lead = (datetime.strptime(ds, "%Y-%m-%d") - datetime.strptime(run_day, "%Y-%m-%d")).days
        if lead < 0 or avail is None:
            continue
        seen.setdefault((str(hid), lead, is_peak(ds, hol)), {})[run_day] = avail
    return {k: _median(list(v.values())) for k, v in seen.items() if len(v) >= min_days}


def build_suggestions(con, cfg, data, cur_run, day_ago=None):
    """우리 호텔 객실유형별·날짜별 추천가 (설명 가능한 단순 규칙).
    조건부 특가(랜덤배정 등)와 '참고' 호텔은 빼고 계산합니다.

    1) 기준가 = 그날 경쟁 중간가 × 우리 평소 프리미엄
       (평소 프리미엄 = 30일 동안 '우리 가격 ÷ 경쟁 중간가' 의 중간값)
       → 경쟁 호텔들이 주말·연휴에 올리면 같이 오르고, 내리면 같이 내려갑니다.
    2) 수요 보정 = 재고가중치 × 경쟁 잔여객실 감소율 + 매진가중치 × 매진 호텔 비율
       잔여객실 감소율은 호텔마다 '숙박까지 같은 날 수가 남았던 지난 기록'과 비교합니다
       (기록이 3일 이상 쌓이기 전에는 0).
    3) 추천가 = 기준가 × (1 + 수요 보정), 현재가 대비 최대 인상/인하 폭으로 자르고 반올림
    4) 성수기 보호: 경쟁 가격이 평소보다 10% 이상 높거나 수요 보정이 +5% 이상인 날은
       현재가보다 낮게 추천하지 않습니다 (현재가 유지).
    5) 올리지 않는 경우 (현재가 유지):
       - 지난 하루 사이(약 하루 전 수집 대비) 경쟁 호텔의 25% 이상(3곳 이상)이 그 날짜 가격을 내렸을 때
       - 숙박이 2일 이내인데 우리 여기어때 잔여가 평소의 절반 이상 남았을 때
    """
    pc = {"stock_weight": 0.3, "soldout_weight": 0.2, "demand_max": 0.15, "demand_min": -0.10,
          "max_up": 0.30, "max_down": 0.20, "round_to": 5000,
          "peak_market": 0.10, "peak_demand": 0.05,
          "cut_share": 0.25, "cut_min": 3, "stock_lead": 2, "stock_share": 0.5}
    pc.update(cfg.get("pricing") or {})
    me = data["my_id"]
    comps = [h["id"] for h in data["hotels"] if h["id"] != me and not h.get("ref")]
    dates, cur, prev, hol = data["dates"], data["cur"], day_ago or {}, data["hol"]
    clamp = lambda x, lo, hi: max(lo, min(hi, x))
    rt = pc["round_to"] or 1
    rnd = lambda v: int(round(v / rt) * rt)

    def pick(src, h, d, k):
        """특가 제외 값이 따로 있으면 그것을, 없으면 기본값을 돌려줍니다."""
        g = src.get(h, {}).get(d) or {}
        return g[k + "!"] if k + "!" in g else g.get(k)

    # 수요 신호 (객실유형과 무관): 같은 시점 평소 대비 잔여객실 감소율의 평균, 매진 비율
    today = datetime.strptime(data["generated"][:10], "%Y-%m-%d")
    base = lead_baseline(con, cur_run, hol)
    demand = {}
    for d in dates:
        lead = (datetime.strptime(d, "%Y-%m-%d") - today).days
        peak_night = is_peak(d, hol)
        have = [h for h in comps if d in cur.get(h, {})]
        pairs = []
        for h in have:
            b = base.get((h, lead, peak_night))
            if b:
                pairs.append(((cur[h][d].get("_") or [None, None, 0])[2] or 0, b))
        drops = [clamp(1 - a / b, -1, 1) for a, b in pairs]
        sold = [h for h in have if (cur[h][d].get("_") or [None])[0] is None]
        scarcity = sum(drops) / len(drops) if len(drops) >= 3 else 0
        sold_share = len(sold) / len(have) if have else 0
        adj = clamp(pc["stock_weight"] * scarcity + pc["soldout_weight"] * sold_share,
                    pc["demand_min"], pc["demand_max"])
        demand[d] = {"scarcity": round(scarcity, 3), "sold": len(sold), "have": len(have),
                     "adj": round(adj, 3), "lead": lead, "base_n": len(drops),
                     "avail": int(sum(a for a, _ in pairs)),
                     "avail_usual": int(sum(b for _, b in pairs))}

    out = {}
    for t, _ in ROOM_TYPES:
        price = lambda src, h, d: (pick(src, h, d, t) or [None])[0]
        med = {d: _median([price(cur, h, d) for h in comps]) for d in dates}
        mine = {d: price(cur, me, d) for d in dates}
        stock = {d: (pick(cur, me, d, t) or [None, None, 0])[2] for d in dates}
        stock_usual = _median([v for d, v in stock.items() if mine[d]])
        ratios = [mine[d] / med[d] for d in dates if mine[d] and med[d]]
        ratio = _median(ratios)
        mkt_usual = _median(list(med.values()))
        if not ratio or not mkt_usual:
            continue
        rows = {}
        for d in dates:
            if not med[d]:
                continue
            fair = med[d] * ratio
            dm = demand[d]
            sug = fair * (1 + dm["adj"])
            capped = ""
            p_idx = med[d] / mkt_usual - 1
            peak = p_idx >= pc["peak_market"] or dm["adj"] >= pc["peak_demand"]
            if mine[d] and peak and sug < mine[d]:
                sug, capped = mine[d], "peak"
            elif mine[d]:
                hi, lo = mine[d] * (1 + pc["max_up"]), mine[d] * (1 - pc["max_down"])
                if sug > hi:
                    sug, capped = hi, "up"
                elif sug < lo:
                    sug, capped = lo, "down"
            # 약 하루 전 수집 이후 이 유형 가격을 내린 경쟁 호텔 수
            both = [(price(prev, h, d), price(cur, h, d)) for h in comps]
            both = [(p, c) for p, c in both if p and c]
            cuts = sum(1 for p, c in both if c < p)
            if mine[d] and rnd(sug) > mine[d]:
                if both and cuts >= pc["cut_min"] and cuts / len(both) >= pc["cut_share"]:
                    sug, capped = mine[d], "cuts"
                elif (dm["lead"] <= pc["stock_lead"] and stock_usual
                      and (stock[d] or 0) >= pc["stock_share"] * stock_usual):
                    sug, capped = mine[d], "stock"
            rows[d] = {"now": mine[d], "sug": rnd(sug), "fair": rnd(fair), "mkt": int(med[d]),
                       "mkt_usual": int(mkt_usual), "p_idx": round(p_idx, 3), "peak": peak,
                       "ratio": round(ratio, 3), "my_stock": stock[d], "capped": capped,
                       "cuts": cuts, **dm}
        out[t] = rows
    return {"params": pc, "by_type": out}


def prune(con):
    """기록 파일이 계속 커지지 않게 정리합니다 (1시간마다 수집 기준).
    - 객실별 가격(rooms): 최근 24시간의 수집은 전부, 그 전 7일은 하루 마지막 수집만 남깁니다.
      그보다 오래된 수집은 숙박일마다 '마지막으로 본' 기록(추이 화면에 쓰임)만 남깁니다.
    - 호텔·날짜별 요약(hotel_day): 최근 2일은 전부, 그 전 30일까지는 하루 마지막 수집만.
    - 변동 기록(events): 14일."""
    runs = con.execute("SELECT run_id, ts FROM runs WHERE ok=1 ORDER BY run_id").fetchall()
    if not runs:
        return
    now = datetime.now(KST)
    ago = lambda **kw: (now - timedelta(**kw)).strftime("%Y-%m-%d %H:%M")
    last_of_day = {}
    for rid, ts in runs:
        last_of_day[ts[:10]] = rid  # 날짜별 마지막 수집
    daily = set(last_of_day.values())
    keep_rooms = {rid for rid, ts in runs if ts >= ago(hours=24) or (rid in daily and ts >= ago(days=7))}
    keep_rooms.add(runs[-1][0])
    con.execute("CREATE TEMP TABLE IF NOT EXISTS keep_r(run_id INTEGER PRIMARY KEY)")
    con.execute("DELETE FROM keep_r")
    con.executemany("INSERT INTO keep_r VALUES(?)", [(r,) for r in keep_rooms])
    con.execute("""
        DELETE FROM rooms WHERE run_id NOT IN (SELECT run_id FROM keep_r)
          AND (hotel_id, stay_date, run_id) NOT IN (
            SELECT hotel_id, stay_date, MAX(run_id) FROM rooms
            WHERE run_id IN (SELECT run_id FROM runs WHERE ok=1)
            GROUP BY hotel_id, stay_date)""")
    drop_hd = [(rid,) for rid, ts in runs
               if ts < ago(days=30) or (ts < ago(days=2) and rid not in daily)]
    con.executemany("DELETE FROM hotel_day WHERE run_id=?", drop_hd)
    con.execute("DELETE FROM events WHERE ts < ?", (ago(days=14),))
    con.commit()
    con.execute("VACUUM")


def write_dashboard(data):
    with open(os.path.join(BASE, "dashboard_template.html"), encoding="utf-8") as f:
        html = f.read()
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html = html.replace("/*__DATA__*/null", blob)
    out = os.path.join(BASE, "dashboard.html")
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    with open(os.path.join(BASE, "data", "latest.json"), "w", encoding="utf-8") as f:
        f.write(blob)
    return out


def push_apps_script(cfg, data):
    url, token = cfg.get("apps_script_url"), cfg.get("apps_script_token")
    if not url:
        return
    payload = json.dumps({"token": token, "data": data}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=payload, method="POST",
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            log(f"Google 업로드: {r.read().decode('utf-8')[:200]}")
    except Exception as e:
        log(f"Google 업로드 실패: {e}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, help="며칠 앞까지 수집할지 (기본: config)")
    ap.add_argument("--no-fetch", action="store_true", help="수집 없이 대시보드만 생성")
    args = ap.parse_args()
    cfg = load_config()
    con = db_connect()
    ensure_meta(con, cfg)
    fetch_ok = True
    if not args.no_fetch:
        run_id, ok = collect(con, cfg, args.days or cfg.get("days_ahead", 30))
        fetch_ok = ok
        if ok:
            log(f"변동 감지: {detect_events(con, run_id)}건")
    update_pace(con, cfg)
    data = build_data(con, cfg)
    if not data:
        log("성공한 수집 기록이 없습니다.")
        sys.exit(1)
    log(f"대시보드 생성: {write_dashboard(data)}")
    push_apps_script(cfg, data)
    prune(con)
    if not fetch_ok:
        sys.exit(2)  # 수집 실패/차단: 화면은 직전 성공 기록으로 만들었지만 실행은 실패로 표시


if __name__ == "__main__":
    main()
