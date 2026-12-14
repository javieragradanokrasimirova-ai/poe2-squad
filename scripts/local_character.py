"""Read the personal PoB2 export offered by the character page, never its internal API."""
import base64
import hashlib
import json
import math
import re
import statistics
import subprocess
import time
import xml.etree.ElementTree as ET
import zlib
from datetime import UTC, datetime
from urllib.parse import quote

from collect_market import TARGET_LEAGUE

SLUG = "conquerorsofwraeclast"
BUILDS = f"https://poe.ninja/poe2/builds/{SLUG}"
LADDER = BUILDS + "?class=Lich&skills=Essence+Drain"
ELEMENTS = ("fire", "cold", "lightning", "chaos")
# Temporary effects, not permanent rolls. See https://poe2db.tw/sp/Sapphire_Charm
CHARMS = {"Sapphire": ("cold", 25), "Ruby": ("fire", 25), "Topaz": ("lightning", 25),
          "Amethyst": ("chaos", 18)}
SLOTS = {
    "Weapon 1": "main", "Weapon 2": "off", "Helmet": "helmet", "Gloves": "gloves",
    "Body Armour": "chest", "Belt": "belt", "Boots": "boots", "Amulet": "amulet",
    "Ring 1": "ring1", "Ring 2": "ring2", "Ring 3": "ring3", "Charm 1": "charm1",
    "Charm 2": "charm2", "Charm 3": "charm3", "Flask 1": "flask1", "Flask 2": "flask2",
}
STATS = {"es": "EnergyShield", "life": "Life", "ehp": "TotalEHP", "int": "Int",
         "str": "Str", "dex": "Dex", "reqInt": "ReqInt", "reqStr": "ReqStr", "reqDex": "ReqDex"}
MAX_CODE = 200_000
MAX_XML = 1_500_000


