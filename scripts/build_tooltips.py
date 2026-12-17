"""Build web/public/data/tooltips.json: PoE2DB (Spanish) hover cards for every
gem, unique, base item and passive in the Lich and Monk guides.

The card parser is reused, read-only, from the patch-notes project
(personal/poe2-patch-notes/scripts/build_poe2db_catalog.py). Raw pages are cached in
data/cache/poe2db/ (gitignored); only the compact JSON output is committed.

Run locally after editing reports/starter-1.0-verdict.json:
    python scripts/build_tooltips.py [--refresh]
"""

import argparse
import concurrent.futures
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from patch_sources import patch_sources

ROOT = Path(__file__).resolve().parent.parent
GUIDE = ROOT / "reports" / "starter-1.0-verdict.json"
CACHE = ROOT / "data" / "cache" / "poe2db"
OUTPUT = ROOT / "web" / "public" / "data" / "tooltips.json"
_, PATCH_NOTES = patch_sources(ROOT)
PATCH_NOTES_SCRIPTS = PATCH_NOTES / "scripts"
PATCH_NOTES_FULL = PATCH_NOTES / "public" / "ai" / "poe2-1.0-completo.md"
HEADERS = {"User-Agent": "PoE2-Squad/1.0 (personal non-commercial dashboard)"}

# Names that are not a PoE2DB entity (hotbar actions, combos) are skipped.
SKIP = {"Move", "Life Flask", "Dodge Roll", "Jewel Socket", "Madrid", "Boots", "Body Armour", "Jewel"}
# Extra entities the guide mentions in prose or that the trade view links to.
EXTRA = ["Withered Wand", "Magus Tiara", "Havoc Raiment", "Sapphire", "Lapis Amulet", "Sapphire Ring",
         "Amethyst Ring", "Chaos Bolt", "Withering Disintegration", "Swift Affliction II", "Eldritch Battery", "Chaos Inoculation",
         "Rupture the Soul", "Incessant Cacophony", "Legacy of Lifesprig", "Soul Core of Tacati",
         "Soul Core of Citaqualotl", "Soul Core of Vizoma", "Iron Rune", "Diamond",
         "Greater Glacial Rune", "Whispers of Doom", "Soul Extraction", "Temporal Chains",
         "Omen of Light", "Omen of Abyssal Echoes", "Perfect Jeweller's Orb",
         "Eldritch Empowerment", "Dreamcatcher", "Entropy", "Greater Iron Rune", "Derange",
         "Hedgewitch Assandra's Rune of Wisdom", "Hastening Barrier", "Doedre's Tenure", "Rapid Casting II",
         "Chain III", "Greater Jeweller's Orb", "Liquid Paranoia", "Diluted Liquid Greed", "Growing Peril",
         "Roil", "Ether Flow", "Zenith II", "Efficiency II", "Pure Chaos", "Fenumus' Rune of Draining",
         "Betrayal of Aldur", "Pain Attunement", "Spiral into Mania", "Essence Infusion", "Chaos Attunement",
         "Eldritch Will", "Crypt Acolyte", "Arcane Intensity", "Coward's Legacy",
         "Convalescence", "Sigil of Power",
         "Greater Desert Rune", "Greater Storm Rune",
         "Gemcutter's Prism", "Topaz Ring", "Uncut Skill Gem", "Uncut Support Gem", "Utility Belt"]


def guide_names(guide):
    names = []
    add = names.append
    for slot in guide["hotbar"]:
        add(slot["skillEn"])
    for item in guide["persistent"]:
        names.extend(part.strip() for part in item["skillEn"].split("+"))
    for stage in guide["gems"]["stages"]:
        for setup in stage["setups"]:
            names.extend(part.strip() for part in re.split(r"[/+]", setup["skillEn"]))
            names.extend(s["en"] for s in setup["supports"])
    names.extend(u["nameEn"] for u in guide["uniques"])
    names.extend(n["nameEn"] for n in guide["tree"]["notables"])
    names.extend(s["nameEn"] for s in guide["ascendancy"]["steps"])
    names.extend(a["nameEn"] for a in guide["tree"]["avoid"])
    names.append(guide["tree"]["anoint"]["nameEn"])
    for slot in guide["gear"]["slots"]:
        names.extend(re.findall(r"\(([A-Z][A-Za-z' ]+)\)", slot["base"]))
    names.extend(EXTRA)
    # Monk gear rows start with [level, Spanish name, English name].
    monk = "\n".join((ROOT / "web/src" / source).read_text(encoding="utf-8")
                     for source in ("monk.ts", "monkEndgame.ts"))
    names.extend(re.findall(r'\["\d+",\s*"([^"]+)",', monk))
    names.extend(re.findall(r'^\s*\[\d+,\s*"[^"]+",\s*"([^"]+)"', monk, re.M))
    names.extend(re.findall(r'\ben:\s*"([^"]+)"', monk))
    names.extend(re.findall(r'\(([A-Z][A-Za-z ]+)\)"', monk))
    seen, unique = set(), []
    for name in names:
        if name and name not in SKIP and name.lower() not in seen:
            seen.add(name.lower())
            unique.append(name)
    return unique


def slugify(name):
    return re.sub(r"\s+", "_", name.strip().replace("’", "'").replace("'", ""))


