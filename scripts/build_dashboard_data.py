"""Assemble the JSON read by the PoE2 Squad web: Lich guide + live trade data + alerts."""

from datetime import UTC, datetime

from collect_market import DATA, ROOT, read_json, timestamp, utf8_console, write_json
from stage_searches import build_stages
from market_history import build_history, previous_snapshots
from market_signals import build_signals, spanish_names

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
    ("Greater Chaos Orb", "Orbe de caos superior"),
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


def exchange_time(market):
    """Hour of the poe2scout exchange snapshot behind the rates, in UTC, or None.

    The download time says when the pipeline ran; this says how old the exchange prices are."""
    epoch = ((market.get("sources") or {}).get("poe2scout") or {}).get("exchangeSnapshotEpoch")
    if isinstance(epoch, bool) or not isinstance(epoch, (int, float)) or epoch <= 0:
        return None
    at = datetime.fromtimestamp(epoch, UTC)
    try:
        downloaded = datetime.fromisoformat(str(market.get("generatedAt")).replace("Z", "+00:00"))
    except ValueError:
        return None
    if downloaded.tzinfo is None or (at - downloaded).total_seconds() > 300:
        return None
    return at.isoformat(timespec="seconds").replace("+00:00", "Z")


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


def main():
    utf8_console()
    audit = read_json(DATA / "poe2_audit.json")
    if not audit["passed"]:
        raise RuntimeError("La auditoría Cero-PoE1 bloqueó la actualización del dashboard.")
    market = read_json(DATA / "market_latest.json")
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

    # Keep the homepage list short. The portfolio also needs untracked quotes.
    labels = spanish_names(WATCHLIST)
    translations = read_json(ROOT / "scripts" / "market_names.json")
    catalog = []
    watched = {row["id"] for row in watch}
    for item in market["items"]:
        if item["id"] in watched:
            continue
        row = quote(item, labels.get(item["name"]) or translations.get(item["id"]))
        row.pop("iconUrl", None)
        catalog.append(row)

    guide = optional_report("starter-1.0-verdict.json")
    exchange_at = exchange_time(market)

    dashboard = {
        "generatedAt": timestamp(),
        "market": {
            **{key: market.get(key)
               for key in ("generatedAt", "league", "targetLaunchLeague", "isPreLaunchFallback", "rates")},
            "exchangeAt": exchange_at,
            "history": history,
        },
        "watch": watch,
        "catalog": catalog,
        "signals": build_signals(market, history, prices, spanish_names(WATCHLIST), exchange_at),
        "ladder": public_ladder(optional_report("liche-liga.json")),
        "alerts": active_alerts(feed, now),
        "guide": guide,
        "route": build_stages(guide),
    }
    write_json(DASHBOARD, dashboard)
    print(DASHBOARD.relative_to(ROOT).as_posix())


if __name__ == "__main__":
    main()
