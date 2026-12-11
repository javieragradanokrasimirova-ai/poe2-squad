"""Collect and persist a normalized Path of Exile 2 market snapshot."""

import argparse
import json
import math
import re
import sqlite3
import sys
import time
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
BLACKLIST = ROOT / "knowledge" / "poe1-blacklist.json"
USER_AGENT = "PoE2-Squad/1.0 (personal non-commercial dashboard)"
TARGET_LEAGUE = "Conquerors of Wraeclast"
SCOUT = "https://api.poe2scout.com/poe2/Leagues"
NINJA = "https://poe.ninja/poe2/api"
SCOUT_CATEGORIES = (
    "currency", "fragments", "runes", "essences", "ritual", "delirium",
    "breach", "abyss", "uncutgems", "lineagesupportgems", "ultimatum", "idol",
)
NINJA_TYPES = (
    "Currency", "Fragments", "Runes", "Essences", "SoulCores", "Expedition",
    "Ritual", "Delirium", "Breach", "UncutGems", "LineageSupportGems", "Idols", "Abyss",
)
CATEGORY_ALIASES = {
    "soulcores": "ultimatum", "idols": "idol", "ritualomens": "ritual",
    "abyssalbones": "abyss", "expeditioncoinageartifacts": "expedition",
}


def utf8_console():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")


def timestamp():
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def read_json(path):
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def forbidden_patterns(blacklist):
    return [
        (term, re.compile(term["pattern"], re.IGNORECASE))
        for term in blacklist["forbiddenTerms"]
    ]


def write_json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with NamedTemporaryFile(
            mode="w", encoding="utf-8", newline="\n", dir=path.parent, delete=False
        ) as file:
            temporary = Path(file.name)
            json.dump(payload, file, ensure_ascii=False, indent=2, allow_nan=False)
            file.write("\n")
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def number(value):
    if isinstance(value, (int, float)) and math.isfinite(value):
        return value
    return None


def positive(value):
    return number(value) is not None and value > 0


