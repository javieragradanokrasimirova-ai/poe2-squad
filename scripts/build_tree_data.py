"""Build the compact 1.0 passive tree + Lich route consumed by the web.

Reads GGG's official export (grindinggear/poe2-skilltree-export, tag 1.0.0),
computes the recommended route for the Essence Drain / Contagion Lich and
writes ``web/public/data/tree-1.0.json`` plus the icon sprite.

Usage:
    python scripts/build_tree_data.py [--export path/to/data.json] [--iterations 1500]
"""

import argparse
import json
import math
import random
import re
import sys
from collections import deque
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUT_JSON = ROOT / "web" / "public" / "data" / "tree-1.0.json"
OUT_ASSETS = ROOT / "web" / "public" / "tree"
EXPORT_REF = "73854d1d"  # commit tagged 1.0.0 ("1.0.0 preview", 2026-12-11)
RAW = f"https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/{EXPORT_REF}"
USER_AGENT = "PoE2-Squad/1.0 (personal non-commercial dashboard)"

WITCH_START = "54447"
ASCENDANCY = "Witch3"  # Lich

# Route stages: notable targets in priority order. Numeric strings are node ids.
STAGES = (
    ("s1", "Actos 1–2", "Nivel 1–29",
     ("Raw Destruction", "Spiral into Insanity", "Entropy", "Lingering Horror", "Practiced Signs")),
    ("s2", "Actos 3–4", "Nivel 30–49",
     ("Pure Energy", "Potent Incantation", "Heavy Buffer", "Void", "Melding", "Dampening Shield")),
    ("s3", "Actos 5–6", "Nivel 50–64",
     ("Insightfulness", "Dark Entries", "Wither Away")),
    ("s4", "Mapas · limpieza", "Nivel 65–79",
     ("Enhanced Barrier", "Effervescent", "47055", "Illuminated Crown", "Patient Barrier",
      "Soul Bloom", "Zone of Control", "Whispers of Doom")),
    ("s5", "Mapas · vida baja", "Nivel 80–95+",
     ("Final Barrage", "Turn the Clock Forward", "Dependable Ward", "Efficient Casting")),
)
# Keep useful stat paths when two connectors tie or a bare attribute would
# shortcut the spell/chaos nodes. These waypoints are not extra notables.
VIA = {
    "Raw Destruction": "18407",   # attribute start
    "Entropy": "22314",           # Witch spell damage override
    "Lingering Horror": "60230",  # continue through the damage arc
    "Heavy Buffer": "7424",       # ES next to Illuminated Crown
    "Dampening Shield": "517",    # threshold from the central path
    "Patient Barrier": "50816",   # Intelligence from the Dark Entries fork
}
# Ascendancy order (8 points): node ids in allocation order.
ASCENDANCY_ROUTE = (
    ("a1", "Prueba 1 · Acto 2", ("33141", "33570")),          # Life → Soulless Form
    ("a2", "Prueba 2 · Acto 3", ("36696", "28431")),          # Life → Eternal Life
    ("a3", "Prueba 3 · Inicio de mapas", ("58751", "17788")), # ES → Crystalline Phylactery
    ("a4", "Prueba 4 · Mapas", ("62797", "23352")),           # Curse Area → Rupture the Soul
)
ASCENDANCY_BOSS = ("39241", "58932")  # replaces a4 only, never a fifth trial

KIND = {"small": 0, "notable": 1, "keystone": 2, "jewel": 3, "mastery": 4, "start": 5, "attribute": 6, "ascStart": 7}
TAG = re.compile(r"\[([^|\]]*\|)?([^\]]*)\]")


def clean(text):
    return TAG.sub(r"\2", text).replace("<underline>{", "").replace("}", "")


def fetch(name):
    request = Request(f"{RAW}/{name}", headers={"User-Agent": USER_AGENT})
    with urlopen(request, timeout=60) as response:
        return response.read()


def witch_nodes(data):
    """Keep the original graph and allocation IDs, but show the Witch's stats and art."""
    witch = next(c for c in data["classes"] if c["name"] == "Witch")
    nodes = data["nodes"].copy()
    for node_id, override_id in witch["overridePairs"].items():
        override = data["skillOverrides"][str(override_id)]
        nodes[node_id] = {**nodes[node_id], **{k: override[k] for k in ("name", "stats", "icon")}}
    return nodes


def kind_of(node_id, node):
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


class Planner:
    def __init__(self, nodes):
        self.nodes = nodes
        self.starts = {i for i, n in nodes.items() if "classStartIndex" in n}
        self.by_name = {}
        for i, n in nodes.items():
            if n.get("name") and not n.get("ascendancyId"):
                self.by_name.setdefault(n["name"], []).append(i)
        self.adj = {}
        for i, n in nodes.items():
            if not self.walkable(i):
                continue
            for j in n.get("out", []) + n.get("in", []):
                if j in nodes and self.walkable(j):
                    self.adj.setdefault(i, set()).add(j)
                    self.adj.setdefault(j, set()).add(i)

    def walkable(self, node_id):
        node = self.nodes[node_id]
        return node_id != "root" and not node.get("ascendancyId") and not node.get("isMastery")

    def resolve(self, target):
        return target if target in self.nodes else self.by_name[target][0]

    def path(self, alloc, target, allowed=None):
        prev = {a: None for a in alloc}
        queue = deque(sorted(alloc))
        while queue:
            current = queue.popleft()
            if current == target:
                break
            for nxt in sorted(self.adj.get(current, ())):
                if nxt in prev or (allowed is not None and nxt not in allowed):
                    continue
                node = self.nodes[nxt]
                if nxt != target and (nxt in self.starts or node.get("isKeystone") or node.get("isJewelSocket")):
                    continue
                prev[nxt] = current
                queue.append(nxt)
        if target not in prev:
            raise RuntimeError(f"Sin ruta hacia {target}")
        steps, current = [], target
        while current not in alloc:
            steps.append(current)
            current = prev[current]
        return steps[::-1]

    def allocate(self, targets, allowed=None):
        alloc = {WITCH_START}
        for target in targets:
            alloc |= set(self.path(alloc, self.resolve(target), allowed))
        return alloc


