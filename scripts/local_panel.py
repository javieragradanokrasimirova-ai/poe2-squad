"""Local-only data and refresh loop. All snapshots live outside the checkout."""
import json
import math
import threading
import time
from datetime import datetime
from urllib.error import HTTPError
from urllib.request import Request, build_opener

from collect_market import ROOT, TARGET_LEAGUE, USER_AGENT, read_json, write_json
from local_character import character_page, iso, parse_export, profile_config, read_ladder
from local_plan import attach_prices, currency_queries, make_plan, previous_gear, quote_queue
from local_trade import CYCLE, NoRedirect, Quota, lookup, signature
from market_signals import TOP, stale_reason

DASHBOARD = "https://javieragradanokrasimirova-ai.github.io/poe2-squad/data/dashboard.json"
PROFILE_INTERVAL = 30 * 60
LADDER_INTERVAL = 30 * 60
FEED_INTERVAL = 5 * 60
IDLE = 180
MAX_AGE = 24 * 3600
MAX_SETTINGS = 20_000


def valid_setting(key, value):
    if key == "trade-lang":
        return value in ("en", "es")
    if key == "monk-level":
        # Typed by the player in the web: the game log is only read for the Lich's level.
        return isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= 100
    return (key in ("hidden-alerts", "uniques-seen", "monk-gear") and isinstance(value, list) and len(value) <= 300
            and all(isinstance(item, str) and len(item) <= 120 for item in value))


def timestamp(value):
    if not value:
        return 0
    instant = datetime.fromisoformat(value)
    if instant.tzinfo is None:
        raise ValueError("timezone")
    return instant.timestamp()


def load_cache(path, default):
    try:
        data = read_json(path)
        if isinstance(data, dict):
            return data
    except (OSError, ValueError, RecursionError):
        pass
    return default


def _numbers(record, keys):
    out = {k: record[k] for k in keys.split()}
    if any(type(n) not in (int, float) or not math.isfinite(n) for n in out.values()):
        raise ValueError("number")
    return out


def _signal_row(row):
    text = {k: row[k] for k in ("id", "name", "nameEs", "source", "category")}
    if any(type(v) is not str and not (k in ("source", "category") and v is None)
           for k, v in text.items()):
        raise ValueError("name")
    risks = row["risks"]
    allowed = ("lecturas", "volumen", "salto", "sinIntercambio", "indiceDistinto", "barato")
    if (row["confidence"] not in ("media", "baja") or not isinstance(risks, list)
            or any(r not in allowed for r in risks)):
        raise ValueError("risks")
    exchange = row["exchange"]
    return {**text, **_numbers(row, "priceDivine startDivine movePct readings volumeDivine largestJumpPct"),
            "confidence": row["confidence"], "risks": risks,
            "exchange": None if exchange is None else _numbers(exchange, "units priceDivine gapPct")}


def public_signals(block, market):
    """Keep only public signal fields. A bad optional block must not stall prices."""
    if not isinstance(block, dict):
        return None
    try:
        status, photo, pattern = block["status"], block["exchangeAt"], block["hourPattern"]
        if (block["marketAt"] != market["generatedAt"] or photo != market.get("exchangeAt")
                or status not in ("ok", "caducada") or (status == "ok" and stale_reason(market, photo))
                or not isinstance(block["exchangeWindow"], str) or not isinstance(pattern["reason"], str)
                or type(pattern["available"]) is not bool or not isinstance(block["discarded"], dict)
                or any(v is not None and not isinstance(v, str) for v in (photo, block["reason"], block["from"]))):
            return None
        out = {k: block[k] for k in ("status", "reason", "marketAt", "exchangeAt", "from", "exchangeWindow")}
        out.update(_numbers(block, "hours scanned" if "scanned" in block else "hours"))
        out["hourPattern"] = {k: pattern[k] for k in ("available", "reason")}
        out["rules"] = _numbers(block["rules"], "minReadings minVolumeDivine minMovePct minPriceDivine maxExchangeAgeHours")
        known = ("sinTraduccion", "pocoVolumen", "precioBajo", "muestraPequena", "sinMovimiento",
                 "noSostenido", "saltoSinConfirmar", "sinLectura")
        out["discarded"] = {k: n for k, n in block["discarded"].items() if k in known and type(n) is int}
        for side in ("rising", "falling"):
            rows = block[side]
            if not isinstance(rows, list) or len(rows) > TOP:
                return None
            out[side] = [_signal_row(row) for row in rows] if status == "ok" else []
        return out
    except (KeyError, TypeError, ValueError, OverflowError):
        return None


