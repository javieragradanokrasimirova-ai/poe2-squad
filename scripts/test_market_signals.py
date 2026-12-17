"""Market signals from synthetic data: no network, no trade session."""
import unittest

from collect_market import TARGET_LEAGUE
from market_signals import build_signals, exchange_prices

RATES = {"divineToExalted": 100, "divineToChaos": 20, "chaosToExalted": 5}
NOW = "2026-12-17T19:20:00Z"
PHOTO = "2026-12-17T18:00:00Z"


def market(items, pairs=(), league=TARGET_LEAGUE, at=NOW):
    return {"generatedAt": at, "league": league, "targetLaunchLeague": TARGET_LEAGUE,
            "isPreLaunchFallback": league != TARGET_LEAGUE, "rates": RATES, "items": items, "pairs": list(pairs)}


def item(id_, price, volume_div=100):
    return {"id": id_, "name": id_.title(), "category": "currency", "source": "poe.ninja",
            "valueDivine": price, "volumeExalted": volume_div * RATES["divineToExalted"]}


def pair(one, two, units_one, units_two):
    return {"currencyOne": {"id": one}, "currencyTwo": {"id": two},
            "volumeTradedOne": units_one, "volumeTradedTwo": units_two}


def ramp(start, end, n=25):
    return [start + (end - start) * i / (n - 1) for i in range(n)]


HISTORY = [{"at": "2026-12-16T19:20:00Z", **RATES}] + [None] * 23 + [{"at": NOW, **RATES}]


class SignalTests(unittest.TestCase):
    def test_rising_with_exchange_is_medium_confidence(self):
        m = market([item("riser", 2.0), item("divine", 1)], [pair("riser", "divine", 500, 1000)])
        s = build_signals(m, HISTORY, {"riser": ramp(1.0, 2.0)}, {"Riser": "Subidor"}, PHOTO)
        self.assertEqual("ok", s["status"])
        [row] = s["rising"]
        self.assertEqual(("riser", "Subidor", "media", []), (row["id"], row["nameEs"], row["confidence"], row["risks"]))
        self.assertAlmostEqual(2.0, row["exchange"]["priceDivine"])
        self.assertGreater(row["movePct"], 80)
        self.assertEqual([], s["falling"])

    def test_small_sample_low_volume_and_one_off_spike_are_discarded(self):
        spike = [1.0] * 25
        spike[12] = 3.0
        gaps = [None] * 15 + ramp(1, 2, 10)
        m = market([item("spike", 1.0), item("gaps", 2.0), item("thin", 2.0, volume_div=3), item("cheap", .001)])
        s = build_signals(m, HISTORY, {"spike": spike, "gaps": gaps, "thin": ramp(1, 2), "cheap": ramp(.0005, .001)}, {}, PHOTO)
        self.assertEqual([], s["rising"] + s["falling"])
        self.assertEqual({"sinMovimiento": 1, "muestraPequena": 1, "pocoVolumen": 1, "precioBajo": 1}, s["discarded"])

    def test_move_that_reverts_is_not_a_signal(self):
        back = ramp(1, 2, 22) + [1.05, 1.0, 1.02]
        s = build_signals(market([item("back", 1.02)]), HISTORY, {"back": back}, {}, PHOTO)
        self.assertEqual({"sinMovimiento": 1}, s["discarded"])
        half = ramp(1, 2, 22) + [1.9, 1.35, 1.1]
        s = build_signals(market([item("half", 1.1)]), HISTORY, {"half": half}, {}, PHOTO)
        self.assertEqual({"noSostenido": 1}, s["discarded"])

    def test_unconfirmed_huge_jump_is_dropped_and_confirmed_one_flagged(self):
        jump = [0.1] * 12 + [1.0] * 13
        s = build_signals(market([item("jump", 1.0)]), HISTORY, {"jump": jump}, {}, PHOTO)
        self.assertEqual({"saltoSinConfirmar": 1}, s["discarded"])
        m = market([item("jump", 1.0)], [pair("divine", "jump", 50, 50)])
        self.assertEqual({"sinTraduccion": 1}, build_signals(m, HISTORY, {"jump": jump}, {}, PHOTO)["discarded"])
        [row] = build_signals(m, HISTORY, {"jump": jump}, {"Jump": "Salto"}, PHOTO)["rising"]
        m["pairs"] = [pair("divine", "jump", 5, 50)]
        self.assertEqual({"saltoSinConfirmar": 1}, build_signals(m, HISTORY, {"jump": jump}, {}, PHOTO)["discarded"])
        self.assertIn("salto", row["risks"])
        self.assertEqual("baja", row["confidence"])

    def test_stale_or_foreign_source_gives_no_signal(self):
        prices = {"riser": ramp(1, 2)}
        for m, photo in ((market([item("riser", 2)]), "2026-12-17T15:00:00Z"),
                         (market([item("riser", 2)]), None),
                         (market([item("riser", 2)], league="Standard"), PHOTO)):
            s = build_signals(m, HISTORY, prices, {}, photo)
            self.assertEqual(("caducada", [], []), (s["status"], s["rising"], s["falling"]))
            self.assertTrue(s["reason"])
        self.assertFalse(s["hourPattern"]["available"])

    def test_exchange_price_in_divines_merges_anchors_once(self):
        m = market([], [pair("x", "divine", 100, 50), pair("exalted", "x", 5000, 100),
                        pair("divine", "x", 50, 100), pair("x", "y", 10, 10), pair("z", "chaos", 5, 1)])
        prices = exchange_prices(m)
        self.assertEqual({"x"}, set(prices))
        self.assertEqual(200, prices["x"]["units"])
        self.assertAlmostEqual((50 + 50) / 200, prices["x"]["priceDivine"])


if __name__ == "__main__":
    unittest.main()
