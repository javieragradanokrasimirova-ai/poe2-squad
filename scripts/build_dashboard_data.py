"""Assemble the JSON read by the PoE2 Squad web: Lich guide + live trade data + alerts."""

from datetime import datetime

from collect_market import DATA, ROOT, read_json, timestamp, utf8_console, write_json
from stage_searches import build_stages

DASHBOARD = ROOT / "web" / "public" / "data" / "dashboard.json"

# Market items the Lich actually buys or crafts with (English names as published by the APIs).
WATCHLIST = (
    ("Divine Orb", "Orbe divino"),
    ("Exalted Orb", "Orbe exaltado"),
    ("Chaos Orb", "Orbe de caos"),
    ("Greater Exalted Orb", "Orbe exaltado mayor"),
    ("Lesser Jeweller's Orb", "Orbe de joyero menor"),
    ("Greater Jeweller's Orb", "Orbe de joyero mayor"),
    ("Perfect Jeweller's Orb", "Orbe de joyero perfecto"),
    ("Iron Rune", "Runa de hierro"),
    ("Greater Iron Rune", "Runa de hierro mayor"),
    ("Perfect Iron Rune", "Runa de hierro perfecta"),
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


def active_alerts(feed, now):
    alerts = []
    for alert in (feed or {}).get("alerts", []):
        expires = alert.get("expiresAt")
        try:
            if expires and datetime.fromisoformat(expires) < now:
                continue
        except ValueError:
            pass
        alerts.append(alert)
    rank = {"alta": 0, "media": 1, "baja": 2}
    alerts.sort(key=lambda a: a.get("createdAt") or "", reverse=True)
    return sorted(alerts, key=lambda a: rank.get(a.get("urgency"), 3))


def main():
    utf8_console()
    audit = read_json(DATA / "poe2_audit.json")
    if not audit["passed"]:
        raise RuntimeError("La auditoría Cero-PoE1 bloqueó la actualización del dashboard.")
    market = read_json(DATA / "market_latest.json")
    opportunities = read_json(DATA / "opportunities.json")
    searches = read_json(DATA / "live_searches.json")
    alerts_path = DATA / "alerts.json"
    feed = read_json(alerts_path) if alerts_path.is_file() else {}
    now = datetime.now().astimezone()

    by_name = {item["name"]: item for item in market["items"]}
    watch = [
        {**by_name[name], "nameEs": name_es}
        for name, name_es in WATCHLIST if name in by_name
    ]
    movers = [
        {key: item.get(key) for key in ("id", "name", "category", "iconUrl", "valueExalted", "valueDivine",
                                        "sparklineChange7d", "sparklineData", "signal", "source")}
        for item in (opportunities.get("momentumMovers") or [])[:24]
    ]

    guide = optional_report("starter-1.0-verdict.json")

    dashboard = {
        "generatedAt": timestamp(),
        "market": {
            key: market.get(key)
            for key in ("generatedAt", "league", "targetLaunchLeague", "isPreLaunchFallback", "rates")
        },
        "watch": watch,
        "movers": movers,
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
