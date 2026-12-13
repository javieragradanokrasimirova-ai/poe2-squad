"""Recompute the Lich plan from each observed outfit. No manual checklist or assumed wallet."""
from collections import Counter, defaultdict, deque
import math

from local_character import ELEMENTS
from local_trade import fresh, signature
from stage_searches import SLOTS, build_query, describe

LABEL = {"ring1": "Anillo 1 (Ring)", "ring2": "Anillo 2 (Ring)", "ring3": "Anillo 3 (Ring)",
         "helmet": "Casco (Helmet)", "chest": "Pechera (Body Armour)", "boots": "Botas (Boots)",
         "gloves": "Guantes (Gloves)", "belt": "Cinturón (Belt)", "amulet": "Amuleto (Amulet)"}
ARMOUR = {"boots", "chest", "helmet", "gloves"}
RES = {"fire": "fuego", "cold": "frío", "lightning": "rayo", "chaos": "caos"}
GEMS = {"Essence Drain": "Drenar esencia", "Dark Effigy": "Efigie oscura"}
TARGET = 75


def category(slot):
    return "ring" if slot.startswith("ring") else slot


def base_spec(item):
    slot = category(item["slot"])
    must = {}
    if slot == "boots" and item["speed"]:
        must["ms"] = item["speed"]
    if slot == "amulet" and item["spells"]:
        must["allSpells"] = item["spells"]
    if item["life"] and slot == "belt":
        must["life"] = item["life"]
    return {"slot": slot, "must": must, "es": item["es"] if slot in ARMOUR else 0}


def requirements(query, level):
    # Specifying max Strength or Dexterity also excludes pieces without that
    # requirement in trade2. Display attributes separately for the final check.
    req = {"lvl": {"max": level}}
    return {**query, "filters": {**query["filters"], "req_filters": {"filters": req}}}


def add_resists(spec, rolls):
    for k, n in rolls.items():
        if n > 0:
            spec["must"]["chaosRes" if k == "chaos" else k] = n


def replacement(item, metrics, level, wide):
    """Preserve each useful roll, after accounting for overcap. Improve one or two
    gaps at a time. These thresholds are search heuristics, not guaranteed rolls."""
    spec = base_spec(item)
    without = {k: metrics[k] - item["resists"][k] for k in ELEMENTS}
    need = {k: max(0, TARGET - metrics[k]) for k in ELEMENTS}
    keep = {k: max(0, min(TARGET, metrics[k]) - without[k]) for k in ELEMENTS}
    rolls = keep.copy()
    # Avoid demanding all four resistances on one item. Prioritise actual elemental
    # gaps, including the removed implicit, before optional chaos improvements.
    order = sorted(ELEMENTS, key=lambda k: (k == "chaos", -need[k], keep[k]))
    gains = 0
    for key in order:
        if not need[key] or gains >= (1 if wide else 2):
            continue
        if key == "chaos" and gains:
            continue
        if not keep[key] and sum(v > 0 for v in rolls.values()) >= 3:
            continue
        limit = 25 if key == "chaos" else 38
        add = min(need[key], 12 if wide else 30, limit - keep[key])
        if add <= 0:
            continue
        rolls[key] += add
        gains += 1
    add_resists(spec, rolls)
    if not gains:
        if category(item["slot"]) in ARMOUR:
            spec["es"] += max(10, math.ceil(item["es"] * (.05 if wide else .15)))
        else:
            spec["must"]["esFlat"] = max(10, sum(int(line.split(" ")[0]) for line in item["mods"]
                                                 if line.endswith(" to maximum Energy Shield")
                                                 and line.split(" ")[0].lstrip("+").isdigit()) + (5 if wide else 15))
    # If removing an attribute breaks another requirement, keep its contribution.
    if item["attrs"]["int"] and metrics.get("reqInt") and metrics.get("int") is not None:
        deficit = metrics["reqInt"] - (metrics["int"] - item["attrs"]["int"])
        if deficit > 0:
            spec["must"]["int"] = deficit
    query = requirements(build_query(spec), level)
    after = {k: without[k] + rolls[k] for k in ELEMENTS}
    score = sum((min(TARGET, after[k]) - min(TARGET, metrics[k])) * (.4 if k == "chaos" else 1)
                for k in ELEMENTS)
    return {"asks": describe(spec), "query": query, "after": after, "rolls": rolls, "gain": round(score, 1)}


