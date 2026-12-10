"""Generate prefilled PoE2 trade searches without accounts or API calls."""

import base64
import gzip
import json
import re
import sys
import zlib
from io import BytesIO
from urllib.parse import parse_qs, quote, unquote, urlsplit

from collect_market import DATA, ROOT, read_json, timestamp, utf8_console, write_json

TRADE_ROOT = "https://www.pathofexile.com/trade2/search/poe2"
GOLD_WARNING = "Comprueba el Oro que cobra el Tab de mercader antes de comprar."
SPELL_LEVEL = "explicit.stat_124131830"
PLAYBOOK = ROOT / "reports" / "day1-trade-playbook.json"

# Columns: id, title, pillar, category, price in Exalted, item level, rarity,
# spell levels, exact item or base name, launch item class, filter summary, reason.
PRESETS = (
    ("duelist-swords", "Duelista · Espadas de una mano", "B", None, 8,
     55, "rare", None, "Commander Sword", True, "Espada de comandante rara, nivel de objeto 55+",
     "Compara daño físico y velocidad de ataque para el Duelista."),
    ("duelist-two-handed-swords", "Duelista · Espadas de dos manos", "B", None, 8,
     55, "rare", None, "Flourished Longsword", True, "Espada larga ornamentada rara, nivel de objeto 55+",
     "Busca mejoras de daño físico para habilidades de dos manos."),
    ("shadow-daggers", "Sombra · Dagas", "B", None, 8,
     55, "rare", None, "Bloodletting Dagger", True, "Daga de sangría rara, nivel de objeto 55+",
     "Compara daño, velocidad y crítico para las primeras mejoras de Sombra."),
    ("shadow-traps", "Sombra · Trampas", "B", None, 8,
     55, "rare", None, "Spike Trap", True, "Trampa de púas rara, nivel de objeto 55+",
     "Compara las bases nuevas de trampa y su daño antes de invertir."),
    ("caster-wands", "Lanzadores · Varitas con niveles", "C", "weapon.wand", 15,
     None, "rare", 3, None, False, "Varita rara con +3 o más a todos los hechizos",
     "El nivel de hechizos es un prefijo en 1.0. Comprueba los demás afijos antes de fabricar."),
    ("caster-staves", "Lanzadores · Báculos con niveles", "C", "weapon.staff", 20,
     None, "rare", 4, None, False, "Báculo raro con +4 o más a todos los hechizos",
     "Busca un prefijo alto de nivel de hechizos para equipar o revender."),
    ("act-5-6-bases", "Actos 5–6 · Bases para fabricar", "C", None, 6,
     60, "normal", None, None, False, "Objeto normal sin corromper, nivel de objeto 60+",
     "Usa el nivel como punto de partida y confirma los umbrales de afijos de cada base."),
    ("meta-uniques", "Únicos de seguimiento · The Vertex", "D", None, 15,
     None, "unique", None, "The Vertex", False, "The Vertex, rareza única",
     "Sigue el precio de este único al evaluar las configuraciones que lo utilizan."),
    ("jewels", "Joyas para mejoras tempranas", "D", "jewel", 8,
     None, "rare", None, None, False, "Joya rara",
     "Compara afijos que aporten daño o defensa al personaje."),
)


def build_query(*, category=None, cap=None, ilvl=None, rarity=None, spell_levels=None, name=None):
    types = {}
    if category:
        types["category"] = {"option": category}
    if rarity:
        types["rarity"] = {"option": rarity}
    if ilvl:
        types["ilvl"] = {"min": ilvl}
    filters = {"type_filters": {"filters": types}} if types else {}
    if rarity == "normal":
        filters["misc_filters"] = {"filters": {"corrupted": {"option": "false"}}}
    if cap is not None:
        filters["trade_filters"] = {"filters": {"price": {"option": "exalted", "max": cap}}}
    stats = [{"id": SPELL_LEVEL, "value": {"min": spell_levels}}] if spell_levels else []
    query = {"status": {"option": "securable"}, "stats": [{"type": "and", "filters": stats}], "filters": filters}
    if name:
        query["name" if rarity == "unique" else "type"] = name
    return query


def search_url(base, query):
    raw = json.dumps(query, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)
    encoded = base64.urlsafe_b64encode(gzip.compress(raw.encode("utf-8"), mtime=0)).decode("ascii").rstrip("=")
    return f"{base}/{encoded}"


def curated_searches(base, fallback):
    for (key, title, pillar, category, cap, ilvl, rarity, spell_levels, name, launch_only, summary, why) in PRESETS:
        query = build_query(category=category, cap=cap, ilvl=ilvl, rarity=rarity, spell_levels=spell_levels, name=name)
        yield {
            "id": key,
            "name": title,
            "pillar": pillar,
            "url": search_url(base, query),
            "query": query,
            "filtersSummary": summary,
            "why": why,
            "targetMaxPrice": f"{cap} Exalted",
            "goldCostWarning": GOLD_WARNING,
            "requiresLaunch": launch_only,
            "availableInSelectedLeague": not (launch_only and fallback),
            "source": "curated",
        }


