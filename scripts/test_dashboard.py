"""Regression checks that need neither a trade session nor a network connection."""
import json
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from build_dashboard_data import active_alerts, exchange_time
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

    def test_exchange_time_comes_from_the_snapshot(self):
        market = {"generatedAt": "2026-12-17T13:51:47Z", "sources": {"poe2scout": {"exchangeSnapshotEpoch": 1797508800}}}
        self.assertEqual("2026-12-17T12:00:00Z", exchange_time(market))
        for broken in ({}, {"sources": {}}, {"sources": {"poe2scout": {"exchangeSnapshotEpoch": True}}},
                       {"sources": {"poe2scout": {"exchangeSnapshotEpoch": 0}}}, {"sources": {"poe2scout": None}}):
            self.assertIsNone(exchange_time({"generatedAt": market["generatedAt"], **broken}))
        # A snapshot later than the download is not trusted.
        self.assertIsNone(exchange_time({**market, "generatedAt": "2026-12-17T11:00:00Z"}))
        self.assertIsNone(exchange_time({**market, "generatedAt": "sin fecha"}))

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
        self.assertEqual({"league", "observedAt", "source", "groups"}, set(ladder))
        self.assertTrue(ladder["groups"])
        for group in ladder["groups"]:
            for key in ("es", "ehp", "dps"):
                self.assertEqual({"median"}, set(group[key]))
                self.assertGreater(group[key]["median"], 0)

    def test_map_route_matches_witch_overrides_and_ascendancy(self):
        guide = read_json(ROOT / "reports" / "starter-1.0-verdict.json")
        tree = read_json(ROOT / "web/public/data/tree-1.0.json")
        actual = {node: stage["id"] for stage in tree["route"] for node in stage["targets"]}
        self.assertEqual(actual, {n["id"]: n["stage"] for n in guide["tree"]["notables"]})
        self.assertEqual("Raw Destruction", tree["nodes"]["51184"][4])
        self.assertEqual("Entropy", tree["nodes"]["64046"][4])
        self.assertIn("20% increased Chaos Damage", tree["nodes"]["64046"][5])
        self.assertEqual("s4", actual["33093"])
        self.assertEqual("s4", actual["47055"])
        self.assertNotIn("11838", actual)
        self.assertEqual([28, 52, 74, 100, 118], [s["points"] for s in tree["route"]])
        self.assertEqual("s4", actual["62230"])
        self.assertEqual("s4", actual["51169"])
        self.assertEqual("s5", actual["2999"])
        self.assertEqual("s5", actual["4931"])
        self.assertFalse({"52191", "42077", "55048"} & actual.keys())
        self.assertTrue(all(step["id"] in actual for step in guide["tree"]["mapSteps"]))
        asc = tree["ascendancy"]
        self.assertEqual([s["nodes"][-1] for s in asc["route"]],
                         [s["nodeId"] for s in guide["ascendancy"]["steps"]])
        self.assertEqual(["62797", "23352"], asc["route"][-1]["nodes"])
        self.assertEqual(["39241", "58932"], asc["boss"])
        self.assertEqual(asc["boss"][-1], guide["ascendancy"]["alternative"]["nodeId"])
        boss = {**asc, "route": [*asc["route"][:3], {"nodes": asc["boss"]}]}
        for network, start in ((tree, tree["start"]), (asc, "23710"), (boss, "23710")):
            nodes = {start}
            for stage in network["route"]:
                for node in stage["nodes"]:
                    self.assertNotIn(node, nodes)
                    self.assertTrue(any((a == node and b in nodes) or (b == node and a in nodes)
                                        for a, b, *_ in network["edges"]), node)
                    nodes.add(node)
                self.assertEqual(stage.get("points", len(nodes)-1), len(nodes)-1)
                reached = {start}
                while True:
                    old = len(reached)
                    for a, b, *_ in network["edges"]:
                        if a in nodes and b in nodes and (a in reached or b in reached):
                            reached.update((a, b))
                    if len(reached) == old:
                        break
                self.assertEqual(nodes, reached)
            if network is not tree:
                self.assertEqual(8, len(nodes) - 1)
                self.assertEqual(1, len({"58932", "23352"} & nodes))

    def test_mapping_equipment_and_gem_icons(self):
        route = build_stages(None)
        self.assertEqual(["jewel", "belt", "ring"], [b["slot"] for b in route["mapping"]])
        for b in route["mapping"]:
            self.assertEqual("weight2", b["ranking"]["type"])
            self.assertNotIn("weight2", [g["type"] for g in b["query"]["stats"]])
            self.assertEqual(b["fee"], b["query"]["filters"]["trade_filters"]["filters"]["fee"]["max"])
            self.assertGreater(b["maxDiv"], 0)
        gear = read_json(ROOT / "reports" / "starter-1.0-verdict.json")
        setups = gear["gems"]["stages"][-1]["setups"]
        for setup in setups:
            self.assertTrue((ROOT / "web/public/icons" / (setup["icon"] + ".webp")).is_file(), setup["skillEn"])
            for support in setup["supports"]:
                self.assertTrue((ROOT / "web/public/icons" / (support["icon"] + ".webp")).is_file(), support["en"])


if __name__ == "__main__":
    unittest.main()