def trade_options(model, level, route, empty_jewels):
    options = []
    for item in model["items"]:
        slot = item["slot"]
        if slot not in LABEL or item["unique"] or item["uncertain"]:
            continue
        goal, wide = [replacement(item, model["metrics"], level, relaxed) for relaxed in (False, True)]
        options.append({"slot": slot, "title": LABEL[slot], "icon": SLOTS[category(slot)][1],
                        "base": item["base"], "removed": item["resists"], "goal": goal, "wide": wide})
    # Start with jewellery and the belt. Replacing a high-ES chest or preserving
    # a rare +level prefix tends to require a more restrictive search.
    def priority(option):
        penalty = {"chest": 25, "amulet": 24, "helmet": 10, "boots": 12}.get(option["slot"], 0)
        return penalty - option["goal"]["gain"], option["slot"]
    options.sort(key=priority)
    if empty_jewels:
        jewel = next(b for b in route["mapBuys"] if b["slot"] == "jewel")
        options.insert(1, {"slot": "jewel", "title": jewel["title"], "icon": jewel["icon"],
                           "base": None, "removed": None,
                           **{key: {"asks": jewel[asks], "query": requirements(jewel[k], level),
                                    "gain": 0} for key, k, asks in (("goal", "query", "asks"), ("wide", "wide", "wideAsks"))}})
    return options


def previous_gear(old, model, prior, now):
    """Track only observed changes. Moving a ring, resocketing or changing runes
    is not proof that the old item is in the stash."""
    def same(a, b):
        if a.get("_identity") and b.get("_identity"):
            return a["_identity"] == b["_identity"]
        # Without IDs, err on the side of keeping a piece of the same base.
        return (a["base"], a["unique"]) == (b["base"], b["unique"])

    def equipped(item):
        return any(same(item, current) for current in model["items"])

    result = []
    for entry in prior:
        if entry["at"] > now - 48 * 3600 and not equipped(entry["item"]):
            result.append(entry)
    if old:
        for i in old["items"]:
            if (i["slot"] in LABEL and not equipped(i) and not i["unique"] and not i["uncertain"]
                    and not any(same(i, entry["item"]) for entry in result)):
                result.insert(0, {"item": i, "at": now})
    return result[:3]


def resale(item, replaced):
    spec = base_spec(item)
    add_resists(spec, item["resists"])
    if not spec["must"] and not spec["es"]:
        return None
    return {"title": LABEL[item["slot"]], "base": item["base"], "replaced": replaced,
            "asks": describe(spec), "query": build_query(spec)}


def next_passive(model, level, guide, route, tree):
    """Shortest missing path to a guide target, measured from the real allocation.
    Stay inside the planned route and do not assume there are spare points."""
    stage_id = next((s["tree"] for s in route["stages"] if s["levels"][0] <= level <= s["levels"][1]), None)
    if stage_id is None:
        return None
    own = set(model["nodes"]) & tree["nodes"].keys()
    allowed = set(own)
    targets = []
    for stage in tree["route"]:
        allowed.update(stage["nodes"])
        targets.extend(stage["targets"])
        if stage["id"] == stage_id:
            break
    # Optional life/ES sacrifice and mana scaling need a judgement beyond the snapshot.
    excluded = {"52191", "19044"}
    if not any(i["slot"] == "off" and i["base"].endswith("Focus") for i in model["items"]):
        excluded.add("11838")
    if model["metrics"]["chaos"] >= TARGET:
        excluded.add("7706")
    graph = defaultdict(list)
    for a, b, *_ in tree["edges"]:
        if a in allowed and b in allowed:
            graph[a].append(b)
            graph[b].append(a)
    paths = {i: [] for i in sorted(own)}
    queue = deque(paths)
    while queue:
        start = queue.popleft()
        for node in graph[start]:
            if node in paths or node in excluded:
                continue
            paths[node] = [*paths[start], node]
            queue.append(node)
    notes = {n["id"]: n for n in guide["tree"]["notables"]}
    candidates = [i for i in targets if i in notes and paths.get(i)]
    if not candidates:
        return None
    nearest = min(candidates, key=lambda i: len(paths[i]))
    return notes[nearest], paths[nearest]