def public_feed(data):
    market = data["market"]
    if (market["league"] != TARGET_LEAGUE or market["targetLaunchLeague"] != TARGET_LEAGUE
            or market["isPreLaunchFallback"] or not market["rates"]["divineToExalted"]
            or not market["history"] or not data["watch"] or not isinstance(data["alerts"], list)
            or not 0 < timestamp(market["generatedAt"]) <= time.time() + 300):
        raise ValueError("feed")
    feed = {k: data[k] for k in ("market", "watch", "alerts", "generatedAt")}
    # Never price holdings from an older catalog using the new exchange rates.
    catalog = data.get("catalog")
    feed["catalog"] = [
        row for row in catalog
        if isinstance(row, dict) and isinstance(row.get("id"), str)
        and isinstance(row.get("name"), str) and isinstance(row.get("history"), list)
    ] if isinstance(catalog, list) else []
    # Explicit null also clears signals inherited from the installed dashboard.
    feed["signals"] = public_signals(data.get("signals"), market)
    return feed


def fetch_feed():
    request = Request(DASHBOARD, headers={"User-Agent": USER_AGENT})
    with build_opener(NoRedirect()).open(request, timeout=15) as result:
        return public_feed(json.loads(result.read(2_000_000)))


def error_label(exc):
    if isinstance(exc, HTTPError):
        return f"HTTP {exc.code}"
    if isinstance(exc, FileNotFoundError):
        return "Falta el lector local"
    if isinstance(exc, (OSError, TimeoutError)):
        return "Sin conexión o en pausa"
    return "Lectura no disponible"


def monk_snapshot(directory):
    """Read only the private summary, never XML, account, file paths or PoB settings."""
    path = directory / "pob-automatico" / "status.json"
    try:
        if path.stat().st_size > 65536:
            return None
        record = read_json(path)
        status = record["status"]
        if status not in ("ok", "busy", "idle", "auth", "limited", "failed", "version", "edited"):
            return None
        if not record.get("sheet"):
            return {"status": status}
        sheet = record["sheet"]
        if type(sheet["level"]) is not int or not 1 <= sheet["level"] <= 100:
            return None
        if not timestamp(record["updatedAt"]):
            return None
        out = {"level": sheet["level"]}
        for key, limit in (("skills", 100), ("nodes", 400)):
            values = sheet[key]
            if not isinstance(values, list) or len(values) > limit or not all(
                    isinstance(v, str) and len(v) <= 90 and (key != "nodes" or v.isdigit()) for v in values):
                return None
            out[key] = values
        slots = ("Weapon 1", "Helmet", "Body Armour", "Gloves", "Boots", "Ring 1", "Ring 2", "Belt", "Amulet")
        stats = ("Life", "EnergyShield", "FireResist", "ColdResist", "LightningResist", "ChaosResist")
        out["items"] = {k: v for k, v in sheet["items"].items() if k in slots and isinstance(v, str) and len(v) <= 90}
        out["stats"] = {k: v for k, v in sheet["stats"].items() if k in stats and type(v) in (float, int) and abs(v) < 1e9}
        return {"status": status, "updatedAt": record["updatedAt"], "sheet": out}
    except (OSError, ValueError, TypeError, KeyError, AttributeError, OverflowError):
        return None


