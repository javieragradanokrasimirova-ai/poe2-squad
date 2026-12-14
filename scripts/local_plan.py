"""Recompute the Lich plan from each observed outfit. No manual checklist or assumed wallet."""
from collections import Counter, defaultdict, deque
import math

from local_character import ELEMENTS
from local_trade import UNITS, fresh, signature
from stage_searches import SLOTS, build_query, describe, mapping_search

LABEL = {"ring1": "Anillo 1 (Ring)", "ring2": "Anillo 2 (Ring)", "ring3": "Anillo 3 (Ring)",
         "helmet": "Casco (Helmet)", "chest": "Pechera (Body Armour)", "boots": "Botas (Boots)",
         "gloves": "Guantes (Gloves)", "belt": "Cinturón (Belt)", "amulet": "Amuleto (Amulet)"}
ARMOUR = {"boots", "chest", "helmet", "gloves"}
RES = {"fire": "fuego", "cold": "frío", "lightning": "rayo", "chaos": "caos"}
GEMS = {"Essence Drain": "Drenar esencia", "Dark Effigy": "Efigie oscura"}
TARGET = 75
WISDOM = "Hedgewitch Assandra's Rune of Wisdom"
WISDOM_ID = "hedgewitch-assandras-rune-of-wisdom"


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
    if slot == "ring" and item.get("cast"):
        must["castSpeed"] = item["cast"]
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


def mapping_replacements(model, level, templates):
    """Solve the elemental gaps after removing the old belt and/or cold ring.

    Try one slot first. If two are needed let the belt take the lightning/chaos
    hybrid so the ring still has room for cast speed. Never assume a swap that
    breaks attributes, drops a unique, or depends on an unparsed modifier.
    """
    stats = model["metrics"]
    if all(stats[k] >= TARGET for k in ELEMENTS[:3]):
        return []
    eligible = [i for i in model["items"] if not i["unique"] and not i["uncertain"]
                and "cast" in i and not i["spells"]]
    belt = next((i for i in eligible if i["slot"] == "belt"), None)
    cold = max((i for i in eligible if category(i["slot"]) == "ring" and
                i["resists"]["cold"] >= 30 and i["resists"]["cold"] > i["resists"]["lightning"]),
               key=lambda i: i["resists"]["cold"], default=None)

    def candidate(old):
        if not all(old):
            return []
        for attr in ("str", "dex", "int"):
            lost = sum(i["attrs"][attr] for i in old)
            req = stats.get("req" + attr.title())
            if lost and (stats.get(attr) is None or req is None or stats[attr] - lost < req):
                return []
        without = {k: stats[k] - sum(i["resists"][k] for i in old) for k in ELEMENTS}
        fire, ice, lightning = (max(0, TARGET - without[k]) for k in ELEMENTS[:3])
        chaos = max(0, min(TARGET, stats["chaos"]) - without["chaos"])
        targets = {}
        if belt in old:
            # Keep life for Soulless Form and each charm slot in use. In a pair
            # leave at most 35 fire and 60 cold (including implicit) to the ring.
            f = max(30, fire - 35) if cold in old else fire
            c = max(30, ice - 60) if cold in old else ice
            if f > 45 or c > 45 or lightning > 25 or chaos > 25:
                return []
            targets["belt"] = dict(fire=f, cold=c, lightning=lightning, chaos=max(15, chaos))
            fire, ice, lightning, chaos = max(0, fire - f), max(0, ice - c), 0, 0
        if cold in old:
            if fire > 45 or ice > 80 or lightning or chaos > 25 or (chaos and fire and ice > 35):
                return []
            targets[cold["slot"]] = dict(fire=fire, cold=ice, lightning=0, chaos=chaos)

        options = []
        for item in old:
            slot = item["slot"]
            template = templates[category(slot)]
            spec = {"slot": category(slot), "must": {}, "weights": template["weights"], "fee": template["fee"]}
            rolls = targets[slot]
            add_resists(spec, rolls)
            if slot == "belt":
                spec["must"]["life"] = max(65, item["life"])
                spec["charms"] = max(2, item.get("charms", 0))
            else:
                spec["must"]["castSpeed"] = max(18, item["cast"] - 2)
            search = mapping_search(spec)
            after = {k: stats[k] - item["resists"][k] + rolls[k] for k in ELEMENTS}
            gain = sum(min(TARGET, after[k]) - min(TARGET, stats[k]) for k in ELEMENTS[:3])
            goal = {"asks": search["asks"], "query": requirements(search["query"], level),
                    "rolls": rolls, "after": after, "gain": gain}
            options.append({"slot": slot, "title": LABEL[slot], "icon": template["icon"],
                            "base": item["base"], "removed": item["resists"], "mapping": True,
                            "goal": goal, "wide": replacement(item, stats, level, True)})
        return options

    return candidate([cold]) or candidate([belt]) or candidate([belt, cold])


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


