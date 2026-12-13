"""Turn the stage plan (reports/liche-etapas.json) into trade2 queries.

Main searches may use a weighted sum ("defence", "total"). The market only accepts it
with a signed-in session, so the wider fallback never does.

build_dashboard_data.py calls build_stages(); the web adds the character level and
builds the final link. Check every query against the live market with:

    python scripts/stage_searches.py --validar
"""

import json
import os
from pathlib import Path
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import quote

from collect_market import ROOT, read_json, utf8_console, write_json
from local_trade import retry_delay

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
    "cold": ("resistencia al frío", " %", ("pseudo.pseudo_total_cold_resistance",)),
    "fire": ("resistencia al fuego", " %", ("pseudo.pseudo_total_fire_resistance",)),
    "lightning": ("resistencia al rayo", " %", ("pseudo.pseudo_total_lightning_resistance",)),
    "chaosRes": ("resistencia al caos", " %", ("pseudo.pseudo_total_chaos_resistance",)),
    "int": ("Inteligencia", "", ("pseudo.pseudo_total_intelligence",)),
    "ms": ("velocidad de movimiento", " %", ("pseudo.pseudo_increased_movement_speed",)),
    "spirit": ("Espíritu", "", ("explicit.stat_3981240776", "explicit.stat_2704225257")),
    "curse": ("magnitud de maldiciones", " %", ("explicit.stat_2353576063",)),
    "dot": ("daño degenerativo", " %", ("explicit.stat_967627487", "desecrated.stat_967627487")),
}

# Only a weighted sum can add these up: no single modifier reaches the target alone.
IMPLICIT = {"spirit": ("implicit.stat_3981240776",)}

# Points per unit in a "defence" search; a stage can add more with "blend".
DEFENCE = {"eleRes": 1, "chaosRes": 1.5, "life": 0.3, "int": 0.2}
DEFENCE_NOTE = (
    "Puntos de defensa: 1 % de resistencia elemental vale 1, 1 % al caos 1,5, 10 de vida 3 y "
    "10 de Inteligencia 2. Algunas búsquedas de joyería cuentan también el escudo y el Espíritu (10 valen 5)."
)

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


def weighted(weights, minimum):
    filters = [
        {"id": stat, "value": {"weight": weight}}
        for alias, weight in weights.items()
        for stat in STATS[alias][2] + IMPLICIT.get(alias, ())
    ]
    return {"type": "weight2", "value": {"min": minimum}, "filters": filters}


def build_query(spec, factor=1):
    """trade2 query for one purchase. factor < 1 gives the wider fallback search."""
    groups, singles = [], []
    main = factor == 1
    for alias, value in spec.get("must", {}).items():
        if main and alias == spec.get("total"):
            groups.append(weighted({alias: 1}, value))
            continue
        value = scaled(alias, value, factor)
        if len(STATS[alias][2]) > 1:
            groups.append({"type": "count", "value": {"min": 1}, "filters": stat_filters(alias, value)})
        else:
            singles.extend(stat_filters(alias, value))
    count = spec.get("count", 1)
    if not main:
        # Dropping every option must not leave a search that asks for nothing.
        count = max(count - 1, 0 if spec.get("must") or spec.get("es") else 1)
    if main and spec.get("defence"):
        groups.append(weighted({**DEFENCE, **spec.get("blend", {})}, spec["defence"]))
    elif spec.get("any") and count > 0:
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

    parts = [
        part(a, v) + (" sumando el implícito" if a == spec.get("total") else "")
        for a, v in spec.get("must", {}).items()
    ]
    if spec.get("es"):
        parts.append(f"{spec['es']} de escudo en la pieza o más")
    if spec.get("defence"):
        parts.append(f"{spec['defence']} puntos de defensa o más")
    elif spec.get("any"):
        count = spec.get("count", 1)
        options = "; ".join(part(a, v) for a, v in spec["any"].items())
        parts.append(f"al menos {count} de estas: {options}" if len(spec["any"]) > 1 else options)
    return parts


def unique_query(name, stats=()):
    filters = [{"id": s["id"], "value": {"min": s["min"]}} for s in stats]
    return {"status": {"option": "securable"}, "name": name, "stats": [{"type": "and", "filters": filters}]}


