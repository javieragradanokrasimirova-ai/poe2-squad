"""Assemble the JSON read by the PoE2 Squad web: Lich guide + live trade data + alerts."""

from datetime import datetime, timedelta, timezone

from collect_market import DATA, ROOT, read_json, timestamp, utf8_console, write_json
from stage_searches import build_stages
from market_history import build_history, previous_snapshots
from price_watch import RISE_RULES

DASHBOARD = ROOT / "web" / "public" / "data" / "dashboard.json"

# Market items the Lich actually buys or crafts with (English names as published by the APIs).
WATCHLIST = (
    ("Divine Orb", "Orbe divino"),
    ("Exalted Orb", "Orbe exaltado"),
    ("Chaos Orb", "Orbe de caos"),
    ("Omen of Light", "Augurio de la luz"),
    ("Omen of Abyssal Echoes", "Augurio de ecos abisales"),
    ("Greater Glacial Rune", "Runa glacial mayor"),
    ("Greater Desert Rune", "Runa desértica mayor"),
    ("Greater Storm Rune", "Runa de tormenta mayor"),
    ("Soul Core of Tacati", "Núcleo de alma de Tacati"),
    ("Uncut Skill Gem (Level 16)", "Gema de habilidad sin tallar (nivel 16)"),
    ("Uncut Skill Gem (Level 17)", "Gema de habilidad sin tallar (nivel 17)"),
    ("Uncut Skill Gem (Level 18)", "Gema de habilidad sin tallar (nivel 18)"),
    ("Uncut Skill Gem (Level 19)", "Gema de habilidad sin tallar (nivel 19)"),
    ("Uncut Support Gem (Level 4)", "Gema de asistencia sin tallar (nivel 4)"),
    ("Greater Chaos Orb", "Orbe de caos mayor"),
    ("Perfect Exalted Orb", "Orbe exaltado perfecto"),
    ("Perfect Chaos Orb", "Orbe de caos perfecto"),
    ("Orb of Annulment", "Orbe de anulación"),
    ("Artificer's Orb", "Orbe de artificiero"),
    ("Vaal Orb", "Orbe vaal"),
    ("Regal Orb", "Orbe regio"),
    ("Orb of Alchemy", "Orbe de alquimia"),
    ("Gemcutter's Prism", "Prisma del tallador de gemas"),
    ("Orb of Chance", "Orbe de azar"),
    ("Greater Exalted Orb", "Orbe exaltado mayor"),
    ("Lesser Jeweller's Orb", "Orbe de joyero menor"),
    ("Greater Jeweller's Orb", "Orbe de joyero superior"),
    ("Perfect Jeweller's Orb", "Orbe de joyero perfecto"),
    ("Iron Rune", "Runa de hierro"),
    ("Greater Iron Rune", "Runa de hierro mayor"),
    ("Perfect Iron Rune", "Runa de hierro perfecta"),
    ("Hedgewitch Assandra's Rune of Wisdom", "Runa de sabiduría de Assandra, la bruja herbolaria"),
    ("Liquid Paranoia", "Paranoia líquida"),
    ("Diluted Liquid Greed", "Codicia líquida diluida"),
    ("Liquid Despair", "Desesperación líquida"),
    ("Concentrated Liquid Suffering", "Sufrimiento líquido concentrado"),
    ("Potent Liquid Melancholy", "Melancolía líquida potente"),
    ("Uncut Skill Gem (Level 20)", "Gema de habilidad sin tallar (nivel 20)"),
    ("Uncut Support Gem (Level 5)", "Gema de asistencia sin tallar (nivel 5)"),
)
LICH_PILLARS = {"L", "U"}


def optional_report(filename):
    path = ROOT / "reports" / filename
    return read_json(path) if path.is_file() else None


def public_ladder(report):
    """Keep the historical reference anonymous even if a legacy report returns."""
    return {
        **{k: report[k] for k in ("league", "observedAt", "source")},
        "groups": [{**{k: g[k] for k in ("min", "max", "count")},
                    **{k: {"median": g[k]["median"]} for k in ("es", "ehp", "dps")}}
                   for g in report["groups"]],
    }


def active_alerts(feed, now):
    alerts = []
    for alert in (feed or {}).get("alerts", []):
        expires = alert.get("expiresAt")
        try:
            if expires and datetime.fromisoformat(expires) <= now:
                continue
        except (TypeError, ValueError):
            continue
        alerts.append(alert)
    rank = {"alta": 0, "media": 1, "baja": 2}
    alerts.sort(key=lambda a: a.get("createdAt") or "", reverse=True)
    return sorted(alerts, key=lambda a: rank.get(a.get("urgency"), 3))


def price_watch(now):
    """Serie horaria (7 días) de los objetos vigilados. Solo precios públicos, nada del jugador."""
    path = DATA / "price_watch.json"
    state = read_json(path) if path.is_file() else {}
    cutoff = (now - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%SZ")
    items = [
        {"id": item["id"], "en": item["en"], "es": item["es"], "league": item.get("league"),
         "series": [p for p in item.get("series", []) if p["t"] >= cutoff]}
        for item in state.get("items", {}).values() if item.get("series")
    ]
    return {"updatedAt": state.get("updatedAt"), "items": items,
            "rules": [{"hours": hours, "rise": round(rise * 100)} for _, hours, rise in RISE_RULES]}


def main():
    utf8_console()
    audit = read_json(DATA / "poe2_audit.json")
    if not audit["passed"]:
        raise RuntimeError("La auditoría Cero-PoE1 bloqueó la actualización del dashboard.")
    market = read_json(DATA / "market_latest.json")
    searches = read_json(DATA / "live_searches.json")
    alerts_path = DATA / "alerts.json"
    feed = read_json(alerts_path) if alerts_path.is_file() else {}
    now = datetime.now().astimezone()

    history, prices = build_history(market, previous_snapshots(market))
    by_name = {item["name"]: item for item in market["items"]}

    def quote(item, label):
        keys = ("id", "name", "category", "iconUrl", "valueExalted", "valueDivine",
                "valueChaos", "volumeExalted", "source")
        return {**{key: item.get(key) for key in keys}, "nameEs": label,
                "history": prices.get(item["id"], [])}

    watch = [
        quote(by_name[name], name_es)
        for name, name_es in WATCHLIST if name in by_name
    ]

    guide = optional_report("starter-1.0-verdict.json")

    dashboard = {
        "generatedAt": timestamp(),
        "market": {
            **{key: market.get(key)
               for key in ("generatedAt", "league", "targetLaunchLeague", "isPreLaunchFallback", "rates")},
            "history": history,
        },
        "watch": watch,
        "priceWatch": price_watch(now.astimezone(timezone.utc)),
        "ladder": public_ladder(optional_report("liche-liga.json")),
        "searches": {
            "league": searches.get("league"),
            "items": [row for row in searches.get("searches", []) if row.get("pillar") in LICH_PILLARS],
        },
        "alerts": active_alerts(feed, now),
        "guide": guide,
        "route": build_stages(guide),
    }
    write_json(DASHBOARD, dashboard)
    print(DASHBOARD.relative_to(ROOT).as_posix())


if __name__ == "__main__":
    main()