def trade_options(model, level, route, empty_jewels, mapping=False):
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
    if mapping:
        templates = {s["slot"]: s for s in route["mapping"]}
        picks = mapping_replacements(model, level, templates)
        if empty_jewels:
            jewel = templates["jewel"]
            basic = jewel["alternative"]
            picks.insert(0, {"slot": "jewel", "title": jewel["title"], "icon": jewel["icon"],
                             "base": None, "removed": None, "mapping": True,
                             "goal": {"asks": jewel["asks"], "query": requirements(jewel["query"], level), "gain": 0},
                             "wide": {"asks": basic["asks"], "query": requirements(basic["query"], level), "gain": 0}})
        selected = {i["slot"] for i in picks}
        return picks + [i for i in options if i["slot"] not in selected]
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
    # A snapshot shows maximum life, not current life. Do not send a full-life
    # character down the Final Barrage branch or assume two active curses.
    excluded = {"52191", "19044"}
    if not any(i.get("unique") == "Coward's Legacy" for i in model["items"]):
        excluded.add("2999")
    skills = model.get("skills", [])
    gems = {s["name"] for s in skills} | {g["name"] for s in skills for g in s["supports"]}
    if not {"Temporal Chains", "Despair"} <= gems or "59" in model["nodes"]:
        excluded.add("47759")
    if not any(i["slot"] == "off" and i["base"].endswith("Focus") for i in model["items"]):
        excluded.add("11838")
    if model["metrics"]["chaos"] >= TARGET:
        excluded.update(("7706", "4931"))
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
    if "33093" in candidates and "63074" in own and len(paths["33093"]) <= 3:
        nearest = "33093"  # speed after Dark Entries, without assuming free points
    elif "51169" in candidates and "62230" in own and len(paths["51169"]) <= 4:
        nearest = "51169"  # compensate Patient Barrier before a second recharge wheel
    elif "4931" in candidates and "51169" in own and len(paths["4931"]) <= 5:
        nearest = "4931"
    return notes[nearest], paths[nearest]


def spare_intelligence(model, tree, path):
    """Only point out a terminal +Int branch on this weapon set. Never take
    a connector, a quest reward, an unidentified attribute or the new path."""
    stats = model["metrics"]
    if not path or path[-1] != "33093" or not stats.get("int") or not stats.get("reqInt"):
        return []
    own = set(model["nodes"]) & tree["nodes"].keys()
    # Do not undo the approach to Final Barrage even if it is still unfinished.
    own_branch = own - {"47168", "50104", "44495", "23382"}
    candidates = {n for n in model.get("weaponInt", []) if n in own_branch and
                  tree["nodes"][n][2] == tree["kinds"]["attribute"]}
    # Leave room for level 18, one more support and integer rounding. The
    # actual total can also depend on equipment. Confirm it in the game.
    if not candidates or stats["int"] - 6 * len(path) < max(137, stats["reqInt"]) + 5:
        return []
    graph = defaultdict(set)
    for a, b, *_ in tree["edges"]:
        graph[a].add(b)
        graph[b].add(a)
    for end in sorted(candidates):
        cursor, removed = end, []
        while cursor in candidates and len(removed) < len(path):
            attached = (graph[cursor] & own) - set(removed)
            if len(attached) != 1 or cursor in graph[path[0]]:
                break
            removed.append(cursor)
            cursor = next(iter(attached))
        if len(removed) == len(path):
            return removed
    return []