def map_search(spec):
    """Keep the wider option explicit so it still covers the missing resistances."""
    relaxed = {**spec, **spec["wide"]}
    return {
        "slot": spec["slot"],
        "icon": SLOTS[spec["slot"]][1],
        "title": spec["title"],
        "why": spec["why"],
        "asks": describe(spec),
        "wideAsks": describe(relaxed),
        "query": build_query(spec),
        "wide": build_query(relaxed),
    }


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
                "weighted": any(g["type"] == "weight2" for g in build_query(spec)["stats"]),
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
            "query": unique_query(unique["nameEn"], unique.get("stats", ())),
            "queryEs": unique_query(unique["nameEs"], unique.get("stats", ())),
        })
    return {
        "reviewedOn": plan["reviewedOn"],
        "gem": plan.get("gem"),
        "mapBuys": [map_search(spec) for spec in plan.get("mapBuys", [])],
        "defenceNote": DEFENCE_NOTE,
        "stages": stages,
        "uniques": uniques,
    }


def validate(stages_data, league):
    """POST every query to the official search API; it rejects unknown stats and filters."""
    url = f"https://www.pathofexile.com/api/trade2/search/poe2/{quote(league, safe='')}"
    queries = []
    skipped = 0
    for buy in stages_data["mapBuys"]:
        queries.extend([(f"mapas {buy['slot']} {key}", buy[key]) for key in ("query", "wide")])
    for stage in stages_data["stages"]:
        for buy in stage["buy"]:
            if buy["weighted"]:  # anonymous requests are always "too complex"
                skipped += 1
            else:
                queries.append((f"{stage['id']} {buy['title']}", buy["query"]))
            queries.append((f"{stage['id']} {buy['title']} (amplia)", buy["wide"]))
    queries += [(f"único {u['nameEn']}", u["query"]) for u in stages_data["uniques"]]
    unique_queries = {json.dumps(q, sort_keys=True): (label, q) for label, q in queries}
    failures = []
    # Validation shares the player's IP. Space out even successful calls, respect
    # the active panel's backoff and never retry an access challenge.
    state = Path(os.environ.get("LOCALAPPDATA", ".")) / "poe2-squad" / "ritmo.json"
    delay = 0
    for index, (label, query) in enumerate(unique_queries.values(), start=1):
        body = json.dumps({"query": query, "sort": {"price": "asc"}}).encode()
        request = urllib.request.Request(url, data=body, headers={"User-Agent": "poe2-squad/1.0", "Content-Type": "application/json"})
        for attempt in range(3):
            if delay:
                time.sleep(delay)
            if state.is_file():
                active = read_json(state)
                recent = active.get("hits") or [0]
                time.sleep(max(0, max(active.get("hold", 0), recent[-1] + 15) - time.time()))
            delay = 65
            try:
                with urllib.request.urlopen(request, timeout=30) as response:
                    extra = retry_delay(response.headers, time.time())
                    if extra and state.parent.is_dir():
                        write_json(state.with_name("validacion.json"), {"hold": time.time() + extra})
                    delay = max(delay, extra)
                    result = json.load(response)
                    print(f"[{index}/{len(unique_queries)}] OK {label}: {result.get('total', 0)} ofertas", flush=True)
                break
            except urllib.error.HTTPError as error:
                delay = max(delay, retry_delay(error.headers, time.time()))
                if state.parent.is_dir():
                    write_json(state.with_name("validacion.json"), {"hold": time.time() + max(delay, 300)})
                if error.code in (401, 403, 429):
                    print(f"  validación detenida por HTTP {error.code}, espera mínima {delay} s", flush=True)
                    return failures + [label]
                if error.code >= 500:
                    print(f"  el mercado pide esperar {delay} s", flush=True)
                    continue
                print(f"[{index}/{len(unique_queries)}] FALLO {label}: HTTP {error.code}", flush=True)
                failures.append(label)
                break
        else:
            failures.append(label)
    if skipped:
        print(f"{skipped} búsquedas ponderadas sin probar: pruébalas en el navegador con sesión.")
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