class FeedRedirectHandler(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        old, new = urlsplit(req.full_url), urlsplit(newurl)
        if new.scheme != "https" or new.netloc != old.netloc:
            raise HTTPError(req.full_url, code, "Unexpected feed redirect", headers, fp)
        if old.netloc in {"api.poe2scout.com", "poe.ninja"} and not new.path.startswith("/poe2/"):
            raise HTTPError(req.full_url, code, "Redirect outside PoE2", headers, fp)
        time.sleep(0.25)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class FeedClient:
    def __init__(self):
        self.opener = build_opener(FeedRedirectHandler())
        self.next_request = 0.0

    def fetch(self, url, *, timeout=8):
        time.sleep(max(0, self.next_request - time.monotonic()))
        request = Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with self.opener.open(request, timeout=timeout) as response:
                return response.read()
        finally:
            self.next_request = time.monotonic() + 0.25


def error_status(error):
    if isinstance(error, HTTPError):
        return f"HTTP {error.code}"
    if isinstance(error, URLError):
        return type(error.reason).__name__
    return type(error).__name__


def fetch_json(client, url, source, statuses, expected_type):
    try:
        payload = json.loads(client.fetch(url))
        if not isinstance(payload, expected_type):
            raise ValueError("Unexpected response format")
    except (OSError, ValueError) as error:
        statuses[source] = error_status(error)
        print(f"  {source}: {statuses[source]}", file=sys.stderr)
        return expected_type()
    statuses[source] = "ok" if payload else "empty"
    return payload


def select_league(scout_leagues, ninja_state, override):
    if override is not None:
        return override.strip()

    scout_names = {row["Value"]: row for row in scout_leagues}
    ninja_names = [
        row["name"] for row in ninja_state.get("economyLeagues", [])
        if not row.get("hardcore") and not row.get("isPrivate")
    ]

    def softcore(name):
        return not re.search(r"\b(?:HC|hardcore|SSF|solo self[- ]found)\b", name, re.I)

    for name in (*scout_names, *ninja_names):
        if softcore(name) and TARGET_LEAGUE.casefold() in name.casefold():
            return name
    return next(
        (name for name, row in scout_names.items() if row.get("IsCurrent") is True and softcore(name)),
        "Standard",
    )


def league_candidates(scout_leagues, selected, override):
    """The new league is listed before it has any price: fall back until it does."""
    if override is not None or TARGET_LEAGUE.casefold() not in selected.casefold():
        return [selected]
    current = [
        row["Value"] for row in scout_leagues
        if row.get("IsCurrent") is True and TARGET_LEAGUE.casefold() not in row["Value"].casefold()
        and not re.search(r"\b(?:HC|hardcore|SSF|solo self[- ]found)\b", row["Value"], re.I)
    ]
    return list(dict.fromkeys((selected, *current, "Standard")))


class NoMarketData(RuntimeError):
    pass


def category_id(name):
    key = re.sub(r"[^a-z0-9]", "", name.lower())
    return CATEGORY_ALIASES.get(key, key)


def scout_identity(row):
    return {
        "id": row["ApiId"],
        "name": row["Text"],
        "category": category_id(row["CategoryApiId"]),
        "iconUrl": row.get("IconUrl"),
    }


def ninja_primary(core):
    return core.get("primaryCurrency") or core.get("primary") or "divine"


def derive_rates(scout_league, ninja_currency):
    core = ninja_currency.get("core", {})
    values = {row["id"]: row.get("primaryValue") for row in ninja_currency.get("lines", [])}
    values[ninja_primary(core)] = 1
    core_rates = core.get("rates", {})

    def ninja_rate(currency):
        if positive(values.get("divine")) and positive(values.get(currency)):
            return values["divine"] / values[currency]
        if ninja_primary(core) == "divine" and positive(core_rates.get(currency)):
            return core_rates[currency]
        return None

    chaos = scout_league.get("ChaosDivinePrice")
    chaos = chaos if positive(chaos) else ninja_rate("chaos")
    scout_base = scout_league.get("BaseCurrencyApiId", "exalted")
    scout_divine = scout_league.get("DivinePrice")
    exalted = ninja_rate("exalted")
    if positive(scout_divine):
        if scout_base == "exalted":
            exalted = scout_divine
        elif scout_base == "chaos" and positive(chaos) and positive(exalted):
            exalted = scout_divine * exalted / chaos
    return {
        "divineToExalted": exalted,
        "divineToChaos": chaos,
        "chaosToExalted": exalted / chaos if positive(exalted) and positive(chaos) else None,
    }


def exalted_multiplier(currency, rates):
    return {
        "exalted": 1,
        "divine": rates["divineToExalted"],
        "chaos": rates["chaosToExalted"],
    }.get(currency)


def prices(identity, exalted, volume, change, series, source, rates):
    anchor = exalted_multiplier(identity["id"], rates)
    if identity["id"] in {"exalted", "chaos", "divine"} and positive(anchor):
        exalted = anchor
    chaos_rate = rates["chaosToExalted"]
    return {
        **identity,
        "valueExalted": exalted,
        "valueDivine": exalted / rates["divineToExalted"],
        "valueChaos": exalted / chaos_rate if positive(chaos_rate) else None,
        "volumeExalted": volume,
        "sparklineChange7d": change,
        "sparklineData": series,
        "source": source,
    }


def scout_items(categories, base, rates):
    multiplier = exalted_multiplier(base, rates)
    if not positive(multiplier):
        return {}
    items = {}
    for rows in categories.values():
        for row in rows:
            price = row.get("CurrentPrice")
            if not positive(price):
                continue
            history = sorted(
                (log for log in row.get("PriceLogs") or [] if isinstance(log, dict)),
                key=lambda log: log.get("Time") or "",
            )[-7:]
            baseline = next((log["Price"] for log in history if positive(log.get("Price"))), None)
            sparkline = [
                (log["Price"] / baseline - 1) * 100 if baseline and positive(log.get("Price")) else None
                for log in history
            ]
            identity = scout_identity(row)
            items[identity["id"]] = prices(
                identity, price * multiplier, (number(row.get("CurrentQuantity")) or 0) * price * multiplier,
                next((value for value in reversed(sparkline) if value is not None), None),
                sparkline, "poe2scout", rates,
            )
    return items


def ninja_items(overviews, rates, scout):
    items = {}
    for kind, overview in overviews.items():
        core = overview.get("core", {})
        multiplier = exalted_multiplier(ninja_primary(core), rates)
        if not positive(multiplier):
            continue
        metadata = {row["id"]: row for row in core.get("items", [])}
        metadata.update({row["id"]: row for row in overview.get("items", [])})
        for line in overview.get("lines", []):
            item_id = line["id"]
            row = metadata.get(item_id)
            value = line.get("primaryValue")
            if not row or not positive(value):
                continue
            icon = row.get("image")
            identity = {
                "id": item_id,
                "name": row["name"],
                "category": scout.get(item_id, {}).get("category") or category_id(row.get("category") or kind),
                "iconUrl": urljoin("https://web.poecdn.com/", icon) if icon else None,
            }
            sparkline = line.get("sparkline") or {}
            items[item_id] = prices(
                identity, value * multiplier, (number(line.get("volumePrimaryValue")) or 0) * multiplier,
                number(sparkline.get("totalChange")), [number(value) for value in sparkline.get("data") or []],
                "poe.ninja", rates,
            )
    return items


def normalize_pairs(raw_pairs, rates, default_base="exalted"):
    pairs = []
    for row in sorted(raw_pairs, key=lambda row: number(row.get("Volume")) or 0, reverse=True):
        multiplier = exalted_multiplier(row.get("BaseCurrencyApiId", default_base), rates)
        if not positive(multiplier):
            continue
        one, two = row["CurrencyOneData"], row["CurrencyTwoData"]
        stock_one = number(one.get("StockValue")) or 0
        stock_two = number(two.get("StockValue")) or 0
        price_one = number(one.get("RelativePrice"))
        price_two = number(two.get("RelativePrice"))
        pairs.append({
            "currencyOne": scout_identity(row["CurrencyOne"]),
            "currencyTwo": scout_identity(row["CurrencyTwo"]),
            "volumeExalted": (number(row.get("Volume")) or 0) * multiplier,
            "stockValue": min(stock_one, stock_two) * multiplier,
            "relativePriceOne": price_one * multiplier if price_one is not None else None,
            "relativePriceTwo": price_two * multiplier if price_two is not None else None,
            "volumeTradedOne": number(one.get("VolumeTraded")) or 0,
            "volumeTradedTwo": number(two.get("VolumeTraded")) or 0,
            "highestStockOne": number(one.get("HighestStock")) or 0,
            "highestStockTwo": number(two.get("HighestStock")) or 0,
        })
    return pairs


def category_summary(items):
    by_category = defaultdict(list)
    for item in items:
        by_category[item["category"]].append(item)
    return [
        {"category": category, "count": len(group), "topItem": group[0]["name"]}
        for category, group in sorted(by_category.items())
    ]


def save_snapshot(market, snapshot, pairs):
    DATA.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATA / "poe2_market.db", timeout=15)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS snapshots (
                id INTEGER PRIMARY KEY,
                generated_at TEXT NOT NULL,
                league TEXT NOT NULL,
                is_pre_launch_fallback INTEGER NOT NULL,
                divine_to_exalted REAL NOT NULL,
                divine_to_chaos REAL,
                chaos_to_exalted REAL,
                exchange_epoch INTEGER,
                sources_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS currency_items (
                snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
                item_id TEXT NOT NULL,
                category TEXT NOT NULL,
                value_exalted REAL NOT NULL,
                payload_json TEXT NOT NULL,
                PRIMARY KEY (snapshot_id, item_id)
            );
            CREATE TABLE IF NOT EXISTS exchange_pairs (
                snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
                currency_one TEXT NOT NULL,
                currency_two TEXT NOT NULL,
                volume_exalted REAL NOT NULL,
                payload_json TEXT NOT NULL,
                PRIMARY KEY (snapshot_id, currency_one, currency_two)
            );
        """)
        with connection:
            rates = market["rates"]
            record = connection.execute(
                """INSERT INTO snapshots
                (generated_at, league, is_pre_launch_fallback, divine_to_exalted, divine_to_chaos,
                 chaos_to_exalted, exchange_epoch, sources_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (market["generatedAt"], market["league"], market["isPreLaunchFallback"],
                 rates["divineToExalted"], rates["divineToChaos"], rates["chaosToExalted"],
                 snapshot.get("Epoch"), json.dumps(market["sources"], ensure_ascii=False)),
            )
            snapshot_id = record.lastrowid
            connection.executemany(
                """INSERT INTO currency_items (snapshot_id, item_id, category, value_exalted, payload_json)
                VALUES (?, ?, ?, ?, ?)""",
                ((snapshot_id, item["id"], item["category"], item["valueExalted"],
                  json.dumps(item, ensure_ascii=False)) for item in market["items"]),
            )
            connection.executemany(
                """INSERT INTO exchange_pairs (snapshot_id, currency_one, currency_two, volume_exalted, payload_json)
                VALUES (?, ?, ?, ?, ?)""",
                ((snapshot_id, pair["currencyOne"]["id"], pair["currencyTwo"]["id"], pair["volumeExalted"],
                  json.dumps(pair, ensure_ascii=False)) for pair in pairs),
            )
    finally:
        connection.close()


def collect(override=None):
    client = FeedClient()
    scout_status, ninja_status = {}, {}
    scout_leagues = fetch_json(client, SCOUT, "Leagues", scout_status, list)
    ninja_state = fetch_json(client, f"{NINJA}/data/index-state", "index-state", ninja_status, dict)
    selected = select_league(scout_leagues, ninja_state, override)
    candidates = league_candidates(scout_leagues, selected, override)
    for league in candidates:
        try:
            return collect_league(client, league, scout_leagues, dict(scout_status), dict(ninja_status))
        except NoMarketData as error:
            if league == candidates[-1]:
                raise
            print(f"{error} Probando otra liga.", flush=True)


def collect_league(client, league, scout_leagues, scout_status, ninja_status):
    fallback = TARGET_LEAGUE.casefold() not in league.casefold()
    print(f"Liga: {league}" + (" (prelanzamiento)" if fallback else ""), flush=True)

    league_row = next((row for row in scout_leagues if row["Value"] == league), {})
    scout_url = f"{SCOUT}/{quote(league, safe='')}"
    snapshot = fetch_json(client, f"{scout_url}/ExchangeSnapshot", "ExchangeSnapshot", scout_status, dict)
    raw_pairs = fetch_json(client, f"{scout_url}/SnapshotPairs", "SnapshotPairs", scout_status, list)
    catalog = fetch_json(client, f"{scout_url}/Items/Categories", "Items/Categories", scout_status, dict)
    scout_categories = SCOUT_CATEGORIES + tuple(
        row["ApiId"] for row in catalog.get("CurrencyCategories", []) if row["ApiId"] not in SCOUT_CATEGORIES
    )
    rows_by_category = {}
    for category in scout_categories:
        query = urlencode({"category": category, "page": 1, "perPage": 100}, quote_via=quote)
        key = f"Currencies/{category}"
        payload = fetch_json(client, f"{scout_url}/Currencies/ByCategory?{query}", key, scout_status, dict)
        rows_by_category[category] = payload.get("Items") or []
        if scout_status[key] == "ok" and not rows_by_category[category]:
            scout_status[key] = "empty"

    overviews = {}
    for kind in NINJA_TYPES:
        query = urlencode({"league": league, "type": kind}, quote_via=quote)
        payload = fetch_json(client, f"{NINJA}/economy/exchange/current/overview?{query}", kind, ninja_status, dict)
        overviews[kind] = payload
        if ninja_status[kind] == "ok" and not payload.get("lines"):
            ninja_status[kind] = "empty"

    rates = derive_rates(league_row, overviews["Currency"])
    if not positive(rates["divineToExalted"]):
        raise NoMarketData(f"No hay cotización Divine/Exalted verificada para {league}.")
    base = snapshot.get("BaseCurrencyApiId") or league_row.get("BaseCurrencyApiId") or "exalted"
    items = scout_items(rows_by_category, base, rates)
    items.update(ninja_items(overviews, rates, items))
    forbidden = forbidden_patterns(read_json(BLACKLIST))

    def allowed(item):
        return not any(pattern.search(item["name"]) for _, pattern in forbidden)

    items = sorted(
        (item for item in items.values() if allowed(item)),
        key=lambda item: (-item["valueExalted"], item["id"]),
    )
    if not items:
        raise NoMarketData(f"No hay datos de mercado para {league}.")
    pairs = [
        pair for pair in normalize_pairs(raw_pairs, rates, base)
        if allowed(pair["currencyOne"]) and allowed(pair["currencyTwo"])
    ]
    market = {
        "generatedAt": timestamp(),
        "league": league,
        "targetLaunchLeague": TARGET_LEAGUE,
        "isPreLaunchFallback": fallback,
        "rates": rates,
        "sources": {
            "poe2scout": {"endpoints": scout_status, "exchangeSnapshotEpoch": snapshot.get("Epoch")},
            "poe.ninja": {"endpoints": ninja_status},
        },
        "categories": category_summary(items),
        "items": items,
        "pairs": pairs[:150],
    }
    save_snapshot(market, snapshot, pairs)
    write_json(DATA / "market_latest.json", market)
    print(f"{len(items)} artículos, {len(market['pairs'])} pares publicados, "
          f"1 Divine = {rates['divineToExalted']:.6f} Exalted.")


def main():
    utf8_console()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--league", help="Nombre de una liga de PoE2")
    args = parser.parse_args()
    if args.league is not None and not args.league.strip():
        parser.error("--league requiere un nombre")
    collect(args.league)


if __name__ == "__main__":
    main()
