"""Comprobaciones del seguimiento de precios sin red."""
import os
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import price_watch as pw

ENTRY = {"id": "aldurs-legacy", "en": "Aldur's Legacy", "es": "Legado de Aldur"}
T0 = datetime(2026, 12, 15, 9, tzinfo=timezone.utc)


def series(*prices):
    return [{"t": pw.iso(T0 + timedelta(hours=i)), "ex": p * 200, "div": p, "qty": 10} for i, p in enumerate(prices)]


class PriceWatchTests(unittest.TestCase):
    def test_epochize_aligns_labels_to_the_published_snapshot(self):
        rows = [{"Time": f"2026-12-15T1{h}:19:48.0000000Z", "Price": 100 + h} for h in range(2, 5)]
        points = pw.epochize(rows, datetime(2026, 12, 15, 15, tzinfo=timezone.utc))
        self.assertEqual([13, 14, 15], sorted(moment.hour for moment in points))
        self.assertEqual(104, points[datetime(2026, 12, 15, 15, tzinfo=timezone.utc)]["Price"])

    def test_merge_is_idempotent_and_uses_the_divine_of_the_same_hour(self):
        moment = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        item = {moment: {"Price": 3000, "Quantity": 5}}
        divine = {moment: {"Price": 200}}
        once = pw.merge([], item, divine)
        self.assertEqual(15, once[0]["div"])
        self.assertEqual(once, pw.merge(once, item, divine))

    def test_rise_rules(self):
        quiet = series(20, 20.5, 21, 20.8, 21.2)
        self.assertEqual([], pw.triggers(ENTRY, quiet, quiet[-2]))
        fast = series(20, 20, 20, 20, 24)  # +20 % en 2 h respecto a 20
        self.assertIn("rise2h", [t[0] for t in pw.triggers(ENTRY, fast, fast[-2])])
        slow = series(20, 21, 22, 23, 24, 25, 25.5)  # +27 % en 6 h, +6 % en 2 h
        keys = [t[0] for t in pw.triggers(ENTRY, slow, slow[-2])]
        self.assertIn("rise6h", keys)
        self.assertNotIn("rise2h", keys)

    def test_levels_only_fire_when_crossing_upwards(self):
        data = series(30, 36, 41)
        with patch.dict(os.environ, {"PRICE_WATCH_LEVELS": "aldurs-legacy=40,50"}):
            self.assertEqual(["level:40"], [t[0] for t in pw.triggers(ENTRY, data, data[-2]) if t[0].startswith("level")])
            data = series(30, 44, 45)
            self.assertEqual([], [t for t in pw.triggers(ENTRY, data, data[-2]) if t[0].startswith("level")])

    def test_message_has_no_personal_data(self):
        data = series(20, 20, 20, 20, 24)
        title, body = pw.message(ENTRY, data, pw.triggers(ENTRY, data, data[-2]))
        self.assertIn("24,0 div", body)
        self.assertIn("+20 % en 2 h", body)
        self.assertNotIn("tu ", (title + body).lower())


if __name__ == "__main__":
    unittest.main()
