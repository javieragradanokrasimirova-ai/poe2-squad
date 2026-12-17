"""Compact market signals for the Comercio view.

Uses only data the pipeline already downloads: data/market_latest.json and the hourly
24 h series built by market_history.py. Every price is in divines, so a rising Divine
does not look like a rising item. Four kinds of data are kept apart:

- exchange: units actually swapped on the Currency Exchange (poe2scout SnapshotPairs).
  The window behind those counts is not documented; it moves slowly hour to hour.
- index: the reference price published by poe.ninja / poe2scout.
- listings: asking prices from trade2 searches (handled in Comprar, never here).
- sales: GGG publishes no sales, so nothing here claims one.

No signal is produced when the exchange photo is missing or too old, when the sample
is short or the volume is small. Hour-of-day windows are not computed: 24 h of
readings cannot show a daily pattern.
"""

import json
import math
from datetime import datetime
from statistics import median

from collect_market import ROOT, positive

ANCHORS = frozenset({"divine", "exalted", "chaos"})
MAX_EXCHANGE_AGE_H = 3      # poe2scout publishes its hourly photo one to two hours late
MIN_READINGS = 12           # out of 25 hourly readings
SOLID_READINGS = 20
MIN_VOLUME_DIV = 10
SOLID_VOLUME_DIV = 50
MIN_PRICE_DIV = 0.01
CHEAP_DIV = 0.1             # below this the Gold of each order weighs more than the margin
MIN_MOVE_PCT = 10
JUMP_PCT = 35               # one-hour jump that deserves a warning
EXTREME_JUMP_PCT = 150      # without exchange units behind it, likely a bad reading
GAP_PCT = 8                 # index vs exchange gap that deserves a warning
MIN_PAIR_UNITS = 20
PATTERN_DAYS = 7
TOP = 6
TOOLTIPS = ROOT / "web" / "public" / "data" / "tooltips.json"


def _time(value):
    try:
        at = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    return at if at.tzinfo else None


def spanish_names(pairs):
    """English -> Spanish from the watch list, then the PoE2DB cards already on disk."""
    # PoE2DB /sp/ cards checked on 2026-12-17. Unknown names are counted separately.
    names = {
        "Uhtred's Saga": "Saga de Uhtred", "Zerphi's Infamy": "Infamia de Zerphi",
        "Essence of Hysteria": "Esencia de histeria",
        "Omen of Dextral Annulment": "Augurio de anulación derecha",
        "Vorana's Siege": "Asedio de Vorana", "Crystallised Corruption": "Corrupción cristalizada",
        "Esh's Radiance": "Resplandor de Esh", "Rakiata's Flow": "Flujo de Rakiata",
        "Concentrated Liquid Fear": "Miedo líquido concentrado", "Origin Spark": "Chispa del origen",
        "Hyrri's Draw": "Tensión de Hyrri",
    }
    try:
        with TOOLTIPS.open(encoding="utf-8") as file:
            cards = json.load(file)
        for card in cards.values():
            if isinstance(card, dict) and card.get("nameEn") and card.get("nameEs"):
                names[card["nameEn"]] = card["nameEs"]
    except (OSError, ValueError, AttributeError):
        pass
    names.update(dict(pairs))
    return names


def stale_reason(market, exchange_at):
    if market.get("isPreLaunchFallback") or market.get("league") != market.get("targetLaunchLeague"):
        return "Los precios no son de la liga actual."
    downloaded, photo = _time(market.get("generatedAt")), _time(exchange_at)
    if not downloaded or not photo:
        return "Falta la hora de la foto del intercambio."
    if photo > downloaded:
        return "La hora del intercambio es posterior a la descarga."
    if (downloaded - photo).total_seconds() > MAX_EXCHANGE_AGE_H * 3600:
        return f"La foto del intercambio tiene más de {MAX_EXCHANGE_AGE_H} h."
    if not positive((market.get("rates") or {}).get("divineToExalted")):
        return "Falta la tasa del Orbe divino."
    return None


def exchange_prices(market):
    """Price in divines from units swapped against Divine, Exalted or Chaos, per item."""
    rates = market["rates"]
    per_divine = {"divine": 1, "exalted": rates["divineToExalted"], "chaos": rates.get("divineToChaos")}
    totals, seen = {}, set()
    for pair in market.get("pairs", []):
        one, two = pair["currencyOne"]["id"], pair["currencyTwo"]["id"]
        if frozenset((one, two)) in seen:
            continue
        seen.add(frozenset((one, two)))
        sides = ((one, two, pair.get("volumeTradedOne"), pair.get("volumeTradedTwo")),
                 (two, one, pair.get("volumeTradedTwo"), pair.get("volumeTradedOne")))
        for item, anchor, units, paid in sides:
            if item in ANCHORS or anchor not in ANCHORS or not positive(per_divine[anchor]):
                continue
            if not positive(units) or not positive(paid):
                continue
            row = totals.setdefault(item, [0.0, 0.0])
            row[0] += units
            row[1] += paid / per_divine[anchor]
    return {item: {"units": round(units), "priceDivine": round(value / units, 6)}
            for item, (units, value) in totals.items() if units >= MIN_PAIR_UNITS}