def decode_search(encoded):
    if not encoded.startswith("H4sI"):
        return None
    compressed = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
    with gzip.GzipFile(fileobj=BytesIO(compressed)) as file:
        raw = file.read(65537)
    if len(raw) > 65536:
        raise ValueError("Trade query too large")
    return json.loads(raw)


def playbook_query(base, raw_url):
    parsed = urlsplit(raw_url)
    path = parsed.path.split("/")
    if (parsed.scheme != "https" or parsed.netloc not in {"www.pathofexile.com", "pathofexile.com"}
        or path[:4] != ["", "trade2", "search", "poe2"] or len(path) not in {5, 6}):
        return None, None

    encoded_query = parse_qs(parsed.query).get("q", [])
    short_id = path[5] if len(path) == 6 else None
    payload = None
    if encoded_query:
        payload = json.loads(encoded_query[0])
    elif short_id:
        payload = decode_search(short_id)
    if isinstance(payload, dict):
        query = payload.get("query", payload)
        if isinstance(query, dict) and query:
            return search_url(base, query), query
    # Saved search IDs are scoped to their original league. Keep only matching IDs.
    if (short_id and not short_id.startswith("H4sI") and re.fullmatch(r"[A-Za-z0-9_-]+", short_id)
        and unquote(path[4]) == unquote(base.rsplit("/", 1)[-1])):
        return f"{base}/{short_id}", None
    return None, None


def query_price(query):
    price = (query or {}).get("filters", {}).get("trade_filters", {}).get("filters", {}).get("price", {})
    if price.get("max") is None:
        return None
    currency = {"divine": "Divine", "exalted": "Exalted", "chaos": "Chaos"}.get(
        price.get("option"), "Exalted equivalentes",
    )
    return f"{price['max']} {currency}"


def merge_playbook(base, curated, report):
    searches = {row["id"]: row for row in curated}
    urls = {row["url"]: row["id"] for row in curated}
    for index, row in enumerate(report.get("recommendedLiveSearches") or [], start=1):
        if not isinstance(row, dict):
            print(f"  Playbook #{index}: formato de búsqueda no válido.", file=sys.stderr)
            continue
        name = row.get("name") or row.get("title") or row.get("label")
        key = row.get("id") or row.get("slug") or re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
        existing = searches.get(key, {})
        query = row.get("query") or row.get("queryPayload") or row.get("payload")
        if isinstance(query, dict):
            query = query.get("query", query)
        raw_url = next(
            (row[field] for field in ("url", "searchQuery", "tradeUrl", "trade2Url", "searchUrl") if row.get(field)),
            None,
        )
        url = None
        if isinstance(query, dict) and query:
            url = search_url(base, query)
        elif isinstance(raw_url, str):
            try:
                url, query = playbook_query(base, raw_url)
            except (OSError, EOFError, ValueError, zlib.error):
                pass
        if not url and existing:
            url = existing["url"]
        if not url:
            print(f"  Playbook #{index}: falta una consulta usable para esta liga.", file=sys.stderr)
            continue
        key = urls.get(url, key or f"playbook-{index}")
        existing = searches.get(key, {})
        if existing and existing["url"] != url:
            urls.pop(existing["url"], None)
            existing = {field: value for field, value in existing.items() if field != "query"}
        searches[key] = {
            **existing,
            **{field: row[field] for field in ("pillar", "category", "baseOrItem", "requiresLaunch") if field in row},
            "id": key,
            "name": name or existing.get("name") or f"Búsqueda {index}",
            "url": url,
            "query": query or existing.get("query"),
            "filtersSummary": row.get("filtersSummary") or existing.get("filtersSummary") or "Filtros del playbook",
            "why": row.get("why") or row.get("whyProfitable") or existing.get("why")
                   or "Seguimiento del playbook de lanzamiento.",
            "targetMaxPrice": row.get("targetMaxPrice") or query_price(query) or existing.get("targetMaxPrice"),
            "goldCostWarning": row.get("goldCostWarning") or existing.get("goldCostWarning") or GOLD_WARNING,
            "source": "playbook",
        }
        urls[url] = key
    return list(searches.values())


def main():
    utf8_console()
    market = read_json(DATA / "market_latest.json")
    base = f"{TRADE_ROOT}/{quote(market['league'], safe='')}"
    curated = list(curated_searches(base, market["isPreLaunchFallback"]))
    report = read_json(PLAYBOOK) if PLAYBOOK.is_file() else {}
    searches = merge_playbook(base, curated, report)
    output = {"generatedAt": timestamp(), "league": market["league"], "baseTradeUrl": base, "searches": searches}
    write_json(DATA / "live_searches.json", output)
    print(f"{len(searches)} búsquedas Trade2 para {market['league']}.")


if __name__ == "__main__":
    main()