def milestones(model, level, dashboard, tree):
    """Only mark observable facts as done. Equipped skills are not proof of use."""
    stats = model["metrics"]
    skills = {s["name"]: s for s in model["skills"]}
    gems = set(skills) | {g["name"] for s in skills.values() for g in s["supports"]}
    steps, done, supplies = [], [], Counter()
    route, guide = dashboard["route"], dashboard["guide"]
    ed = skills.get("Essence Drain")
    ct = skills.get("Contagion")
    mapping = bool(route.get("mapping") and level >= 72 and ed and ed["level"] >= 16 and ct)
    nodes = set(model["nodes"])
    low_life_setup = bool({"2999", "55048"} & nodes) or any(
        i.get("unique") == "Coward's Legacy" for i in model["items"])
    sockets = {n for n in nodes if n in tree["nodes"] and tree["nodes"][n][2] == tree["kinds"]["jewel"]}
    if "17788" in nodes:
        sockets.add("17788")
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
             ("Busca 4 % de velocidad y dos mejoras entre daño de caos, daño de hechizos y escudo máximo. "
              "Pon la mejor joya básica no única en Filacteria cristalina (Crystalline Phylactery) si la tienes."
              if mapping else "La exportación muestra un engarce asignado y vacío. Busca escudo y daño de caos o hechizos."),
             "?vista=comercio#comprar" if mapping else "?vista=comercio#jewel", slot="jewel")
    if sockets & filled:
        done.append(f"Joyas engarzadas en el árbol · {len(sockets & filled)}")
    if "Contagion" in skills and {"Unleash", "Chaotic Freeze"} <= {g["name"] for g in skills["Contagion"]["supports"]}:
        done.append("Contagio (Contagion) con Descarga (Unleash) y Congelamiento caótico (Chaotic Freeze)")
    if ed and len(ed["supports"]) >= 5:
        done.append("Cinco asistencias en Drenar esencia (Essence Drain)")
    elif ed and level >= 65:
        step("chaos-mastery", "Revisa las asistencias de Drenar esencia (Essence Drain)",
             f"Hay {len(ed['supports'])} en la foto. Comprueba si queda un hueco libre antes de gastar un orbe. "
             "La exportación no confirma cuántos huecos están abiertos.", "#gemas")
    chains = next((g for g in skills.get("Blasphemy", {}).get("supports", [])
                   if g["name"] == "Temporal Chains"), None)
    if mapping and level >= 78 and chains and chains.get("level", 18) < 18:
        step("temporal-chains", "Comprueba Cadenas temporales (Temporal Chains)",
             f"Nivel base {chains['level']} en Blasfemia (Blasphemy). Con nivel efectivo 16 el límite es 76 "
             "y con 17 es 78 según PoE2DB. Para T12+ apunta a 18 o más. Comprueba el nivel con el equipo "
             "y el icono de maldición antes de la primera baja. El +5 a hechizos de caos no sube esta gema.",
             "#gemas")
    if {"Despair", "Temporal Chains"} <= gems and not {"47759", "59"} & nodes:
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
        refund = spare_intelligence(model, tree, path)
        advice = (f"Si te faltan puntos, revisa la rama final del set activo con +{5 * len(refund)} "
                  "de Inteligencia. Abajo puedes localizar los nodos en orden. Comprueba los requisitos, "
                  "el maná y el Oro del reembolso antes de confirmar." if refund else
                  "Distancia estimada en el árbol 1.0 de GGG. Comprueba los puntos disponibles.")
        if path == ["33093"] and "55149" in nodes:
            refund = []
            advice = ("Usa primero un punto libre. Solo si te urge, cambia Caos puro (Pure Chaos) en el "
                      "mismo conjunto. Conservas el daño degenerativo pero pierdes daño de impacto de la efigie. "
                      "Comprueba el coste en Oro antes de confirmar.")
        step("chaos-attunement", f"{notable['nameEs']} ({notable['nameEn']})",
             f"A {distance} por la ruta de la guía desde tus pasivas. {notable['why']} {advice}",
             "#pasiva-" + notable["id"], path=path, refund=refund)
    next_asc = None
    for asc in guide["ascendancy"]["steps"]:
        if asc["nodeId"] in nodes:
            done.append(f"{asc['nameEs']} ({asc['nameEn']})")
        elif not next_asc:
            next_asc = asc
    if next_asc and next_asc["nodeId"] == "23352" and "58932" in nodes:
        done.append("Potenciación sobrenatural (Eldritch Empowerment) como cuarta elección")
        next_asc = None
    allotted = nodes.intersection(tree.get("ascendancy", {}).get("nodes", {})) - {"23710"}
    if next_asc and len(allotted) < 8:
        label = f"{next_asc['nameEs']} ({next_asc['nameEn']})"
        step("lich", "Ascendencia · " + label, next_asc["when"] + ". " + next_asc["effect"] +
             " La foto muestra los puntos asignados, sin confirmar las pruebas completadas.", "#ascendencia")
    if "Soul Extraction" in gems:
        done.append("Extracción de almas (Soul Extraction) equipada")
    eligible = [i for i in model["items"] if i["slot"] in ARMOUR and not i.get("corrupted") and not i.get("sanctified")]
    openings = sum(max(0, item["sockets"] - len(item["runes"])) for item in eligible)
    if openings and gaps["cold"]:
        n = min(openings, math.ceil(gaps["cold"] / 18))
        supplies["greater-glacial-rune"] = n
        step("greater-glacial-rune", "Revisa los huecos de armadura",
             "La Runa glacial mayor (Greater Glacial Rune) da un 18 % al frío según PoE2DB. "
             "Confirma que el hueco sigue vacío antes de usarla.", "#equipo", supply="greater-glacial-rune")
    # Swapping an Iron Rune for a resistance rune is far cheaper than a new piece.
    runes = {"fire": "desert", "cold": "glacial", "lightning": "storm"}
    wanted = [k for k in runes if gaps[k]]
    iron = [i for i in model["items"] if i["slot"] in ARMOUR and not i.get("sanctified")
            and any(r.endswith("Iron Rune") for r in i["runes"])]
    if wanted and iron:
        slots = {"helmet": "el casco", "chest": "la pechera", "gloves": "los guantes", "boots": "las botas"}
        where = ", ".join(f"{slots.get(i['slot'], i['slot'])} ({sum(r.endswith('Iron Rune') for r in i['runes'])})"
                          for i in iron)
        step(f"greater-{runes[wanted[0]]}-rune", "Cubre resistencias cambiando runas",
             "Te faltan " + " y ".join(f"{gaps[k]:g} de {RES[k]}" for k in wanted) + ". Cada runa mayor desértica "
             "(Desert, fuego), glacial (Glacial, frío) o de tormenta (Storm, rayo) da un 18 % en armadura según "
             f"PoE2DB. Tienes Runas de hierro (Iron Rune) en {where}. Al cambiarlas pierdes algo de escudo. "
             + ("En una pieza corrupta, comprueba antes que el juego deja sustituirla. "
                if any(i.get("corrupted") for i in iron) else "") + "Pruébalo antes de comprar otra pieza.",
             "#equipo")
    if mapping:
        assists = {s["name"] for s in ct["supports"]}
        if {"Magnified Area II", "Unleash"} - assists:
            step("contagion", "Revisa la propagación de Contagio (Contagion)",
                 "Conserva Área magnificada II (Magnified Area II) y Descarga (Unleash). "
                 "Después añade velocidad si hay hueco.", "#gemas")
        elif not assists.intersection({"Rapid Casting I", "Rapid Casting II"}) and len(assists) < 5:
            supplies["uncut-support-gem-4"] = 1
            step("rapid-casting-ii", "Acelera Contagio (Contagion)",
                 "Lanzamiento rápido II (Rapid Casting II) aporta un 20 % de velocidad aumentada. "
                 "Si ya lo tienes, reutilízalo. Comprueba los huecos antes de pagar por uno más.",
                 "?vista=comercio#comprar", supply="uncut-support-gem-4")
        elif "Rapid Casting II" in assists:
            done.append("Lanzamiento rápido II (Rapid Casting II) en Contagio (Contagion)")
        weapon = next((i for i in model["items"] if i["slot"] == "main"), None)
        if (weapon and weapon["base"].endswith("Staff") and weapon["spells"] >= 4
                and weapon.get("corrupted") is False and not weapon.get("sanctified")):
            stones = weapon["runes"]
            replaceable = max(0, weapon["sockets"] - len(stones)) + stones.count("Iron Rune")
            if WISDOM in stones:
                done.append("Runa de sabiduría de Assandra, la bruja herbolaria (" + WISDOM + ")")
            elif replaceable:
                supplies[WISDOM_ID] = 1
                replaceable -= 1
                step("staff", "Gana un nivel de hechizos en el báculo (Staff)",
                     "Usa una Runa de sabiduría de Assandra, la bruja herbolaria (" + WISDOM + "). "
                     "Elige un hueco libre o sustituye una Runa de hierro (Iron Rune) normal. "
                     "Revisa el coste de maná y la vista previa antes de confirmar.",
                     "?vista=comercio#comprar", supply=WISDOM_ID)
            if replaceable and (WISDOM in stones or WISDOM_ID in supplies):
                supplies["greater-iron-rune"] = 1
        amulet = next((i for i in model["items"] if i["slot"] == "amulet"), None)
        if (amulet and not low_life_setup and amulet["spells"] >= 2 and "28431" in nodes and "44293" not in nodes
                and amulet.get("corrupted") is False and not amulet.get("sanctified")
                and not any("Allocates " in line for line in amulet["mods"])):
            supplies.update({"liquid-paranoia": 2, "diluted-liquid-greed": 1})
            step("amulet", "Opcional · Barrera aceleradora (Hastening Barrier)",
                 "Solo si conservas el amuleto y sueles estar con la vida llena. Suma un 5 % de velocidad "
                 "y otro 10 % con la vida llena. Con vida baja (Low Life) deja la unción para más adelante.",
                 "?vista=comercio#comprar")
    reserve = set(supplies)
    if mapping and "uncut-support-gem-4" in supplies:
        reserve.add("greater-jewellers-orb")
    if mapping and level < 78 and ed["level"] == 17:
        reserve.add("uncut-skill-gem-18")
    if ed and len(ed["supports"]) < 5:
        reserve.update(("uncut-support-gem-5", "perfect-jewellers-orb"))
    for k, rune in (("cold", "glacial"), ("fire", "desert"), ("lightning", "storm")):
        if gaps[k]:
            reserve.add(f"greater-{rune}-rune")
    return {"steps": steps, "done": done, "supplies": dict(supplies), "reserve": sorted(reserve),
            "free": free, "gaps": gaps, "mapping": mapping}