def milestones(model, level, dashboard, tree):
    """Only mark observable facts as done. Equipped skills are not proof of use."""
    stats = model["metrics"]
    skills = {s["name"]: s for s in model["skills"]}
    gems = set(skills) | {g["name"] for s in skills.values() for g in s["supports"]}
    steps, done, supplies = [], [], Counter()
    route, guide = dashboard["route"], dashboard["guide"]
    nodes = set(model["nodes"])
    sockets = {n for n in nodes if n in tree["nodes"] and tree["nodes"][n][2] == tree["kinds"]["jewel"]}
    filled = {i["slot"][6:] for i in model["items"] if i["slot"].startswith("jewel-")}
    free = len(sockets - filled)
    gaps = {k: max(0, TARGET - stats[k]) for k in ELEMENTS}

    def step(icon, title, note, link, **extra):
        steps.append(dict(icon=icon, title=title, note=note, link=link, **extra))

    for k in ELEMENTS:
        if not gaps[k]:
            done.append("Resistencia al " + RES[k] + " al 75 % o más")
    for name in ("Essence Drain", "Contagion", "Dark Effigy"):
        label = GEMS.get(name, "Contagio") + f" ({name})"
        if name in skills:
            done.append(label + " equipada")
        elif level >= 14 or name == "Contagion":
            step(name.replace(" ", "-").lower(), "Revisa " + label,
                 "La habilidad de la ruta no aparece en la exportación activa. Comprueba el montaje.", "#gemas")

    possible = [(n, req, attr) for n, req, attr in route["gem"]["levels"]
                if req <= level and stats.get("int") is not None and attr <= stats["int"]]
    if possible:
        target, req, intelligence = possible[-1]
        behind = []
        for en, es in GEMS.items():
            skill = skills.get(en)
            if not skill or skill["granted"]:
                continue
            if skill["level"] < target:
                behind.append(f"{es} ({en}) de {skill['level']} a {target}")
            else:
                done.append(f"{es} ({en}) · nivel base {skill['level']}")
        if behind:
            key = "uncut-skill-gem-" + str(target)
            supplies[key] = len(behind)
            step("uncut-skill-gem-17", f"Sube {len(behind)} " + ("gema" if len(behind) == 1 else "gemas") +
                 f" a nivel {target}", ". ".join(behind) + f". Nivel {req} e Inteligencia {intelligence} según PoE2DB. "
                 "Se compara el nivel base, sin las bonificaciones del equipo.", "#gemas", supply=key)
    if free:
        step("sapphire", f"Equipa una joya (Jewel) · {free} " + ("hueco libre" if free == 1 else "huecos libres"),
             "La exportación muestra un engarce asignado y vacío. La guía prioriza escudo máximo y daño de caos o hechizos.",
             "?vista=comercio#jewel", slot="jewel")
    if sockets & filled:
        done.append(f"Joyas engarzadas en el árbol · {len(sockets & filled)}")
    if "Contagion" in skills and {"Unleash", "Chaotic Freeze"} <= {g["name"] for g in skills["Contagion"]["supports"]}:
        done.append("Contagio (Contagion) con Descarga (Unleash) y Congelamiento caótico (Chaotic Freeze)")
    ed = skills.get("Essence Drain")
    if ed and len(ed["supports"]) >= 5:
        done.append("Cinco asistencias en Drenar esencia (Essence Drain)")
    elif ed and level >= 65:
        step("chaos-mastery", "Revisa las asistencias de Drenar esencia (Essence Drain)",
             f"Hay {len(ed['supports'])} en la foto. Comprueba si queda un hueco libre antes de gastar un orbe. "
             "La exportación no confirma cuántos huecos están abiertos.", "#gemas")
    if {"Despair", "Temporal Chains"} <= gems and "47759" not in nodes:
        step("whispers-of-doom", "Comprueba si se mantienen dos maldiciones",
             "Hay Desesperación (Despair) y Cadenas temporales (Temporal Chains), sin Susurros de condenación "
             "(Whispers of Doom) asignado. Solo valora el punto si usas ambas y no tienes otra fuente de límite. "
             "Duplica la demora.", "#susurros")
    elif "47759" in nodes:
        done.append("Susurros de condenación (Whispers of Doom) asignado")
    passive = next_passive(model, level, guide, route, tree)
    if passive:
        notable, path = passive
        distance = "1 punto" if len(path) == 1 else f"{len(path)} puntos"
        step("chaos-attunement", f"{notable['nameEs']} ({notable['nameEn']})",
             f"A {distance} por la ruta de la guía desde tus pasivas. {notable['why']} "
             "Distancia estimada en el árbol 1.0 de GGG. Comprueba los puntos disponibles.",
             "#pasiva-" + notable["id"], path=path)
    next_asc = None
    for asc in guide["ascendancy"]["steps"]:
        if asc["nodeId"] in nodes:
            done.append(f"{asc['nameEs']} ({asc['nameEn']})")
        elif not next_asc:
            next_asc = asc
    if next_asc:
        label = f"{next_asc['nameEs']} ({next_asc['nameEn']})"
        step("lich", "Ascendencia · " + label, next_asc["when"] + ". " + next_asc["effect"] +
             " La foto muestra los puntos asignados, sin confirmar las pruebas completadas.", "#ascendencia")
    if "Soul Extraction" in gems:
        done.append("Extracción de almas (Soul Extraction) equipada")
    eligible = [i for i in model["items"] if i["slot"] in ARMOUR]
    openings = sum(max(0, item["sockets"] - len(item["runes"])) for item in eligible)
    if openings and gaps["cold"]:
        n = min(openings, math.ceil(gaps["cold"] / 18))
        supplies["greater-glacial-rune"] = n
        step("greater-glacial-rune", "Revisa los huecos de armadura",
             "La Runa glacial mayor (Greater Glacial Rune) da un 18 % al frío según PoE2DB. "
             "Confirma que el hueco sigue vacío antes de usarla.", "#equipo", supply="greater-glacial-rune")
    reserve = set(supplies)
    if ed and len(ed["supports"]) < 5:
        reserve.update(("uncut-support-gem-5", "perfect-jewellers-orb"))
    for k, rune in (("cold", "glacial"), ("fire", "desert"), ("lightning", "storm")):
        if gaps[k]:
            reserve.add(f"greater-{rune}-rune")
    return {"steps": steps, "done": done, "supplies": dict(supplies), "reserve": sorted(reserve),
            "free": free, "gaps": gaps}