class Panel:
    def __init__(self, directory, detector, stop, dist=None, reader=None):
        self.directory = directory
        directory.mkdir(parents=True, exist_ok=True)
        self.dist = dist or ROOT / "web" / "dist"
        self.reader = reader or ROOT / "scripts" / "lector" / "bin" / "Release" / "net8.0-windows" / "Lector.exe"
        self.detector, self.stop = detector, stop
        self.lock = threading.RLock()
        self.until = 0
        self.started = iso(time.time())
        self.cache_error = False
        self.always = (directory / "siempre-activo").exists()
        self.changed = threading.Event()
        self.sync_error = None
        self.settings_path = directory / "ajustes.json"
        self.settings = self.clean_settings(load_cache(self.settings_path, {}))
        self.status = {}
        self.config = None
        try:
            self.config, key = profile_config(directory)
            self.detector.select(self.config["character"])
        except (OSError, ValueError, TypeError, KeyError):
            key = "manual"
            self.detector.select(None)
        self.cache_path = directory / f"estado-{key}.json"
        self.feed_path = directory / "mercado.json"
        self.quota = Quota(directory / "ritmo.json")
        self.base = read_json(self.dist / "data/dashboard.json")
        self.tree = read_json(self.dist / "data/tree-1.0.json")
        self.feed = {}
        cached_feed = load_cache(self.feed_path, {})
        try:
            self.set_feed(public_feed(cached_feed))
        except (KeyError, ValueError, TypeError, OverflowError, OSError):
            pass
        self.profile, self.ladder, self.plan = None, None, None
        self.level, self.prior, self.quotes = None, [], {}
        cache = load_cache(self.cache_path, {})
        if cache.get("version") == 1:
            try:
                self.restore(cache)
            except (TypeError, KeyError, ValueError, AttributeError, IndexError, OSError, OverflowError):
                self.profile, self.ladder, self.plan = None, None, None
                self.prior, self.quotes, self.status = [], {}, {}
                self.level = None
        # Older installations cached only prices. Refresh once when active.
        feed_status = self.status.get("feed", {})
        if self.feed and "signals" not in cached_feed and not feed_status.get("error"):
            feed_status.pop("next", None)
        if not self.config:
            self.status["profile"] = {"error": "Falta la configuración privada de este PC"}

    @staticmethod
    def clean_settings(data):
        if not isinstance(data, dict):
            return {}
        return {k: {"v": e["v"], "at": float(e["at"])} for k, e in data.items()
                if isinstance(e, dict) and isinstance(e.get("at"), (int, float)) and valid_setting(k, e.get("v"))}

    def set_setting(self, key, value):
        if not valid_setting(key, value):
            raise ValueError("setting")
        with self.lock:
            self.settings[key] = {"v": value, "at": time.time()}
            write_json(self.settings_path, self.settings)
        self.changed.set()

    def shared(self):
        """What may travel to the player's other PC: marks and market prices, nothing personal."""
        with self.lock:
            return {"settings": dict(self.settings),
                    "quotes": {k: v for k, v in self.quotes.items() if "error" not in v}}

    def merge_shared(self, remote):
        now = time.time()
        with self.lock:
            before = (dict(self.settings), dict(self.quotes))
            for key, entry in self.clean_settings(remote.get("settings")).items():
                if key not in self.settings or entry["at"] > self.settings[key]["at"]:
                    self.settings[key] = entry
            # Only quotes for searches this character still has a use for.
            allowed = {key for key, _, _ in quote_queue(self.plan, self.quotes)} if self.plan else set()
            for key, quote in (remote.get("quotes") or {}).items():
                try:
                    observed = timestamp(quote["observedAt"])
                    if (key in allowed and isinstance(quote["sample"], list) and 0 < observed <= now + 60
                            and observed > timestamp(self.quotes.get(key, {}).get("observedAt"))):
                        self.quotes[key] = quote
                except (KeyError, TypeError, ValueError, AttributeError, OverflowError):
                    continue
            if self.settings != before[0]:
                write_json(self.settings_path, self.settings)
            if self.quotes != before[1]:
                self.persist()

    def note_sync(self, error):
        with self.lock:
            self.sync_error = error

    def restore(self, cache):
        now = time.time()
        self.profile, self.ladder = cache["profile"], cache["ladder"]
        if self.profile:
            if not (1 <= self.profile["level"] <= 100 and timestamp(self.profile["checkedAt"])):
                raise ValueError("profile")
            timestamp(self.profile.get("snapshotAt"))
        if self.ladder:
            timestamp(self.ladder["observedAt"])
            for key in ("es", "ehp", "dps"):
                if "median" not in self.ladder[key]:
                    raise ValueError("ladder")
        for key, entry in cache["status"].items():
            if key not in ("profile", "trade", "ladder", "feed"):
                continue
            timestamp(entry.get("ok"))
            if timestamp(entry.get("next")) > now + PROFILE_INTERVAL + 300:
                continue
            self.status[key] = {k: v for k, v in entry.items() if k != "busy"}
        if self.profile and any("cast" not in i for i in self.profile["items"]):
            # Re-read older snapshots that combined the weapon sets.
            self.status.pop("profile", None)
        self.prior = [item for item in cache["prior"] if now - 48 * 3600 < item["at"] <= now]
        self.quotes = {k: v for k, v in cache["quotes"].items()
                       if 0 < timestamp(v["observedAt"]) <= now + 60 and isinstance(v["sample"], list)}
        self.replan()

    def persist(self):
        try:
            write_json(self.cache_path, {"version": 1, "profile": self.profile, "ladder": self.ladder,
                                        "prior": self.prior, "quotes": self.quotes, "status": self.status})
            self.cache_error = False
        except OSError:
            self.cache_error = True

    def set_feed(self, data):
        previous = (self.feed or self.base)["market"]["generatedAt"]
        if timestamp(data["market"]["generatedAt"]) >= timestamp(previous):
            self.feed = data

    def dashboard(self):
        with self.lock:
            return {**self.base, **self.feed}

    def replan(self, model=None):
        model = model or self.profile
        detected = self.detector.snapshot()["level"]
        level = max(detected or 0, model["level"] if model else 0) or None
        previous = previous_gear(self.profile, model, self.prior, time.time()) if model else []
        plan = make_plan(model, level, self.base, self.tree, previous) if model else None
        allowed = {key for key, _, _ in quote_queue(plan, self.quotes)} if plan else set()
        # Publish one consistent snapshot, only after every calculation succeeded.
        self.level, self.profile, self.prior, self.plan = level, model, previous, plan
        self.quotes = {k: v for k, v in self.quotes.items() if k in allowed}

    def update_profile(self, model):
        with self.lock:
            old = self.profile
            if old and old["source"] == "manual" and model["source"] != "manual":
                # A fallback export may be newer than the photo on the website.
                if (timestamp(model.get("snapshotAt")) < timestamp(old["checkedAt"])
                        and time.time() - timestamp(old["checkedAt"]) < MAX_AGE):
                    return
            if old and model["level"] < old["level"] and model["source"] != "manual":
                raise ValueError("older profile")
            self.replan(model)
            self.persist()

    def import_code(self, code):
        model = parse_export(code)
        model.update(source="manual", checkedAt=iso(time.time()), snapshotAt=None)
        self.update_profile(model)

    def usable(self, now):
        if not self.profile:
            return False
        observed = self.profile.get("snapshotAt") or self.profile["checkedAt"]
        return -300 <= now - timestamp(observed) < MAX_AGE

    def snapshot(self):
        monk = monk_snapshot(self.directory)
        now = time.time()
        with self.lock:
            self.until = now + IDLE
            detector = self.detector.snapshot()
            if ((detector["level"] or 0) > (self.level or 0)
                    or any(v["at"] <= now - 48 * 3600 for v in self.prior)):
                self.replan()
                self.persist()
            matching = self.ladder if self.ladder and self.ladder["level"] == self.level else None
            profile = None if not self.profile else {
                **self.profile, "items": [{k: v for k, v in item.items() if not k.startswith("_")}
                                          for item in self.profile["items"]]}
            return {"app": "poe2-squad", "startedAt": self.started, "level": self.level,
                    "monk": monk, "detector": detector, "profile": profile, "ladder": matching,
                    "plan": attach_prices(self.plan, self.quotes, now) if self.plan else None,
                    "stale": not self.usable(now), "status": self.status.copy(),
                    "hold": iso(self.quota.hold) if self.quota.hold > now else None,
                    "cacheError": self.cache_error, "syncError": self.sync_error,
                    "settings": {k: e["v"] for k, e in self.settings.items()}}

    def refresh(self, name, interval, operation, apply, level=None):
        now = time.time()
        with self.lock:
            last = self.status.get(name, {})
            if last.get("level") == level and timestamp(last.get("next")) > now:
                return
            self.status[name] = {**last, "busy": True}
        try:
            value = operation()
            with self.lock:
                apply(value)
                self.status[name] = {"ok": iso(time.time()), "next": iso(time.time() + interval)}
        except Exception as exc:
            with self.lock:
                self.status[name] = {**last, "error": error_label(exc), "busy": False,
                                     "next": iso(time.time() + min(interval, 900))}
        with self.lock:
            if level is not None:
                self.status[name]["level"] = level
            self.persist()

    def update_market(self, data):
        self.set_feed(data)
        if self.feed:
            write_json(self.feed_path, self.feed)

    def update_sources(self):
        self.refresh("feed", FEED_INTERVAL, fetch_feed, self.update_market)
        if self.config and not self.stop.is_set():
            self.refresh("profile", PROFILE_INTERVAL, lambda: character_page(self.reader, self.config), self.update_profile)
        level = self.level
        if level and not self.stop.is_set():
            self.refresh("ladder", LADDER_INTERVAL, lambda: read_ladder(self.reader, level),
                         lambda result: setattr(self, "ladder", result), level)

    def next_quote(self, now):
        if not self.plan or not self.usable(now) or self.quota.next_time(now) > now:
            return None
        # Rotate all eligible searches, oldest first. Leave room for relaxed
        # filters and displaced pieces even when many goals returned zero.
        primary = {signature(b["goal"]["query"]) for b in self.plan["buys"]}
        eligible = primary | {signature(s["query"]) for s in self.plan["sales"]}
        eligible.update(signature(q) for b in self.plan["buys"] for v in ("goal", "wide")
                        for _, q in currency_queries(b, v))
        eligible.update(signature(b["wide"]["query"]) for b in self.plan["buys"]
                        if (b.get("mapping") and b["slot"] == "jewel") or
                        self.quotes.get(signature(b["goal"]["query"]), {}).get("total") == 0)
        due = []
        for key, query, sample in quote_queue(self.plan, self.quotes):
            at = timestamp(sample["observedAt"]) if sample else 0
            if key in eligible and now - at >= CYCLE:
                due.append((at, key, query))
        return min(due, key=lambda row: row[0])[1:] if due else None

    def update_trade(self):
        with self.lock:
            job = self.next_quote(time.time())
            if not job:
                return
            key, query = job
            last = self.status.get("trade", {})
            self.status["trade"] = {**last, "busy": True}
        try:
            quote = lookup(query, self.quota, self.stop)
            with self.lock:
                if self.plan and key in {k for k, _, _ in quote_queue(self.plan, self.quotes)}:
                    self.quotes[key] = quote
                self.status["trade"] = {"ok": quote["observedAt"]}
        except Exception as exc:
            with self.lock:
                self.status["trade"] = {**last, "busy": False, "error": error_label(exc)}
                # Rotate past an invalid query. Never confuse it with zero offers.
                if isinstance(exc, HTTPError) and exc.code == 400:
                    self.quotes[key] = {"observedAt": iso(time.time()), "error": "Filtros rechazados",
                                        "sample": [], "total": None}
        with self.lock:
            self.persist()

    def run(self, action):
        while not self.stop.is_set():
            if self.always or time.time() < self.until:
                try:
                    action()
                except Exception:
                    # Even a malformed cache or a failed disk write must not
                    # terminate the refresh thread or disclose a private URL.
                    with self.lock:
                        self.status["service"] = {"error": "No se pudo completar una lectura"}
                    self.stop.wait(60)
            self.stop.wait(2)

    def start(self):
        for action in (self.update_sources, self.update_trade):
            threading.Thread(target=self.run, args=(action,), daemon=True).start()