def iso(at):
    return datetime.fromtimestamp(at, UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def profile_config(directory):
    config = json.loads((directory / "perfil.json").read_text(encoding="utf-8-sig"))
    if config["leagueSlug"] != SLUG or config["tradeLeague"] != TARGET_LEAGUE:
        raise ValueError("league")
    parts = [config["poeNinjaAccount"], config["character"]]
    if any(not isinstance(s, str) or not re.fullmatch(r"[\w .'-]{1,100}", s) or s in (".", "..") for s in parts):
        raise ValueError("profile")
    # Keep snapshots separate even when someone switches profiles on the same PC.
    key = hashlib.sha256(json.dumps([SLUG, *parts]).encode()).hexdigest()[:20]
    return config, key


def view_page(reader, url):
    # No player identifiers in a command line, log or browser history. The reader
    # runs in a separate InPrivate WebView2, solely for the duration of this read.
    result = subprocess.run([str(reader)], input=(url + "\n").encode(), stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, timeout=50, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if result.returncode or not result.stdout:
        raise ValueError("viewer")
    data = json.loads(result.stdout)
    if not isinstance(data, dict) or data.get("error"):
        raise ValueError("page")
    return data


def character_page(reader, config):
    account, character = (quote(config[key], safe="") for key in ("poeNinjaAccount", "character"))
    page = view_page(reader, f"{BUILDS}/character/{account}/{character}")
    model = parse_export(page["code"])
    if model["level"] != page["level"]:
        raise ValueError("level")
    age = page["ageSeconds"]
    now = time.time()
    model.update(source="poe.ninja", checkedAt=iso(now),
                 snapshotAt=iso(now - age) if isinstance(age, int) and 0 <= age < 31536000 else None)
    return model


def read_ladder(reader, level):
    url = f"{LADDER}&min-level={level}&max-level={level}"
    page = view_page(reader, url)
    rows = [r for r in page["rows"] if len(r) == 4 and r[0] == level]
    if (len(rows) != len(page["rows"]) or (page["total"] and not rows)
            or not isinstance(page["total"], int) or len(rows) > min(page["total"], 100)):
        raise ValueError("cohort")
    # Rounded, visible numbers only. Keep aggregates, never a row or a player.
    summary = {"level": level, "count": len(rows), "total": page["total"], "source": url,
               "observedAt": iso(time.time())}
    for index, key in enumerate(("es", "ehp", "dps"), 1):
        values = [r[index] for r in rows if isinstance(r[index], int) and r[index] >= 0]
        summary[key] = {"median": statistics.median(values) if values else None, "count": len(values)}
    return summary


def export_xml(code):
    if not isinstance(code, str) or len(code) > MAX_CODE:
        raise ValueError("size")
    compact = "".join(code.split()).rstrip("=")
    data = base64.b64decode(compact + "=" * (-len(compact) % 4), altchars=b"-_", validate=True)
    decoder = zlib.decompressobj()
    raw = decoder.decompress(data, MAX_XML)
    if not decoder.eof or decoder.unused_data or b"<!" in raw or b"\0" in raw:
        raise ValueError("xml")
    try:
        root = ET.fromstring(raw.decode("utf-8-sig"))
    except ET.ParseError:
        raise ValueError("xml") from None
    if root.tag != "PathOfBuilding2":
        raise ValueError("game")
    return root


def selected(parent, tag):
    if parent is None:
        raise ValueError("missing set")
    current = parent.get("active" + tag, "1")
    for node in parent.findall(tag):
        if node.get("id", "1") == current:
            return node
    raise ValueError("missing selection")


def clean(text):
    return re.sub(r"\{[^}]*\}", "", text).strip()


def resistance_rolls(lines):
    rolls = dict.fromkeys(ELEMENTS, 0)
    uncertain = False
    for line in lines:
        if line.startswith("Bonded:") or "Resistance" not in line:
            continue
        match = re.fullmatch(r"([+-]?\d+)% to (.+?) Resistances?", line)
        if not match:
            uncertain = True
            continue
        kind = match[2].lower()
        keys = ELEMENTS[:3] if kind == "all elemental" else kind.split(" and ")
        if not all(k in ELEMENTS for k in keys):
            uncertain = True
            continue
        for key in keys:
            rolls[key] += int(match[1])
    return rolls, uncertain


def parse_item(slot, raw, active=True):
    lines = [line.strip() for line in raw.strip().splitlines() if line.strip()]
    if len(lines) < 2 or not lines[0].startswith("Rarity: "):
        raise ValueError("item")
    rarity = lines[0].removeprefix("Rarity: ").lower()
    named = rarity in ("rare", "unique", "relic")
    if named and len(lines) < 3:
        raise ValueError("base")
    base = clean(lines[2 if named else 1])
    props = {}
    mods = []
    runes = []
    before = True
    identity = None
    for line in lines[3 if named else 2:]:
        if line.startswith("Unique ID:"):
            # A local fingerprint distinguishes a changed rune from a replacement.
            value = line.partition(":")[2].strip()
            if value and value != "0":
                identity = hashlib.sha256(value.encode()).hexdigest()[:24]
            continue
        if line.startswith(("Item ID:", "Note:", "Trade note:")):
            continue
        if before and ": " in line:
            k, v = line.split(": ", 1)
            props[k] = v
            if k in ("Rune", "Soul Core", "Idol"):
                runes.append(v[:90])
            if k == "Implicits":
                before = False
        elif len(mods) < 40:
            mods.append(clean(line)[:180])
    effective = [l for l in mods if not l.startswith("Bonded:")]
    resists, uncertain = resistance_rolls(effective)

    def number(prop):
        value = props.get(prop, "")
        return int(value) if value.isdigit() else 0

    def total(pattern):
        return sum(int(m[1]) for line in effective if (m := re.fullmatch(pattern, line)))

    # Random rare names are not useful for matching. Avoid exporting the item's ID.
    item = {
        "slot": slot, "base": base[:100], "rarity": rarity, "active": active, "_identity": identity,
        "unique": clean(lines[1])[:100] if rarity in ("unique", "relic") else None,
        "es": number("Energy Shield"), "level": number("LevelReq"), "resists": resists,
        "uncertain": uncertain, "life": total(r"\+(\d+) to maximum Life"),
        "speed": total(r"(\d+)% increased Movement Speed"),
        "spells": total(r"\+(\d+) to Level of all (?:Chaos )?Spell Skills"),
        "attrs": {k[:3].lower(): total(r"\+(\d+) to (?:" + k + "|all Attributes)")
                  for k in ("Strength", "Dexterity", "Intelligence")},
        "runes": runes, "sockets": len(re.findall(r"\bS\b", props.get("Sockets", ""))),
        "corrupted": "Corrupted" in lines, "sanctified": "Sanctified" in lines,
        "cast": total(r"(\d+)% increased Cast Speed"), "charms": number("Charm Slots"),
        "mods": mods,
    }
    return item


def parse_export(code):
    root = export_xml(code)
    build = root.find("Build")
    if build is None or build.get("className") != "Witch" or build.get("ascendClassName") not in ("Lich", "None", ""):
        raise ValueError("class")
    level = int(build.get("level"))
    spec = selected(root.find("Tree"), "Spec")
    if not 1 <= level <= 100 or not re.fullmatch(r"1_0(?:_\d+)?", spec.get("treeVersion", "")):
        raise ValueError("version")
    items = root.find("Items")
    active_set = selected(items, "ItemSet")
    weapon_set = active_set.get("weaponSet", items.get("weaponSet", "1"))
    suffix = {"1": "", "2": " Swap", "3": " Set 3"}.get(weapon_set)
    if suffix is None:
        raise ValueError("weapon set")

    # Spec.nodes includes the allocations of *all* weapon sets. A socket or
    # spell only available on swap isn't part of the current mapping setup.
    allocated = {n for n in spec.get("nodes", "").split(",") if re.fullmatch(r"\d{1,8}", n)}
    by_set = {n: set(spec.find("WeaponSet" + n).get("nodes", "").split(","))
              for n in ("1", "2", "3") if spec.find("WeaponSet" + n) is not None}
    inactive = set().union(*by_set.values()) - by_set.get(weapon_set, set())
    nodes = sorted(allocated - inactive)
    attributes = spec.find("Overrides/AttributeOverride")
    intellect = set(attributes.get("intNodes", "").split(",")) if attributes is not None else set()
    weapon_int = sorted(intellect.intersection(nodes, by_set.get(weapon_set, set())))
    stats = {n.get("stat"): float(n.get("value")) for n in build.findall("PlayerStat")}
    if not nodes or len(nodes) > 400:
        raise ValueError("incomplete")
    used = {*STATS.values(), "CombinedDPS", *(k.title() + "Resist" + part for k in ELEMENTS for part in ("", "OverCap"))}
    if not all(math.isfinite(n) and abs(n) <= 1e15 for k, n in stats.items() if k in used):
        raise ValueError("incomplete")
    metrics = {k: round(stats[v]) if v in stats else None for k, v in STATS.items()}
    if metrics["es"] is None:
        raise ValueError("missing ES")

    skills = []
    main = int(build.get("mainSocketGroup", "0"))
    for i, group in enumerate(selected(root.find("Skills"), "SkillSet").findall("Skill"), 1):
        gems = [{"name": gem.get("nameSpec")[:80], "level": int(gem.get("level", "1")),
                 "quality": int(gem.get("quality", "0"))}
                for gem in group.findall("Gem") if gem.get("nameSpec") and gem.get("enabled") != "false"]
        if not gems or group.get("enabled") == "false" or group.get("set" + weapon_set) == "false":
            continue
        skills.append({**gems[0], "supports": gems[1:], "granted": bool(group.get("source")), "main": i == main})
    if not any(s["name"] == "Essence Drain" for s in skills):
        raise ValueError("skill")
    # CombinedDPS belongs to the selected group. Never label another skill's value as ED.
    metrics["dps"] = (round(stats["CombinedDPS"])
                      if "CombinedDPS" in stats and any(s["main"] and s["name"] == "Essence Drain" for s in skills)
                      else None)
    active_slots = {k: v for k, v in SLOTS.items() if not k.startswith("Weapon ")}
    active_slots.update({"Weapon 1" + suffix: "main", "Weapon 2" + suffix: "off"})
    texts = {item.get("id"): item.text for item in items.findall("Item")}
    gear = []
    for slot in active_set.findall("Slot"):
        key, index = slot.get("name", ""), slot.get("itemId", "0")
        if key in active_slots and index != "0":
            gear.append(parse_item(active_slots[key], texts[index], slot.get("active") != "false"))
    for socket in spec.findall("Sockets/Socket"):
        if socket.get("itemId", "0") != "0" and socket.get("nodeId") in nodes:
            gear.append(parse_item("jewel-" + socket.get("nodeId"), texts[socket.get("itemId")]))
    if not gear or len(gear) != len({i["slot"] for i in gear}):
        raise ValueError("gear")
    # PoB models active charms. Subtract the known base effect from the uncapped
    # value and mark this as an estimate (effect modifiers can change it).
    buffs = dict.fromkeys(ELEMENTS, 0)
    for item in gear:
        if item["slot"].startswith("charm") and item["active"]:
            for name, (key, bonus) in CHARMS.items():
                if name + " Charm" in item["base"]:
                    buffs[key] = bonus
    for key in ELEMENTS:
        stat = key.title() + "Resist"
        metrics[key] = round(stats[stat] + max(0, stats.get(stat + "OverCap", 0))) - buffs[key]
        if not -300 <= metrics[key] <= 1000:
            raise ValueError("resistance")
    # poe.ninja exports every campaign reward unticked. In game, a finished campaign adds 15 to each
    # elemental resistance (checked against the character screen, 14-dec-2026).
    quests = [e for e in root.findall("Config//Input") if (e.get("name") or "").startswith("quest")]
    if level >= 70 and quests and not any(e.get("boolean") == "true" for e in quests):
        for key in ("fire", "cold", "lightning"):
            if metrics[key] is not None:
                metrics[key] += 15
    return {"level": level, "metrics": metrics, "buffs": buffs, "items": gear,
            "nodes": nodes, "weaponInt": weapon_int, "skills": skills, "ascended": build.get("ascendClassName") == "Lich"}