def build_route(planner, iterations):
    targets = [node for stage in STAGES for t in stage[3] for node in (VIA.get(t), t) if node]
    rng = random.Random(7)
    best = None
    for index in range(iterations):
        order = targets[:] if index == 0 else rng.sample(targets, len(targets))
        alloc = planner.allocate(order)
        if best is None or len(alloc) < len(best):
            best = alloc
    alloc, stages = {WITCH_START}, []
    for stage_id, label, levels, stage_targets in STAGES:
        added = []
        for target in stage_targets:
            steps = planner.path(alloc, planner.resolve(target), best)
            alloc |= set(steps)
            added += steps
        stages.append({
            "id": stage_id, "label": label, "levels": levels,
            "targets": [planner.resolve(t) for t in stage_targets],
            "nodes": added, "points": len(alloc) - 1,
        })
    assert alloc == best
    return stages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", type=Path, help="data.json local del export 1.0.0")
    parser.add_argument("--iterations", type=int, default=1500)
    args = parser.parse_args()

    raw = args.export.read_bytes() if args.export else fetch("data.json")
    data = json.loads(raw)
    nodes = witch_nodes(data)
    sprite = json.loads(fetch("assets/skills.json"))

    planner = Planner(nodes)
    stages = build_route(planner, args.iterations)

    icon_keys, icon_index = [], {}
    frames = sprite["frames"]

    def icon_for(node, kind):
        prefix = "keystoneActive" if kind == KIND["keystone"] else "notableActive" if kind in (KIND["notable"], KIND["jewel"]) else "normalActive"
        key = f"{prefix}:{node.get('icon')}"
        if key not in frames:
            for alt in ("notableActive", "normalActive", "keystoneActive"):
                if f"{alt}:{node.get('icon')}" in frames:
                    key = f"{alt}:{node.get('icon')}"
                    break
            else:
                return -1
        if key not in icon_index:
            icon_index[key] = len(icon_keys)
            frame = frames[key]["frame"]
            icon_keys.append([frame["x"], frame["y"], frame["w"], frame["h"]])
        return icon_index[key]

    out_nodes, ids = {}, []
    asc_nodes = {}
    for node_id, node in nodes.items():
        if node_id == "root" or "x" not in node:
            continue
        kind = kind_of(node_id, node)
        entry = [round(node["x"]), round(node["y"]), kind, icon_for(node, kind), node.get("name", ""),
                 [clean(s) for s in node.get("stats", [])]]
        if node.get("ascendancyId") == ASCENDANCY:
            asc_nodes[node_id] = entry
        elif not node.get("ascendancyId"):
            out_nodes[node_id] = entry
            ids.append(node_id)

    arcs = {}
    for node_id, node in nodes.items():
        for conn in node.get("connections", []):
            if conn.get("orbit"):
                arcs[(node_id, conn["to"])] = (round(conn["orbitX"], 1), round(conn["orbitY"], 1))

    def edges_for(pool):
        edges, seen = [], set()
        for node_id in sorted(pool):
            node = nodes[node_id]
            for other in node.get("out", []) + node.get("in", []):
                if other not in pool or (other, node_id) in seen or (node_id, other) in seen:
                    continue
                if nodes[other].get("isMastery") or node.get("isMastery"):
                    continue
                if "classStartIndex" in node and "classStartIndex" in nodes[other]:
                    continue
                seen.add((node_id, other))
                arc = arcs.get((node_id, other)) or arcs.get((other, node_id))
                edges.append([node_id, other, *arc] if arc else [node_id, other])
        return edges

    payload = {
        "version": "1.0.0",
        "source": f"https://github.com/grindinggear/poe2-skilltree-export/tree/{EXPORT_REF}",
        "kinds": KIND,
        "sprite": {"image": "tree/skills.webp", "scale": float(sprite["meta"]["scale"]),
                   "w": sprite["meta"]["size"]["w"], "h": sprite["meta"]["size"]["h"], "frames": icon_keys},
        "start": WITCH_START,
        "nodes": out_nodes,
        "edges": edges_for(set(out_nodes)),
        "route": stages,
        "ascendancy": {
            "name": "Lich",
            "nodes": asc_nodes,
            "edges": edges_for(set(asc_nodes)),
            "route": [{"id": i, "label": label, "nodes": list(route)} for i, label, route in ASCENDANCY_ROUTE],
            "boss": list(ASCENDANCY_BOSS),
        },
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT_ASSETS.mkdir(parents=True, exist_ok=True)
    (OUT_ASSETS / "skills.webp").write_bytes(fetch("assets/skills.webp"))
    for stage in stages:
        print(f"{stage['id']} {stage['label']}: {stage['points']} puntos")
    print(f"{OUT_JSON.relative_to(ROOT).as_posix()} · {len(out_nodes)} nodos · {len(payload['edges'])} conexiones")
    return 0


if __name__ == "__main__":
    sys.exit(main())
