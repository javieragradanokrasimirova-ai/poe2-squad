"""Seguimiento horario del precio de los objetos vigilados y aviso push cuando suben mucho.

Fuente: historial de poe2scout (una lectura por hora, la misma del intercambio del juego).
Salida: data/price_watch.json (serie de precios y estado de avisos).
Aviso al móvil: ntfy (https://ntfy.sh). El tema vive en el secreto NTFY_TOPIC, nunca en el repo.

Uso:
  python scripts/price_watch.py             # actualiza y avisa si procede
  python scripts/price_watch.py --no-send   # actualiza y muestra qué avisaría, sin enviar
  python scripts/price_watch.py --test      # envía un aviso de prueba
Este paso nunca hace fallar el pipeline: si algo falla, lo cuenta y sale con 0.
"""

import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from collect_market import DATA, read_json, timestamp, utf8_console, write_json

SCOUT = "https://api.poe2scout.com/poe2/Leagues/"
NTFY = "https://ntfy.sh/"
UA = {"User-Agent": "PoE2-Squad/1.0 (personal non-commercial dashboard)"}
SITE = "https://javieragradanokrasimirova-ai.github.io/poe2-squad/?vista=comercio#seguimiento"
PATH = DATA / "price_watch.json"

# Objetos vigilados. Solo el objeto: nada de cantidades ni precios de compra del jugador.
WATCH = (
    {"id": "aldurs-legacy", "en": "Aldur's Legacy", "es": "Legado de Aldur"},
)

KEEP_DAYS = 14
# Subida (en divinos) que dispara el aviso: (horas hacia atrás, subida mínima).
RISE_RULES = (("rise2h", 2, 0.15), ("rise6h", 6, 0.25))
COOLDOWN = {"rise2h": timedelta(hours=3), "rise6h": timedelta(hours=3), "level": timedelta(hours=6)}


def parse_time(raw):
    return datetime.fromisoformat(raw.split(".")[0].replace("Z", "")).replace(tzinfo=timezone.utc)


def iso(moment):
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")


def get(url, timeout=60, attempts=3):
    """poe2scout tarda a veces más de 30 s en el historial: reintenta antes de rendirse."""
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return json.load(response)
        except (OSError, ValueError):
            if attempt == attempts - 1:
                raise
            time.sleep(2 + 3 * attempt)


def history(league, item_id, pages, per_page):
    """Entradas {Price, Time, Quantity} ordenadas de antigua a reciente."""
    base = f"{SCOUT}{urllib.parse.quote(league)}/Items/{item_id}/History"
    end, rows = datetime.now(timezone.utc), []
    cutoff = end - timedelta(days=KEEP_DAYS)
    for _ in range(pages):
        page = get(f"{base}?logCount={per_page}&endTime={urllib.parse.quote(iso(end))}")
        found = [row for row in page.get("PriceHistory") or [] if row and row.get("Price")]
        if not found:
            break
        rows += found
        oldest = min(parse_time(row["Time"]) for row in found)
        if not page.get("HasMore") or oldest <= cutoff:
            break
        end = oldest - timedelta(seconds=1)
    return sorted(rows, key=lambda row: row["Time"])


def resolve_ids(league, api_id):
    """ItemId del objeto y del Orbe divino, a partir de los pares del intercambio."""
    pairs = get(f"{SCOUT}{urllib.parse.quote(league)}/SnapshotPairs")
    found = {}
    for pair in pairs:
        for side in ("CurrencyOne", "CurrencyTwo"):
            ident = pair.get(side) or {}
            if ident.get("ApiId") in (api_id, "divine") and ident.get("ItemId"):
                found[ident["ApiId"]] = ident["ItemId"]
    if api_id not in found or "divine" not in found:
        raise RuntimeError(f"No se encontró el identificador de {api_id} o del Orbe divino.")
    return found[api_id], found["divine"]


def nearest(points, moment, tolerance=timedelta(minutes=90)):
    best = min(points, key=lambda p: abs(p[0] - moment), default=None)
    return best[1] if best and abs(best[0] - moment) <= tolerance else None


def snapshot_epoch(league):
    """Hora (UTC) de la última lectura publicada del intercambio."""
    epoch = get(f"{SCOUT}{urllib.parse.quote(league)}/ExchangeSnapshot")["Epoch"]
    return datetime.fromtimestamp(epoch, timezone.utc)


def epochize(rows, latest):
    """El historial de poe2scout etiqueta las horas respecto a la consulta, no a la lectura real.
    La lectura más reciente es la del último Epoch publicado; las demás van de hora en hora hacia atrás."""
    if not rows:
        return {}
    newest = parse_time(rows[-1]["Time"])
    points = {}
    for row in rows:
        hours = round((newest - parse_time(row["Time"])).total_seconds() / 3600)
        points[latest - timedelta(hours=hours)] = row
    return points


def merge(series, item_points, divine_points):
    """Une lecturas nuevas con la serie guardada. El precio en divinos usa el divino de la misma hora."""
    by_time = {point["t"]: point for point in series}
    for moment, row in item_points.items():
        ex = float(row["Price"])
        div_ex = (divine_points.get(moment) or {}).get("Price")
        by_time[iso(moment)] = {
            "t": iso(moment),
            "ex": round(ex, 1),
            "div": round(ex / div_ex, 3) if div_ex else None,
            "qty": int(row.get("Quantity") or 0),
        }
    cutoff = iso(datetime.now(timezone.utc) - timedelta(days=KEEP_DAYS))
    return sorted((p for t, p in by_time.items() if t >= cutoff), key=lambda p: p["t"])


def point_before(series, latest, hours):
    moment = parse_time(latest["t"]) - timedelta(hours=hours)
    candidates = [(parse_time(p["t"]), p["div"]) for p in series if p["div"]]
    return nearest(candidates, moment, tolerance=timedelta(minutes=40))