def fetch(slug, refresh):
    path = CACHE / f"{slug}.html"
    if path.exists() and not refresh:
        return path.read_text(encoding="utf-8", errors="replace")
    url = f"https://poe2db.tw/sp/{urllib.parse.quote(slug)}"
    for delay in (0, 1.5, 4):
        time.sleep(delay)
        try:
            request = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(request, timeout=20) as response:
                html = response.read().decode("utf-8", errors="replace")
            CACHE.mkdir(parents=True, exist_ok=True)
            path.write_text(html, encoding="utf-8")
            return html
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
        except OSError:
            pass
    return None


KEYWORD = re.compile(r"\{\{kw:[^|}]*\|([^}]*)\}\}")


# PoE2DB dumps engine stat ids for some skills ("base is projectile [1]"); they are noise.
INTERNAL = re.compile(r"^[a-z][a-z0-9 _+%.,'-]*\[[^\]]*\]$")


def compact(card, name_en):
    strip = lambda text: KEYWORD.sub(r"\1", text) if isinstance(text, str) else text

    def lines(key):
        out = []
        for line in card.get(key) or []:
            line = strip(line).strip()
            if line and not INTERNAL.match(line) and line not in out:
                out.append(line)
        return out
    grants = card.get("grantsSkill")
    return {
        "slug": card["slug"],
        "nameEn": name_en,
        "nameEs": card["nameEs"],
        "typeLineEs": card.get("typeLineEs"),
        "category": card["category"],
        "categoryLabelEs": card.get("categoryLabelEs"),
        "iconUrl": card.get("iconUrl"),
        "properties": lines("properties"),
        "requirements": lines("requirements"),
        "grants": strip(grants.get("rawText")) if grants else None,
        "implicits": lines("implicits"),
        "explicits": lines("explicits"),
        "description": strip(card.get("description")),
        "flavourEs": card.get("flavourEs"),
        "poe2dbUrl": card["poe2dbUrl"],
    }


TAG = re.compile(r"\[(NERF|MEJORA|CAMBIO|NUEVO|ELIMINADO)\]\s*")


def patch_changes(names):
    """1.0 change bullets per entity, read from the Spanish patch notes. PoE2DB cards can
    predate late changes (e.g. Original Sin on 11 Dec), so the tooltip shows both."""
    if not PATCH_NOTES_FULL.is_file():
        return {}
    wanted = {name.lower() for name in names}
    changes, current = {}, None
    def add(key, text):
        text = TAG.sub("", text).replace("(NUEVO) ", "").strip()
        bucket = changes.setdefault(key, [])
        if all(text[:40] != seen[:40] for seen in bucket) and len(bucket) < 4:
            bucket.append(text)

    for line in PATCH_NOTES_FULL.read_text(encoding="utf-8").splitlines():
        # Narrative form: "La pasiva notable Peligro creciente (Growing Peril), ... ahora otorga ..."
        narrative = re.match(r"^- (?:\[[A-Z]+\]\s*)+(?:\(NUEVO\)\s*)?(.{0,90}?)\(([^()]+)\)[,:]? (.*\bahora\b.*)$", line)
        if narrative and narrative.group(2).strip().lower() in wanted and not re.search(r"\): ", line[:140]):
            add(narrative.group(2).strip().lower(), line[2:])
            continue
        inline = re.match(r"^- (?:\[[A-Z]+\]\s*)+(?:\(NUEVO\)\s*)?[^:()\[\]]+\(([^()]+)\): (.+)$", line)
        if inline and inline.group(1).strip().lower() in wanted:
            add(inline.group(1).strip().lower(), inline.group(2))
            continue
        header = re.match(r"^- .*\(([^()]+)\)\.?\s*$", line)
        if header:
            current = header.group(1).strip().lower()
            current = current if current in wanted else None
            continue
        bullet = re.match(r"^\s{2,}- (.+)$", line)
        if bullet and current:
            add(current, bullet.group(1))
        elif not bullet:
            current = None
    return changes


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true", help="ignore the local PoE2DB page cache")
    args = parser.parse_args()
    if not (PATCH_NOTES_SCRIPTS / "build_poe2db_catalog.py").is_file() or not PATCH_NOTES_FULL.is_file():
        parser.error("Faltan el catálogo o las notas completas. Define POE2_NOTES_ROOT antes de regenerar fichas.")
    sys.path.insert(0, str(PATCH_NOTES_SCRIPTS))
    from build_poe2db_catalog import parse_popup_card  # noqa: E402  (read-only reuse)

    guide = json.loads(GUIDE.read_text(encoding="utf-8"))
    names = guide_names(guide)

    def load(name):
        slug = slugify(name)
        html = fetch(slug, args.refresh)
        if not html:
            return name, None
        card = parse_popup_card(html, slug, name, name, "base", "Objeto", None, {}, {})
        return name, compact(card, name) if card else None

    cards, missing = {}, []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for name, card in pool.map(load, names):
            if card:
                cards[name.lower()] = card
            else:
                missing.append(name)
    for key, lines in patch_changes(cards).items():
        cards[key]["changes"] = lines
    OUTPUT.write_text(json.dumps(cards, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(cards)} tooltips de PoE2DB -> {OUTPUT.relative_to(ROOT)}")
    if missing:
        print("Sin ficha en PoE2DB:", ", ".join(missing))


if __name__ == "__main__":
    main()
