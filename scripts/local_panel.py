"""Local-only data and refresh loop. All snapshots live outside the checkout."""
import json
import threading
import time
from datetime import datetime
from urllib.error import HTTPError
from urllib.request import Request, build_opener

from collect_market import ROOT, TARGET_LEAGUE, USER_AGENT, read_json, write_json
from local_character import character_page, iso, parse_export, profile_config, read_ladder
from local_plan import attach_prices, make_plan, previous_gear, quote_queue
from local_trade import CYCLE, NoRedirect, Quota, lookup, signature

DASHBOARD = "https://javieragradanokrasimirova-ai.github.io/poe2-squad/data/dashboard.json"
PROFILE_INTERVAL = 30 * 60
LADDER_INTERVAL = 30 * 60
FEED_INTERVAL = 5 * 60
IDLE = 180
MAX_AGE = 24 * 3600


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


def public_feed(data):
    market = data["market"]
    if (market["league"] != TARGET_LEAGUE or market["targetLaunchLeague"] != TARGET_LEAGUE
            or market["isPreLaunchFallback"] or not market["rates"]["divineToExalted"]
            or not market["history"] or not data["watch"] or not isinstance(data["alerts"], list)
            or not 0 < timestamp(market["generatedAt"]) <= time.time() + 300):
        raise ValueError("feed")
    return {k: data[k] for k in ("market", "watch", "alerts", "generatedAt")}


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
        try:
            self.set_feed(public_feed(load_cache(self.feed_path, {})))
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
        if not self.config:
            self.status["profile"] = {"error": "Falta la configuración privada de este PC"}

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
                    "detector": detector, "profile": profile, "ladder": matching,
                    "plan": attach_prices(self.plan, self.quotes, now) if self.plan else None,
                    "stale": not self.usable(now), "status": self.status.copy(),
                    "hold": iso(self.quota.hold) if self.quota.hold > now else None,
                    "cacheError": self.cache_error}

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
        eligible.update(signature(b["wide"]["query"]) for b in self.plan["buys"]
                        if self.quotes.get(signature(b["goal"]["query"]), {}).get("total") == 0)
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
            if time.time() < self.until:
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

