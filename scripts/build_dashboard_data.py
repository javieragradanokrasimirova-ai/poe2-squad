"""Assemble the JSON read by the PoE2 Squad dashboard."""

from collect_market import DATA, ROOT, read_json, timestamp, utf8_console, write_json

DASHBOARD = ROOT / "web" / "public" / "data" / "dashboard.json"


def optional_report(filename):
    path = ROOT / "reports" / filename
    return read_json(path) if path.is_file() else None


def main():
    utf8_console()
    dashboard = {
        "generatedAt": timestamp(),
        "market": read_json(DATA / "market_latest.json"),
        "opportunities": read_json(DATA / "opportunities.json"),
        "community": read_json(DATA / "community_latest.json"),
        "liveSearches": read_json(DATA / "live_searches.json"),
        "audit": read_json(DATA / "poe2_audit.json"),
        "config": read_json(ROOT / "squads" / "config.json"),
        "reports": {
            "starterVerdict": optional_report("starter-1.0-verdict.json"),
            "tradePlaybook": optional_report("day1-trade-playbook.json"),
            "communityRadar": optional_report("community-radar-launch.json"),
        },
    }
    if not dashboard["audit"]["passed"]:
        raise RuntimeError("La auditoría Cero-PoE1 bloqueó la actualización del dashboard.")
    write_json(DASHBOARD, dashboard)
    print(DASHBOARD.relative_to(ROOT).as_posix())


if __name__ == "__main__":
    main()
