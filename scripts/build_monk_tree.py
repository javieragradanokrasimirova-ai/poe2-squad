"""Build web/public/data/monk-tree-1.0.json: the endgame route of the Martial Artist
Monk (Shattering Palm + Eventide Petals) checked against GGG's official 1.0 export.

The route itself (allocation order per stage, ascendancy and Chaos Inoculation
variant) is fixed below. This script only proves it against the export and writes
what the web needs: names and stats with the Monk's class overrides applied, the
order of every new point, the Monk1 ascendancy layout and the checks it passed.

Checks (the script stops with an error if any fails):
- every node exists in the export, is a main-tree node and is not a mastery;
- every point is adjacent to a point already allocated (from the Monk start),
  so the order can be followed in the game one click at a time;
- no other class start is crossed;
- the cumulative points of a stage fit in ``level - 1 + quest points``;
- the eight ascendancy points belong to Monk1 and connect from its start.

Positions, edges and icons of the main tree are not repeated: the web reuses
web/public/data/tree-1.0.json (same export, same ref).

Usage:
    python scripts/build_monk_tree.py [--export path/to/data.json] [--out path]
"""

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUT_JSON = ROOT / "web" / "public" / "data" / "monk-tree-1.0.json"
EXPORT_REF = "73854d1d"  # same commit as build_tree_data.py (tag 1.0.0)
RAW = f"https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/{EXPORT_REF}"
USER_AGENT = "PoE2-Squad/1.0 (personal non-commercial dashboard)"

CLASS = "Monk"
MONK_START = "44683"
ASCENDANCY = "Monk1"  # Martial Artist
ASCENDANCY_START = "11495"

# (id, level, quest points assumed, label, allocation order of the NEW points).
# 24 quest points after the campaign (ladder: nodes = level - 1 + 24 + start);
# 16 at level 55 is an estimate. Weapon-set points are not used.
STAGES = (
    ("n55", 55, 16, "Nivel 55 · transición a palma", (
        "10364 42857 20024 44223 49220 21336 62984 15975 48198 14725 34233 4157 34168 40068 32683 55088 "
        "61196 56045 11604 17088 7054 21142 55829 1420 38676 27910 53938 36931 42750 37691 56453 16387 "
        "51741 57821 31765 722 15775 11598 44516 2113 4536 37514 50635 25971 15343 60239 49356 26034 "
        "42805 56838 34324 62841 53941 53960 30555 4203 42736 60685 2254 29408 31888 34300")),
    ("n65", 65, 24, "Nivel 65 · primeros mapas y cargas de poder", (
        "58329 56360 64643 27176 32442 2361 34316 24647 43691 21746 32701 43877 47895 56493 36231 3336 "
        "30615 65204")),
    ("n80", 80, 24, "Nivel 80 · mapas medios", (
        "59538 47976 14446 50121 22713 19722 4959 18314 58593 33463 31286 1599 35173 41811 44891 20909 "
        "55835")),
    ("n95", 95, 24, "Nivel 95 · final", (
        "16705 42379 3463 4328 44628 20820 40166 26598 14658 12253 41017 45012 64462 53150 35696 24070 "
        "58397 2334 65091 51707")),
)
# Chaos Inoculation: optional, two more points, only when the criteria in the web are met.
CHAOS_INOCULATION = ("61403", "56349")
# Ascendancy, eight points in order: Hollow Focus, Stonefist, Hollow Resonance, Runic Meridians.
ASCENDANCY_ORDER = ("34081", "19370", "52295", "39595", "57449", "17356", "20437", "39552")

KIND = {"small": 0, "notable": 1, "keystone": 2, "jewel": 3, "mastery": 4, "start": 5, "attribute": 6, "ascStart": 7}
TAG = re.compile(r"\[([^|\]]*\|)?([^\]]*)\]")


def clean(text):
    return TAG.sub(r"\2", text).replace("<underline>{", "").replace("}", "")


def fetch(name):
    request = Request(f"{RAW}/{name}", headers={"User-Agent": USER_AGENT})
    with urlopen(request, timeout=60) as response:
        return response.read()


def kind_of(node):
    if "classStartIndex" in node:
        return KIND["start"]
    if node.get("isAscendancyStart"):
        return KIND["ascStart"]
    if node.get("isKeystone"):
        return KIND["keystone"]
    if node.get("isJewelSocket"):
        return KIND["jewel"]
    if node.get("isMastery"):
        return KIND["mastery"]
    if node.get("isNotable"):
        return KIND["notable"]
    if node.get("isGenericAttribute"):
        return KIND["attribute"]
    return KIND["small"]


def monk_nodes(data):
    """Original graph and ids, with the Monk's names, stats and art where it overrides them."""
    monk = next(c for c in data["classes"] if c["name"] == CLASS)
    nodes = data["nodes"].copy()
    for node_id, override_id in monk.get("overridePairs", {}).items():
        override = data["skillOverrides"][str(override_id)]
        nodes[node_id] = {**nodes[node_id], **{k: override[k] for k in ("name", "stats", "icon") if k in override}}
    return nodes


def neighbours(nodes, node_id):
    node = nodes[node_id]
    return {n for n in node.get("out", []) + node.get("in", []) if n in nodes}


class RouteError(RuntimeError):
    pass


