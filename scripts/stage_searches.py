"""Turn the stage plan (reports/liche-etapas.json) into trade2 queries.

build_dashboard_data.py calls build_stages(); the web adds the character level and
builds the final link. Check every query against the live market with:

    python scripts/stage_searches.py --validar
"""

import json
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import quote

from collect_market import ROOT, read_json, utf8_console

PLAN = ROOT / "reports" / "liche-etapas.json"

# alias -> (label shown on the web, unit, trade2 stat ids). Two ids mean "either one".
STATS = {
    # Chaos-only spell levels exist on wands and staves; focus and amulet roll "all spells".
    "levels": ("niveles a hechizos o a hechizos de caos", "", ("explicit.stat_124131830", "explicit.stat_4226189338")),
    "allSpells": ("niveles a todos los hechizos", "", ("explicit.stat_124131830",)),
    "spellDmg": ("daño de hechizos", " %", ("explicit.stat_2974417149",)),
    "chaosDmg": ("daño de caos", " %", ("explicit.stat_736967255",)),
    "castSpeed": ("velocidad de lanzamiento", " %", ("explicit.stat_2891184298",)),
    "withered": ("magnitud de Marchitamiento", " %", ("explicit.stat_3973629633",)),
    "esPct": ("escudo máximo aumentado", " %", ("explicit.stat_2482852589",)),
    "life": ("vida", "", ("pseudo.pseudo_total_life",)),
    "esFlat": ("escudo de energía", "", ("pseudo.pseudo_total_energy_shield",)),
    "eleRes": ("resistencias elementales sumadas", " %", ("pseudo.pseudo_total_elemental_resistance",)),
    "chaosRes": ("resistencia al caos", " %", ("pseudo.pseudo_total_chaos_resistance",)),
    "int": ("Inteligencia", "", ("pseudo.pseudo_total_intelligence",)),
    "ms": ("velocidad de movimiento", " %", ("pseudo.pseudo_increased_movement_speed",)),
    "spirit": ("Espíritu", "", ("explicit.stat_3981240776", "explicit.stat_2704225257")),
}

# slot -> (trade2 category, icon)
SLOTS = {
    "wand": ("weapon.wand", "wand"),
    "staff": ("weapon.staff", "staff"),
    "focus": ("armour.focus", "focus"),
    "helmet": ("armour.helmet", "helmet"),
    "chest": ("armour.chest", "body"),
    "gloves": ("armour.gloves", "gloves"),
    "boots": ("armour.boots", "boots"),
    "amulet": ("accessory.amulet", "amulet"),
    "ring": ("accessory.ring", "ring"),
    "belt": ("accessory.belt", "belt"),
    "jewel": ("jewel", "sapphire"),
}

LOOSE = 0.65


def scaled(alias, value, factor):
    if factor == 1:
        return value
    if alias in ("levels", "allSpells"):
        return max(1, value - 1)
    if alias == "ms":  # one tier down, not a percentage of it
        return max(10, value - 5)
    return max(1, int(value * factor / 5) * 5 or int(value * factor))


def stat_filters(alias, value):
    return [{"id": stat, "value": {"min": value}} for stat in STATS[alias][2]]


def build_query(spec, factor=1):
    """trade2 query for one purchase. factor < 1 gives the wider fallback search."""
    groups, singles = [], []
    for alias, value in spec.get("must", {}).items():
        value = scaled(alias, value, factor)
        if len(STATS[alias][2]) > 1:
            groups.append({"type": "count", "value": {"min": 1}, "filters": stat_filters(alias, value)})
        else:
            singles.extend(stat_filters(alias, value))
    count = spec.get("count", 1) if factor == 1 else spec.get("count", 1) - 1
    if spec.get("any") and count > 0:
        filters = [f for alias, value in spec["any"].items() for f in stat_filters(alias, scaled(alias, value, factor))]
        groups.append({"type": "count", "value": {"min": count}, "filters": filters})
    filters = {"type_filters": {"filters": {
        "category": {"option": SLOTS[spec["slot"]][0]},
        "rarity": {"option": "nonunique"},
    }}}
    if spec.get("es"):
        filters["equipment_filters"] = {"filters": {"es": {"min": scaled("es", spec["es"], factor)}}}
    return {
        "status": {"option": "securable"},
        "stats": [{"type": "and", "filters": singles}, *groups],
        "filters": filters,
    }


