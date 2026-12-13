"""Read-only trade2 queries. One shared, persistent budget for the local PC."""
import hashlib
import json
import math
import os
import re
import time
from datetime import datetime
from email.utils import parsedate_to_datetime
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

from collect_market import TARGET_LEAGUE, USER_AGENT, write_json
from local_character import iso

API = "https://www.pathofexile.com/api/trade2/"
SEARCH = API + "search/poe2/" + quote(TARGET_LEAGUE, safe="")
CYCLE = 20 * 60
MAX_SEARCHES = 15
SPACING = 65
FRESH = 40 * 60
UNITS = ("exalted", "chaos", "divine")


def signature(query):
    normalized = json.dumps([TARGET_LEAGUE, query], sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(normalized.encode()).hexdigest()[:24]


def retry_delay(headers, now):
    """Keep at least 40% of each advertised window available for the player's browser."""
    state = {k.lower(): v for k, v in headers.items()}
    retry = state.get("retry-after", "").strip()
    wait = 0
    if retry:
        try:
            wait = int(retry) if retry.isdigit() else parsedate_to_datetime(retry).timestamp() - now
        except (ValueError, TypeError, OverflowError):
            wait = 1800
    for name in state.get("x-rate-limit-rules", "Ip").lower().split(","):
        header = "x-rate-limit-" + name.strip()
        if header not in state:
            continue
        try:
            limits = {}
            for entry in state[header].split(","):
                limit, window, penalty = map(int, entry.split(":"))
                limits[window] = limit
            for entry in state[header + "-state"].split(","):
                used, window, blocked = map(int, entry.split(":"))
                wait = max(wait, blocked)
                if used >= max(1, math.floor(limits[window] * .6)):
                    wait = max(wait, window)
        except (ValueError, KeyError):
            wait = max(wait, 1800)
    return math.ceil(wait) + 2 if wait > 0 else 0


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class Quota:
    """Budget survives service restarts, changing the level or changing the profile."""
    def __init__(self, path):
        self.path = path
        self.hits, self.hold = [], 0
        if path.exists():
            try:
                state = json.loads(path.read_text(encoding="utf-8"))
                self.hits = sorted(float(t) for t in state["hits"])
                self.hold = float(state["hold"])
                if not all(math.isfinite(n) for n in [*self.hits, self.hold]):
                    raise ValueError("invalid timestamps")
            except (OSError, ValueError, TypeError, KeyError, OverflowError):
                self.hits = []
                self.hold = time.time() + CYCLE

    def save(self):
        write_json(self.path, {"hits": self.hits, "hold": self.hold})

    def next_time(self, now):
        guard = self.path.with_name("validacion.json")
        if guard.exists():
            try:
                hold = float(json.loads(guard.read_text(encoding="utf-8"))["hold"])
                if not math.isfinite(hold):
                    raise ValueError("invalid hold")
                self.hold = max(self.hold, hold)
            except (OSError, KeyError, TypeError, ValueError, OverflowError):
                try:
                    self.hold = max(self.hold, guard.stat().st_mtime + 1800)
                except OSError:
                    self.hold = max(self.hold, now + 60)
        self.hits = [t for t in self.hits if t + CYCLE + 1 > now]
        return max(self.hold, self.hits[-1] + SPACING if self.hits else 0,
                   self.hits[0] + CYCLE + 1 if len(self.hits) >= MAX_SEARCHES else 0)

    def start(self):
        # A validator and a running panel can wake up at the same instant.
        # Reload before charging the request and lock only this short section.
        # Closing the file releases the lock, including on process exit.
        with self.path.with_suffix(".lock").open("a+b") as lock:
            if os.name == "nt":
                import msvcrt
                lock.seek(0)
                msvcrt.locking(lock.fileno(), msvcrt.LK_LOCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX)
            latest = Quota(self.path)
            self.hits = sorted(set(self.hits + latest.hits))
            self.hold = max(self.hold, latest.hold)
            now = time.time()
            if self.next_time(now) > now:
                raise TimeoutError("quota")
            self.hits.append(now)
            self.save()

    def update(self, headers, status):
        now = time.time()
        delay = retry_delay(headers, now)
        if status in (401, 403, 429):
            delay = max(delay, 1800)
        elif status >= 500 or status == 0:
            delay = max(delay, 180)
        elif status >= 400:
            delay = max(delay, 300)
        if delay:
            self.hold = max(self.hold, now + delay)
            self.save()


def read(url, quota, query=None):
    if (query is None and not url.startswith(API + "fetch/")) or (query is not None and url != SEARCH):
        raise ValueError("trade endpoint")
    headers = {"User-Agent": USER_AGENT}
    body = None
    if query is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps({"query": query, "sort": {"price": "asc"}}).encode()
    try:
        with build_opener(NoRedirect()).open(Request(url, data=body, headers=headers), timeout=12) as response:
            quota.update(response.headers, response.status)
            return json.loads(response.read(2_000_000))
    except HTTPError as exc:
        quota.update(exc.headers, exc.code)
        raise
    except (OSError, ValueError):
        quota.update({}, 0)
        raise


def prices(rows):
    # Explicit allowlist. No chat, sellers, stash, listing, item or query identifiers.
    sample = []
    for row in rows:
        listing = (row or {}).get("listing", {})
        price = listing.get("price") or {}
        amount, unit = price.get("amount"), price.get("currency")
        fee = listing.get("fee")
        if unit not in UNITS or not isinstance(amount, (int, float)) or not 0 < amount < 1e12:
            continue
        sample.append({"unit": unit, "price": amount,
                       "gold": fee if isinstance(fee, int) and fee >= 0 else None})
    return sample


def lookup(query, quota, stop):
    """One unfiltered-by-currency search and at most one batch of ten prices."""
    quota.start()
    result = read(SEARCH, quota, query)
    total = int(result["total"])
    ids = result["result"][:10]
    sample = []
    if ids:
        if not all(re.fullmatch(r"[a-zA-Z0-9_-]+", key) for key in [result["id"], *ids]):
            raise ValueError("identifier")
        if quota.hold > time.time() or stop.wait(3):
            raise TimeoutError("quota")
        url = API + "fetch/" + ",".join(ids) + "?" + urlencode({"query": result["id"], "realm": "poe2"})
        sample = prices(read(url, quota)["result"])
    return {"observedAt": iso(time.time()), "total": total, "sample": sample}


def fresh(sample, now):
    return sample and -60 <= now - datetime.fromisoformat(sample["observedAt"]).timestamp() < FRESH