def levels_for(api_id):
    """PRICE_WATCH_LEVELS="aldurs-legacy=40,50" avisa al cruzar esos precios (en divinos) hacia arriba."""
    for chunk in os.environ.get("PRICE_WATCH_LEVELS", "").split(";"):
        name, _, raw = chunk.partition("=")
        if name.strip() == api_id:
            return [float(x) for x in raw.replace(",", " ").split() if x.replace(".", "", 1).isdigit()]
    return []


def triggers(entry, series, previous_latest):
    """Reglas disparadas por la última lectura. Cada una trae su clave de enfriamiento y su texto."""
    latest = series[-1]
    if not latest["div"]:
        return []
    out = []
    for key, hours, minimum in RISE_RULES:
        before = point_before(series, latest, hours)
        if before and latest["div"] / before - 1 >= minimum:
            out.append((key, latest["div"] / before - 1, hours))
    if previous_latest and previous_latest.get("div"):
        for level in levels_for(entry["id"]):
            if previous_latest["div"] < level <= latest["div"]:
                out.append((f"level:{level:g}", None, level))
    return out


def comma(value, digits=1):
    return f"{value:.{digits}f}".replace(".", ",")


def message(entry, series, fired):
    latest = series[-1]
    parts = []
    for key, rise, extra in fired:
        parts.append(f"+{comma(rise * 100, 0)} % en {extra} h" if rise is not None
                     else f"supera {comma(extra, 0)} div")
    try:
        hour = parse_time(latest["t"]).astimezone(ZoneInfo("Europe/Madrid")).strftime("%H:%M (hora de España)")
    except Exception:  # sin base de zonas horarias: se deja en UTC
        hour = parse_time(latest["t"]).strftime("%H:%M UTC")
    return (f"{entry['es']} sube",
            f"{entry['es']} ({entry['en']}): {comma(latest['div'])} div ({', '.join(parts)}). "
            f"Lectura de las {hour}; en el juego puede ir algo por delante.")


def send(title, body, topic):
    payload = {"topic": topic, "title": title, "message": body, "priority": 4,
               "tags": ["chart_with_upwards_trend"], "click": SITE}
    request = urllib.request.Request(
        NTFY, data=json.dumps(payload).encode("utf-8"),
        headers={**UA, "Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=20) as response:
        return response.status


def update_item(market, entry, state):
    item = state.setdefault("items", {}).setdefault(entry["id"], {"id": entry["id"]})
    item.update(en=entry["en"], es=entry["es"])
    league = market["league"]
    if item.get("league") != league:  # liga nueva: serie nueva
        item.clear()
        item.update(id=entry["id"], en=entry["en"], es=entry["es"], league=league)
    if "itemId" not in item:
        item["itemId"], item["divineItemId"] = resolve_ids(league, entry["id"])
    series = item.get("series", [])
    first = not series
    pages, per_page = (6, 200) if first or len(series) < 24 else (1, 48)
    latest = snapshot_epoch(league)
    series = merge(series,
                   epochize(history(league, item["itemId"], pages, per_page), latest),
                   epochize(history(league, item["divineItemId"], pages, per_page), latest))
    previous = item.get("processedT")
    item["series"] = series
    return item, series, first, previous


def main():
    utf8_console()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-send", action="store_true", help="No enviar avisos")
    parser.add_argument("--test", action="store_true", help="Enviar un aviso de prueba")
    args = parser.parse_args()
    topic = os.environ.get("NTFY_TOPIC", "").strip()

    if args.test:
        if not topic:
            print("Falta NTFY_TOPIC.")
            return 1
        print("ntfy:", send("Prueba de aviso", "Si ves esto en el móvil, los avisos de precio funcionan.", topic))
        return 0

    try:
        market = read_json(DATA / "market_latest.json")
        if market.get("isPreLaunchFallback"):
            print("Sin liga activa: seguimiento omitido.")
            return 0
        state = read_json(PATH) if PATH.is_file() else {}
        notify = os.environ.get("PRICE_WATCH_NOTIFY", "1") == "1" and not args.no_send

        for entry in WATCH:
            try:
                item, series, first, processed = update_item(market, entry, state)
            except Exception as error:  # una fuente caída no debe frenar el resto
                print(f"  {entry['en']}: sin lectura ({error}).")
                continue
            latest = series[-1] if series else None
            if not latest:
                continue
            fresh = processed != latest["t"]
            previous = next((p for p in reversed(series[:-1]) if p["div"]), None)
            fired = [] if first or not fresh else triggers(entry, series, previous)
            now = datetime.now(timezone.utc)
            alerts = item.setdefault("alerts", {})
            due = [f for f in fired
                   if now - parse_time(alerts.get(f[0], "1970-01-01T00:00:00Z")) >= COOLDOWN[f[0].split(":")[0]]]
            print(f"  {entry['en']}: {latest['div']} div · {latest['t']} · {len(series)} lecturas"
                  + (f" · reglas: {[f[0] for f in due]}" if due else ""))
            failed = False
            if due:
                title, body = message(entry, series, due)
                print("  Aviso:", body)
                if notify and topic:
                    try:
                        send(title, body, topic)
                        for f in due:
                            alerts[f[0]] = iso(now)
                    except Exception as error:
                        failed = True  # se reintenta en la próxima ejecución
                        print(f"  No se pudo enviar el aviso ({error}).")
                elif notify:
                    print("  Falta NTFY_TOPIC: aviso no enviado.")
            if fresh and not failed:
                item["processedT"] = latest["t"]

        state["updatedAt"] = timestamp()
        if not args.no_send:
            write_json(PATH, state)
    except Exception as error:
        print(f"price_watch: {error}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