def check_order(nodes, start, order, allocated, starts, ascendancy=None):
    """Every point touches one already allocated, in the given order."""
    for index, node_id in enumerate(order):
        if node_id not in nodes:
            raise RouteError(f"{node_id} no existe en la exportación")
        node = nodes[node_id]
        if node_id in allocated:
            raise RouteError(f"{node_id} ({node.get('name')}) aparece dos veces")
        if node.get("isMastery"):
            raise RouteError(f"{node_id} es una maestría")
        if ascendancy is None and node.get("ascendancyId"):
            raise RouteError(f"{node_id} es de una ascendencia")
        if ascendancy is not None and node.get("ascendancyId") != ascendancy:
            raise RouteError(f"{node_id} no es de {ascendancy}")
        if node_id in starts and node_id != start:
            raise RouteError(f"{node_id} es el inicio de otra clase")
        if not neighbours(nodes, node_id) & allocated:
            raise RouteError(f"punto {index + 1}: {node_id} ({node.get('name')}) no conecta con lo asignado")
        allocated.add(node_id)
    return allocated


def info(node):
    return [kind_of(node), node.get("name", ""), [clean(s) for s in node.get("stats", [])]]


def build(data):
    nodes = monk_nodes(data)
    starts = {i for i, n in nodes.items() if "classStartIndex" in n}
    if MONK_START not in starts:
        raise RouteError("el inicio del Monje ya no es un inicio de clase")

    allocated, stages, used = {MONK_START}, [], 0
    for stage_id, level, quest, label, order_text in STAGES:
        order = order_text.split()
        check_order(nodes, MONK_START, order, allocated, starts)
        used += len(order)
        budget = level - 1 + quest
        if used > budget:
            raise RouteError(f"{stage_id}: {used} puntos superan el presupuesto de {budget}")
        stages.append({"id": stage_id, "level": level, "label": label, "questPoints": quest,
                       "budget": budget, "points": used, "nodes": order})

    # Chaos Inoculation: the first stage after which both points connect.
    ci_after, cumulative = None, {MONK_START}
    for stage in stages:
        cumulative |= set(stage["nodes"])
        try:
            check_order(nodes, MONK_START, list(CHAOS_INOCULATION), set(cumulative), starts)
        except RouteError:
            continue
        ci_after = stage["id"]
        break
    if ci_after is None or not nodes[CHAOS_INOCULATION[-1]].get("isKeystone"):
        raise RouteError("Chaos Inoculation no conecta con la ruta")

    asc_all = {i: n for i, n in nodes.items() if n.get("ascendancyId") == ASCENDANCY and "x" in n}
    if ASCENDANCY_START not in asc_all or not asc_all[ASCENDANCY_START].get("isAscendancyStart"):
        raise RouteError("inicio de ascendencia incorrecto")
    check_order(nodes, ASCENDANCY_START, list(ASCENDANCY_ORDER), {ASCENDANCY_START}, starts, ASCENDANCY)

    arcs = {}
    for node_id, node in asc_all.items():
        for conn in node.get("connections", []):
            if conn.get("orbit"):
                arcs[(node_id, conn["to"])] = (round(conn["orbitX"], 1), round(conn["orbitY"], 1))
    edges, seen = [], set()
    for node_id in sorted(asc_all):
        for other in sorted(neighbours(nodes, node_id)):
            if other not in asc_all or (other, node_id) in seen:
                continue
            seen.add((node_id, other))
            arc = arcs.get((node_id, other)) or arcs.get((other, node_id))
            edges.append([node_id, other, *arc] if arc else [node_id, other])

    route_ids = [i for s in stages for i in s["nodes"]] + list(CHAOS_INOCULATION)
    asc_nodes = {i: [round(n["x"]), round(n["y"]), *info(n)[:1], -1, *info(n)[1:]] for i, n in asc_all.items()}
    return {
        "version": "1.0.0",
        "source": f"https://github.com/grindinggear/poe2-skilltree-export/tree/{EXPORT_REF}",
        "class": CLASS,
        "start": MONK_START,
        "stages": stages,
        "chaosInoculation": {"nodes": list(CHAOS_INOCULATION), "after": ci_after},
        "info": {i: info(nodes[i]) for i in route_ids},
        "ascendancy": {
            "id": ASCENDANCY,
            "name": nodes[ASCENDANCY_START].get("name", ""),
            "start": ASCENDANCY_START,
            "order": list(ASCENDANCY_ORDER),
            "nodes": asc_nodes,
            "edges": edges,
        },
        "checks": [
            "Cada punto conecta con uno ya asignado desde el inicio del Monje (44683), en el orden indicado.",
            "Ningún punto pasa por el inicio de otra clase ni por maestrías.",
            "Puntos acumulados de cada etapa dentro de nivel - 1 + puntos de misión.",
            "Los ocho puntos de ascendencia son de Monk1 y conectan desde su inicio (11495).",
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--export", type=Path, help="data.json local del export 1.0.0")
    parser.add_argument("--out", type=Path, default=OUT_JSON)
    args = parser.parse_args()

    data = json.loads(args.export.read_bytes() if args.export else fetch("data.json"))
    try:
        payload = build(data)
    except RouteError as error:
        print(f"Ruta del Monje no válida: {error}", file=sys.stderr)
        return 1
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for stage in payload["stages"]:
        print(f"{stage['id']} nivel {stage['level']}: {stage['points']}/{stage['budget']} puntos (+{len(stage['nodes'])})")
    print(f"Inoculación al caos tras {payload['chaosInoculation']['after']} · ascendencia {len(ASCENDANCY_ORDER)} puntos")
    print(f"{args.out} · {len(payload['info'])} nodos de ruta · {len(payload['ascendancy']['nodes'])} de ascendencia")
    return 0


if __name__ == "__main__":
    sys.exit(main())