def describe(spec):
    """Plain Spanish summary of what the search asks for."""
    def part(alias, value):
        label, unit, _ = STATS[alias]
        return f"{label} {value}{unit} o más"

    parts = [part(a, v) for a, v in spec.get("must", {}).items()]
    if spec.get("es"):
        parts.append(f"{spec['es']} de escudo en la pieza o más")
    if spec.get("any"):
        count = spec.get("count", 1)
        options = "; ".join(part(a, v) for a, v in spec["any"].items())
        parts.append(f"al menos {count} de estas: {options}" if len(spec["any"]) > 1 else options)
    return parts


def unique_query(name):
    return {"status": {"option": "securable"}, "name": name, "stats": [{"type": "and", "filters": []}]}


def build_stages(guide):
    if not PLAN.is_file():
        return None
    plan = read_json(PLAN)
    stages = []
    for stage in plan["stages"]:
        buys = []
        for spec in stage.get("buy", []):
            buys.append({
                "slot": spec["slot"],
                "icon": SLOTS[spec["slot"]][1],
                "title": spec["title"],
                "why": spec["why"],
                "optional": spec.get("optional", False),
                "asks": describe(spec),
                "query": build_query(spec),
                "wide": build_query(spec, LOOSE),
            })
        stages.append({**stage, "buy": buys})
    uniques = []
    for unique in (guide or {}).get("uniques", []):
        if "from" not in unique:
            continue
        uniques.append({
            **{key: unique[key] for key in ("nameEs", "nameEn", "icon", "slot", "verdict", "why", "when", "from")},
            "level": unique.get("level"),
            "buy": unique.get("buy", True),
            "query": unique_query(unique["nameEn"]),
            "queryEs": unique_query(unique["nameEs"]),
        })
    return {"reviewedOn": plan["reviewedOn"], "stages": stages, "uniques": uniques}


def validate(stages_data, league):
    """POST every query to the official search API; it rejects unknown stats and filters."""
    url = f"https://www.pathofexile.com/api/trade2/search/poe2/{quote(league, safe='')}"
    queries = []
    for stage in stages_data["stages"]:
        for buy in stage["buy"]:
            queries.append((f"{stage['id']} {buy['title']}", buy["query"]))
            queries.append((f"{stage['id']} {buy['title']} (amplia)", buy["wide"]))
    queries += [(f"único {u['nameEn']}", u["query"]) for u in stages_data["uniques"]]
    unique_queries = {json.dumps(q, sort_keys=True): (label, q) for label, q in queries}
    failures = []
    for index, (label, query) in enumerate(unique_queries.values(), start=1):
        body = json.dumps({"query": query, "sort": {"price": "asc"}}).encode()
        request = urllib.request.Request(url, data=body, headers={"User-Agent": "poe2-squad/1.0", "Content-Type": "application/json"})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(request, timeout=30) as response:
                    result = json.load(response)
                    print(f"[{index}/{len(unique_queries)}] OK {label}: {result.get('total', 0)} ofertas", flush=True)
                break
            except urllib.error.HTTPError as error:
                if error.code == 429 or error.code >= 500:
                    wait = int(error.headers.get("Retry-After") or 30)
                    print(f"  el mercado pide esperar {wait} s", flush=True)
                    time.sleep(wait)
                    continue
                message = error.read().decode("utf-8", "replace")[:200]
                print(f"[{index}/{len(unique_queries)}] FALLO {label}: {message}", flush=True)
                failures.append(label)
                break
        else:
            failures.append(label)
        time.sleep(11)  # 30 requests per 5 minutes is the tightest window
    return failures


def main():
    utf8_console()
    guide = read_json(ROOT / "reports" / "starter-1.0-verdict.json")
    data = build_stages(guide)
    if "--validar" not in sys.argv:
        for stage in data["stages"]:
            print(stage["id"], stage["label"], [buy["title"] for buy in stage["buy"]])
        return 0
    league = read_json(ROOT / "data" / "market_latest.json")["targetLaunchLeague"]
    failures = validate(data, league)
    print(f"{len(failures)} consultas rechazadas." if failures else "Todas las consultas son válidas.")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