def make_plan(model, level, dashboard, tree, previous):
    progress = milestones(model, level, dashboard, tree)
    buys = trade_options(model, level, dashboard["route"], progress.pop("free"))
    sales = [resale(entry["item"], True) for entry in previous]
    if buys and buys[0]["slot"] != "jewel":
        candidate = next(i for i in model["items"] if i["slot"] == buys[0]["slot"])
        sales.append(resale(candidate, False))
    return {**progress, "buys": buys, "sales": [s for s in sales if s]}


def targets(plan):
    """Limit background searches. Prioritise the first upgrades and any displaced piece."""
    buys, sales = plan["buys"], plan["sales"]
    for option in buys[:3]:
        yield option["goal"]
    if sales:
        yield sales[0]
    for option in buys[3:]:
        yield option["goal"]
    yield from sales[1:]
    for option in buys:
        yield option["wide"]


def quote_queue(plan, quotes):
    seen = set()
    for entry in targets(plan):
        key = signature(entry["query"])
        if key in seen:
            continue
        seen.add(key)
        sample = quotes.get(key)
        yield key, entry["query"], sample


def attach_prices(plan, quotes, now):
    def attach(entry):
        sample = quotes.get(signature(entry["query"]))
        return {**entry, "quote": sample if fresh(sample, now) else None}
    return {**plan, "sales": [attach(sale) for sale in plan["sales"]],
            "buys": [{**b, "goal": attach(b["goal"]), "wide": attach(b["wide"])} for b in plan["buys"]]}

