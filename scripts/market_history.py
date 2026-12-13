"""One observation per hour from the snapshots already saved by the Pages job."""

import json
import subprocess
from datetime import datetime

from collect_market import ROOT, positive

PATH = "data/market_latest.json"
HOURS = 24


def previous_snapshots(market):
    """Match by observation time, never by commit count or an external sparkline."""
    if market.get("isPreLaunchFallback"):
        return {}
    now = datetime.fromisoformat(market["generatedAt"]).timestamp()
    try:
        log = subprocess.check_output(
            ["git", "log", "-140", "--format=%ct %H", "--", PATH],
            cwd=ROOT, timeout=8, stderr=subprocess.DEVNULL, text=True,
        )
    except (OSError, subprocess.SubprocessError):
        return {}  # zipped project, shallow clone or a first deploy
    candidates = {}
    for entry in log.splitlines():
        stamp, sha = entry.split()
        age = (now - int(stamp)) / 3600
        hour = round(age)
        if 1 <= hour <= HOURS:
            candidates[hour] = min((abs(hour - age), sha), candidates.get(hour, (1, "")))

    result = {}
    for hour, (_, sha) in candidates.items():
        try:
            raw = subprocess.check_output(
                ["git", "show", f"{sha}:{PATH}"], cwd=ROOT, timeout=4, stderr=subprocess.DEVNULL,
            )
            snap = json.loads(raw)
            if snap.get("isPreLaunchFallback") or snap["league"] != market["league"]:
                continue
            elapsed = (now - datetime.fromisoformat(snap["generatedAt"]).timestamp()) / 3600
            if abs(elapsed - hour) > 0.5 or not positive(snap["rates"]["divineToExalted"]):
                continue
            result[hour] = snap
        except (OSError, subprocess.SubprocessError, KeyError, TypeError, ValueError):
            continue
    return result


def build_history(market, snapshots):
    # A missing hour stays empty. The UI shows gaps and withholds the 24h change.
    series, prices = [], {}
    for hour in range(HOURS, -1, -1):
        snap = snapshots.get(hour) if hour else market
        series.append({"at": snap["generatedAt"], **snap["rates"]} if snap else None)
        for row in snap.get("items", []) if snap else ():
            if positive(row.get("valueDivine")):
                prices.setdefault(row["id"], [None] * (HOURS + 1))[HOURS - hour] = round(row["valueDivine"], 9)
    return series, prices