def make_plan(model, level, dashboard, tree, previous):
    progress = milestones(model, level, dashboard, tree)
    mapping = progress.pop("mapping")
    buys = trade_options(model, level, dashboard["route"], progress.pop("free"), mapping)
    if mapping:
        parts = [b for b in buys if b.get("mapping") and b["removed"]]
        after = {k: model["metrics"][k] + sum(b["goal"]["rolls"][k] - b["removed"][k] for b in parts)
                 for k in ELEMENTS} if parts else None
        progress["mapping"] = {"after": after}
        steps = progress["steps"]
        if parts:
            title = "Cierra las resistencias " + ("con dos piezas" if len(parts) == 2 else "con una pieza")
            steps.append({"icon": parts[0]["icon"], "title": title,
                          "note": " + ".join(b["title"] for b in parts) +
                                  ". Comprueba en el juego los valores sin viales y los requisitos antes de gastar.",
                          "link": "?vista=comercio#comprar"})

        def priority(s):
            if s["icon"] == "temporal-chains":
                return -2
            if level >= 80 and s["link"] == "#ascendencia" and "17788" in model["nodes"]:
                return -1
            if s["link"] in ("#pasiva-33093", "#pasiva-51169") or s["icon"] == "contagion":
                return 0
            if s["icon"] in ("uncut-skill-gem-17", "rapid-casting-ii"):
                return 1
            if s.get("supply") == WISDOM_ID or s.get("slot") == "jewel" or s["title"].endswith("cambiando runas"):
                return 2
            return 3 if s["link"] == "?vista=comercio#comprar" else 4
        steps.sort(key=priority)
    sales = [resale(entry["item"], True) for entry in previous]
    if buys and buys[0]["slot"] != "jewel":
        candidate = next(i for i in model["items"] if i["slot"] == buys[0]["slot"])
        sales.append(resale(candidate, False))
    return {**progress, "buys": buys, "sales": [s for s in sales if s]}


