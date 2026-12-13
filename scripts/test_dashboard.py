"""Regression checks that need neither a trade session nor a network connection."""
import json
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from build_dashboard_data import active_alerts
from collect_market import ROOT, TARGET_LEAGUE, read_json
from market_history import build_history, previous_snapshots
from stage_searches import build_stages


def sample(at, price, league=TARGET_LEAGUE):
    return {
        "league": league, "isPreLaunchFallback": league != TARGET_LEAGUE, "generatedAt": at,
        "rates": {"divineToExalted": 80, "divineToChaos": 20, "chaosToExalted": 4},
        "items": [{"id": "test-item", "valueDivine": price}],
    }


class DashboardTests(unittest.TestCase):
    def test_expiry_and_urgency(self):
        now = datetime(2026, 12, 13, 9, tzinfo=timezone.utc)
        feed = {"alerts": [
            {"id": "low", "urgency": "baja", "expiresAt": "2026-12-13T10:01:00+01:00"},
            {"id": "old", "urgency": "alta", "expiresAt": "2026-12-13T10:00:00+01:00"},
            {"id": "high", "urgency": "alta", "expiresAt": "2026-12-13T10:01:00Z"},
            {"id": "broken", "expiresAt": "2026-12-13T11:40:00"},
        ]}
        self.assertEqual(["high", "low"], [a["id"] for a in active_alerts(feed, now)])

    def test_hourly_values_never_fill_gaps(self):
        now = sample("2026-12-13T08:00:00Z", 2)
        last = sample("2026-12-12T08:00:00Z", 1)
        history, prices = build_history(now, {24: last})
        self.assertEqual(25, len(history))
        self.assertEqual([1] + [None] * 23 + [2], prices["test-item"])
        self.assertEqual(now["generatedAt"], history[-1]["at"])
        self.assertEqual(last["generatedAt"], history[0]["at"])
        self.assertIsNone(history[1])

    @patch("market_history.subprocess.check_output")
    def test_latest_from_correct_league_and_time(self, git):
        now = sample("2026-12-13T08:00:00Z", 2)
        past = sample("2026-12-13T07:01:00Z", 1)
        old = sample("2026-12-13T06:00:00Z", 3, "Standard")
        wrong_time = sample("2026-12-11T05:00:00Z", 10)
        ts = int(datetime.fromisoformat(now["generatedAt"]).timestamp())
        git.side_effect = [
            f"{ts-3450} a\n{ts-3540} b\n{ts-7200} c\n{ts-10800} d",
            json.dumps(past), json.dumps(old), json.dumps(wrong_time),
        ]
        self.assertEqual({1: past}, previous_snapshots(now))
        self.assertIn("b:", git.call_args_list[1].args[0][-1])
        self.assertEqual({}, previous_snapshots(old))

    @patch("market_history.subprocess.check_output", side_effect=OSError())
    def test_without_git_current_prices_are_available(self, git):
        now = sample("2026-12-13T08:00:00Z", 2)
        series, quotes = build_history(now, previous_snapshots(now))
        self.assertEqual(1, sum(bool(x) for x in series))
        self.assertEqual(2, quotes["test-item"][-1])

    def test_buys_and_anonymous_summary(self):
        route = build_stages(None)
        buys = {buy["slot"]: buy for buy in route["mapBuys"]}
        self.assertEqual({"ring","jewel","boots","helmet","chest","belt"}, set(buys))
        for buy in buys.values():
            for kind in ("query", "wide"):
                self.assertEqual("securable", buy[kind]["status"]["option"])
                self.assertEqual("nonunique", buy[kind]["filters"]["type_filters"]["filters"]["rarity"]["option"])
        for kind, expected in (("query", [45, 34, 16]), ("wide", [40, 28, 12])):
            stats = buys["ring"][kind]["stats"][0]["filters"]
            self.assertEqual(expected, [s["value"]["min"] for s in stats])
        self.assertEqual("count", buys["jewel"]["query"]["stats"][1]["type"])
        ladder = read_json(ROOT / "reports" / "liche-liga.json")
        self.assertEqual(TARGET_LEAGUE, ladder["league"])
        self.assertTrue(all(isinstance(n, (int, float)) for n in ladder["profile"].values()))
        self.assertEqual(1, sum(g["min"] <= ladder["profile"]["level"] <= g["max"] for g in ladder["groups"]))
        for group in ladder["groups"]:
            for key in ("es", "ehp", "dps"):
                self.assertLessEqual(group[key]["below"], group["count"])
                self.assertGreater(group[key]["median"], 0)
        for slot, sample_prices in ladder["prices"].items():
            self.assertIn(slot, buys)
            self.assertIsNotNone(datetime.fromisoformat(sample_prices["observedAt"]).tzinfo)
            for preset in ("query", "wide"):
                if preset not in sample_prices:
                    continue
                self.assertEqual(len(sample_prices[preset]), 3)
                for listing in sample_prices[preset]:
                    if listing is not None:
                        self.assertEqual(set(listing), {"price", "gold"})
                        self.assertGreater(listing["price"], 0)
                        self.assertGreaterEqual(listing["gold"], 0)


if __name__ == "__main__":
    unittest.main()