def _ends(series):
    """Robust start and end: median of up to three readings near each edge."""
    first = [v for v in series[:6] if v][:3]
    last = [v for v in series[-4:] if v][-3:]
    if len(first) < 2 or len(last) < 2:
        return None, None
    return median(first), median(last)


def _largest_jump(series):
    jumps = [abs(b / a - 1) * 100 for a, b in zip(series, series[1:]) if a and b]
    return max(jumps, default=0.0)


def assess(item, series, divine, real):
    """Return (signal, None) or (None, reason) for one item."""
    if not series or not series[-1]:
        return None, "sinLectura"
    price = item.get("valueDivine")
    volume = (item.get("volumeExalted") or 0) / divine
    readings = sum(1 for v in series if v)
    if not positive(price) or price < MIN_PRICE_DIV:
        return None, "precioBajo"
    if volume < MIN_VOLUME_DIV:
        return None, "pocoVolumen"
    if readings < MIN_READINGS:
        return None, "muestraPequena"
    start, end = _ends(series)
    if not start:
        return None, "muestraPequena"
    move = (end / start - 1) * 100
    if abs(move) < MIN_MOVE_PCT:
        return None, "sinMovimiento"
    tail = [v for v in series if v][-3:]
    if not all((v / start - 1) * 100 * math.copysign(1, move) >= abs(move) / 2 for v in tail):
        return None, "noSostenido"

    jump = _largest_jump(series)
    if jump > EXTREME_JUMP_PCT and (real is None or abs(real["priceDivine"] / price - 1) * 100 > GAP_PCT):
        return None, "saltoSinConfirmar"
    gap = (real["priceDivine"] / price - 1) * 100 if real else None
    risks = []
    if readings < SOLID_READINGS:
        risks.append("lecturas")
    if volume < SOLID_VOLUME_DIV:
        risks.append("volumen")
    if jump > JUMP_PCT:
        risks.append("salto")
    if real is None:
        risks.append("sinIntercambio")
    elif abs(gap) > GAP_PCT:
        risks.append("indiceDistinto")
    if price < CHEAP_DIV:
        risks.append("barato")
    return {
        "id": item["id"],
        "name": item["name"],
        "category": item.get("category"),
        "source": item.get("source"),
        "priceDivine": round(price, 6),
        "startDivine": round(start, 6),
        "movePct": round(move, 1),
        "readings": readings,
        "volumeDivine": round(volume, 1),
        "largestJumpPct": round(jump, 1),
        "exchange": {**real, "gapPct": round(gap, 1)} if real else None,
        "risks": risks,
        "confidence": "baja" if risks else "media",
    }, None


def build_signals(market, history, prices, names, exchange_at):
    readings = sum(1 for row in history if row)
    base = {
        "marketAt": market.get("generatedAt"),
        "exchangeAt": exchange_at,
        "from": next((row["at"] for row in history if row), None),
        "hours": readings,
        "hourPattern": {"available": False, "reason":
                        f"Para ver horas buenas o malas hacen falta al menos {PATTERN_DAYS} días de lecturas "
                        f"horarias; el panel guarda 24 h."},
        "exchangeWindow": "Sin documentar: las unidades cambian poco de una hora a otra y parecen un acumulado.",
        "rules": {"minReadings": MIN_READINGS, "minVolumeDivine": MIN_VOLUME_DIV, "minMovePct": MIN_MOVE_PCT,
                  "minPriceDivine": MIN_PRICE_DIV, "maxExchangeAgeHours": MAX_EXCHANGE_AGE_H},
    }
    reason = stale_reason(market, exchange_at)
    if reason:
        return {**base, "status": "caducada", "reason": reason, "rising": [], "falling": [], "discarded": {}}

    divine = market["rates"]["divineToExalted"]
    real = exchange_prices(market)
    found, discarded = {}, {}
    for item in market["items"]:
        if item["id"] in ANCHORS or item["id"] in found:
            continue
        signal, why = assess(item, prices.get(item["id"]), divine, real.get(item["id"]))
        if why:
            discarded[why] = discarded.get(why, 0) + 1
            continue
        signal["nameEs"] = names.get(item["name"])
        if not signal["nameEs"]:
            discarded["sinTraduccion"] = discarded.get("sinTraduccion", 0) + 1
            continue
        found[item["id"]] = signal

    def rank(row):
        # Clean rows first; a huge percentage must not bury a solid, liquid move.
        return (row["confidence"] != "media", len(row["risks"]),
                -min(abs(row["movePct"]), 100) * math.log1p(row["volumeDivine"]), row["id"])

    rows = sorted(found.values(), key=rank)
    return {
        **base,
        "status": "ok",
        "reason": None,
        "scanned": sum(1 for item in market["items"] if item["id"] not in ANCHORS),
        "rising": [row for row in rows if row["movePct"] > 0][:TOP],
        "falling": [row for row in rows if row["movePct"] < 0][:TOP],
        "discarded": discarded,
    }
