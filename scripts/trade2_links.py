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
# Trade ids verified against Exiled Exchange 2 stat data (en/stats.ndjson).
SPELL_LEVEL_STATS = ("explicit.stat_124131830", "explicit.stat_4226189338")  # all spells, all chaos spells
PLAYBOOK = ROOT / "reports" / "day1-trade-playbook.json"

# Columns: id, title, pillar, category, price in Exalted, item level, rarity,
# spell levels, exact item or base name, launch item class, filter summary, reason.
PRESETS = (
    ("lich-wand", "Varita (Wand) · +3 a hechizos", "L", "weapon.wand", 20,
     None, "rare", 3, None, False, "Varita rara con +3 a todos los hechizos o a los de caos",
     "Arma principal del Liche. Revisa que el resto de prefijos sea «más daño de hechizos» o niveles de caos."),
    ("lich-focus", "Foco (Focus) · +1 a hechizos", "L", "armour.focus", 15,
     None, "rare", 1, None, False, "Foco raro con +1 a todos los hechizos o a los de caos",
     "Mano secundaria: niveles, escudo de energía alto y prefijo del ocultista."),
    ("lich-staff", "Báculo (Staff) · +4 a hechizos", "L", "weapon.staff", 25,
     None, "rare", 4, None, False, "Báculo raro con +4 a todos los hechizos o a los de caos",
     "Alternativa a varita + foco si aparece antes y barato."),
    ("lich-helmet", "Casco · Tiara de magus (Magus Tiara)", "L", None, 10,
     None, "rare", None, "Magus Tiara", False, "Tiara de magus rara",
     "Mejor base de escudo de energía de casco desde nivel 61."),
    ("lich-body", "Pechera · Atuendo caótico (Havoc Raiment)", "L", None, 15,
     None, "rare", None, "Havoc Raiment", False, "Atuendo caótico raro",
     "La pieza que más escudo de energía aporta: invierte aquí."),
    ("lich-boots", "Botas raras para lanzadores", "L", "armour.boots", 10,
     60, "rare", None, None, False, "Botas raras, nivel de objeto 60+",
     "Filtra a mano velocidad de movimiento 25 % o más, escudo y resistencias."),
    ("lich-jewel", "Joya · Zafiro (Sapphire)", "L", None, 8,
     None, "rare", None, "Sapphire", False, "Zafiro raro",
     "Escudo de energía % y daño de caos. La mejor va a la Filacteria cristalina."),
    ("lich-original-sin", "Pecado original (Original Sin)", "U", None, None,
     None, "unique", None, "Original Sin", True, "Anillo único Pecado original",
     "Reajustado el 11 de diciembre: fija en 0 la resistencia al caos enemiga. Solo ejemplares nuevos."),
    ("lich-lifesprig", "Ramito de vida (Lifesprig)", "U", None, 5,
     None, "unique", None, "Lifesprig", False, "Varita única Ramito de vida",
     "Varita puente con niveles de hechizo para la campaña."),
    ("lich-atziris-disdain", "Desdén de Atziri (Atziri's Disdain)", "U", None, None,
     None, "unique", None, "Atziri's Disdain", False, "Casco único Desdén de Atziri",
     "Escudo extra; el daño que atraviesa el escudo no importa con Vida eterna."),
    ("lich-wanderlust", "Deseos del viajero (Wanderlust)", "U", None, 3,
     None, "unique", None, "Wanderlust", False, "Botas únicas Deseos del viajero",
     "Velocidad de movimiento barata para la campaña."),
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
        # No "option": trade2 then reads the cap as Exalted Orb equivalent.
        filters["trade_filters"] = {"filters": {"price": {"max": cap}}}
    if spell_levels:
        # "+N to all Spell Skills" OR "+N to all Chaos Spell Skills": either one is enough for the Lich.
        stats = [{"type": "count", "value": {"min": 1}, "filters": [
            {"id": stat, "value": {"min": spell_levels}} for stat in SPELL_LEVEL_STATS
        ]}]
    else:
        stats = [{"type": "and", "filters": []}]
    query = {"status": {"option": "securable"}, "stats": stats, "filters": filters}
    if name:
        query["name" if rarity == "unique" else "type"] = name
    return query


def search_url(base, query):
    """trade2 only accepts saved search ids in the path; ad-hoc searches go in ?q=."""
    payload = {"query": query, "sort": {"price": "asc"}}
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return f"{base}?q={quote(raw, safe='')}"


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
            "targetMaxPrice": f"{cap} Exalted" if cap is not None else None,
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