def currency_queries(option, variant="goal"):
    """Same minima, level and fee in each currency, one turn per search."""
    if not option.get("mapping") or (variant == "wide" and option["slot"] != "jewel"):
        return
    query = option[variant]["query"]
    filters = query["filters"]
    trade = filters["trade_filters"]["filters"]
    for unit in UNITS:
        limits = {**trade, "price": {"option": unit}}
        yield unit, {**query, "filters": {**filters, "trade_filters": {"filters": limits}}}


def targets(plan):
    """Limit background searches. Prioritise the first upgrades and any displaced piece."""
    buys, sales = plan["buys"], plan["sales"]
    for option in buys[:3]:
        yield option["goal"]
    for option in buys:
        for _, query in currency_queries(option):
            yield {"query": query}
    for option in buys:
        if option.get("mapping") and option["slot"] == "jewel":
            yield option["wide"]
            for _, query in currency_queries(option, "wide"):
                yield {"query": query}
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
    def price(query):
        sample = quotes.get(signature(query))
        return sample if fresh(sample, now) else None

    def attach(entry):
        return {**entry, "quote": price(entry["query"])}

    def offer(buy):
        result = dict(buy)
        for variant in ("goal", "wide"):
            result[variant] = attach(buy[variant])
            quotes = {unit: price(q) for unit, q in currency_queries(buy, variant)}
            if quotes:
                result[variant]["byCurrency"] = quotes
        return result

    return {**plan, "sales": [attach(sale) for sale in plan["sales"]], "buys": [offer(b) for b in plan["buys"]]}

