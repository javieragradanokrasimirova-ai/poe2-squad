"""Offline checks for the Windows panel. All player and trade inputs are synthetic."""
from copy import deepcopy
from datetime import datetime, timezone
from email.utils import format_datetime
from http.client import HTTPConnection
from pathlib import Path
import base64
import json
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
import zlib

from build_dashboard_data import public_ladder
from market_signals import build_signals
from collect_market import ROOT, TARGET_LEAGUE, read_json, write_json
from level_server import State, Server, follow, make_handler
from local_character import (SLUG, iso, parse_export, parse_item, read_ladder,
                             profile_config, resistance_rolls, MAX_CODE, MAX_XML)
from local_panel import monk_snapshot, Panel, public_feed, valid_setting, MAX_AGE
from local_sync import sync_once
from local_update import fingerprint, main as update_main
from local_plan import (attach_prices, currency_queries, make_plan, next_passive, previous_gear,
                        replacement, quote_queue, spare_intelligence)
from local_trade import (CYCLE, MAX_SEARCHES, SPACING, Quota, SEARCH, API, fresh,
                         lookup, prices, read, retry_delay, signature)


class UpdateTests(unittest.TestCase):
    def test_failed_fetch_replaces_stale_success_without_exposing_command(self):
        for error in (subprocess.TimeoutExpired(["git", "fetch", "PRIVATE"], 900),
                      OSError("PRIVATE")):
            with self.subTest(error=type(error).__name__), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                (root / "fuente" / ".git").mkdir(parents=True)
                log = root / "actualizacion.log"
                log.write_text("Actualizado")
                with patch("local_update.local_dir", return_value=root), \
                        patch("local_update.subprocess.run", side_effect=error):
                    self.assertEqual(update_main(), 1)
                detail = log.read_text(encoding="utf-8")
                self.assertIn(type(error).__name__, detail)
                self.assertNotIn("PRIVATE", detail)
                self.assertFalse((root / "actualizando").exists())


def code(xml):
    return base64.urlsafe_b64encode(zlib.compress(xml.encode())).decode().rstrip("=")


def example():
    return """<PathOfBuilding2>
    <Build level="76" className="Witch" ascendClassName="Lich" mainSocketGroup="1">
      <PlayerStat stat="EnergyShield" value="2300"/>
      <PlayerStat stat="CombinedDPS" value="10500"/>
      <PlayerStat stat="Int" value="129"/>
      <PlayerStat stat="ReqInt" value="125"/>
      <PlayerStat stat="FireResist" value="75"/>
      <PlayerStat stat="FireResistOverCap" value="19"/>
      <PlayerStat stat="ColdResist" value="65"/>
      <PlayerStat stat="LightningResist" value="51"/>
      <PlayerStat stat="ChaosResist" value="-8"/>
    </Build>
    <Tree activeSpec="2">
      <Spec id="1" nodes="8" treeVersion="1_0"/>
      <Spec id="2" nodes="51184,47055,33570" treeVersion="1_0">
        <Sockets><Socket nodeId="47055" itemId="0"/></Sockets>
      </Spec>
    </Tree>
    <Skills activeSkillSet="1"><SkillSet id="1">
      <Skill><Gem nameSpec="Essence Drain" level="14" quality="12"/>
        <Gem nameSpec="Chain III" level="1"/><Gem nameSpec="Unleash" enabled="false"/></Skill>
      <Skill><Gem nameSpec="Dark Effigy" level="17"/></Skill>
      <Skill><Gem nameSpec="Contagion" level="16"/></Skill>
    </SkillSet></Skills>
    <Items activeItemSet="1" weaponSet="2">
      <ItemSet id="1"><Slot name="Ring 1" itemId="1"/><Slot name="Charm 1" itemId="2" active="true"/>
        <Slot name="Boots" itemId="3"/><Slot name="Weapon 1" itemId="4"/>
        <Slot name="Weapon 1 Swap" itemId="5"/></ItemSet>
      <Item id="1">Rarity: Rare
      [unused]
      Ruby Ring
      Unique ID: [discard]
      Note: [discard]
      Implicits: 1
      {implicit}+24% to Fire Resistance
      +8% to all Elemental Resistances
      +12 to Intelligence
      +10% to Cold and Lightning Resistances</Item>
      <Item id="2">Rarity: Normal
      Sapphire Charm
      Implicits: 0</Item>
      <Item id="3">Rarity: Rare
      [unused]
      Boots
      Energy Shield: 133
      Sockets: S S
      Rune: Iron Rune
      Implicits: 0
      {rune}+7% to Cold Resistance
      {rune}Bonded: +7% to Cold Resistance
      20% increased Movement Speed</Item>
      <Item id="4">Rarity: Normal
      Wand
      Implicits: 0</Item>
      <Item id="5">Rarity: Normal
      Staff
      Implicits: 0
      +3 to Level of all Chaos Spell Skills</Item>
      <Item id="6">Rarity: Normal
      Sapphire
      Implicits: 0</Item>
    </Items></PathOfBuilding2>"""


def player():
    data = parse_export(code(example()))
    data.update(checkedAt=iso(time.time()), snapshotAt=iso(time.time() - 600), source="poe.ninja")
    return data


class ReaderTests(unittest.TestCase):
    def test_selected_sets_dps_overcap_and_charms(self):
        data = player()
        self.assertEqual(["33570", "47055", "51184"], data["nodes"])
        self.assertEqual(94, data["metrics"]["fire"])
        self.assertEqual(40, data["metrics"]["cold"])
        self.assertEqual(10500, data["metrics"]["dps"])
        self.assertIsNone(data["metrics"]["ehp"])
        self.assertEqual(1, len(data["skills"][0]["supports"]))
        self.assertEqual("Staff", data["items"][-1]["base"])
        self.assertEqual(3, data["items"][-1]["spells"])
        self.assertNotIn("[discard]", json.dumps(data))
        self.assertNotIn("[unused]", json.dumps(data))
        other = parse_export(code(example().replace('mainSocketGroup="1"', 'mainSocketGroup="2"')
                                  .replace('active="true"', 'active="false"')))
        self.assertIsNone(other["metrics"]["dps"])
        self.assertEqual(65, other["metrics"]["cold"])

    def test_adds_campaign_resists_only_when_the_export_left_them_unticked(self):
        def cold(level, ticked):
            config = f'<Config><ConfigSet><Input name="questAct 1Example" boolean="{ticked}"/></ConfigSet></Config>'
            xml = example().replace('level="76"', f'level="{level}"').replace("<Tree ", config + "<Tree ")
            return parse_export(code(xml))["metrics"]["cold"]

        self.assertEqual(55, cold(76, "false"))
        self.assertEqual(40, cold(76, "true"))
        self.assertEqual(40, cold(40, "false"))

    def test_combined_implicit_rune_and_uncertain_modifiers(self):
        data = player()
        self.assertEqual({"fire": 32, "cold": 18, "lightning": 18, "chaos": 0}, data["items"][0]["resists"])
        boots = data["items"][2]
        self.assertEqual((7, 133, 2, ["Iron Rune"]), (boots["resists"]["cold"], boots["es"],
                                                      boots["sockets"], boots["runes"]))
        self.assertTrue(resistance_rolls(["+22% to Fire Resistance while moving"])[1])
        self.assertTrue(resistance_rolls(["+2% to maximum Cold Resistance"])[1])
        self.assertEqual(-9, resistance_rolls(["-9% to Chaos Resistance"])[0]["chaos"])

    def test_only_active_weapon_nodes_skills_and_sockets(self):
        xml = example().replace("<Sockets>", '<WeaponSet1 nodes="47055,33570"/><WeaponSet2 nodes="33570"/><Sockets>')
        xml = xml.replace('<Skill><Gem nameSpec="Dark Effigy"', '<Skill set1="true" set2="false"><Gem nameSpec="Dark Effigy"')
        data = parse_export(code(xml.replace("20% increased Movement Speed", "20% increased Movement Speed\nCorrupted")))
        self.assertEqual(["33570", "51184"], data["nodes"])
        self.assertNotIn("Dark Effigy", [s["name"] for s in data["skills"]])
        self.assertTrue(data["items"][2]["corrupted"])
        self.assertEqual("Staff", data["items"][-1]["base"])

    def test_only_intelligence_allocated_on_the_current_weapon(self):
        xml = example().replace("<Sockets>", '<WeaponSet1 nodes="33570"/><WeaponSet2 nodes="51184"/>'
                                '<Overrides><AttributeOverride intNodes="33570,51184,47055"/></Overrides><Sockets>')
        self.assertEqual(["51184"], parse_export(code(xml))["weaponInt"])

    def test_reject_other_games_bad_inputs_trailing_data_or_zip_bombs(self):
        xml = example()
        for bad in [xml.replace("PathOfBuilding2", "Other"), xml.replace("1_0", "0_4"),
                    xml.replace("Lich", "Other"), xml.replace("Essence Drain", "Other"),
                    xml.replace("10500", "inf"), xml.replace('level="76"', 'level="200"'),
                    "<!DOCTYPE x>" + xml, xml[:-20], " " * (MAX_XML + 10)]:
            with self.assertRaises(ValueError):
                parse_export(code(bad))
        for bad in ["!" + code(xml), "a" * (MAX_CODE + 1), code(xml) + "xyz"]:
            with self.assertRaises((ValueError, zlib.error)):
                parse_export(bad)

    def test_private_configuration_constrains_the_url_and_separates_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            data = {"character": secrets.token_hex(4), "poeNinjaAccount": secrets.token_hex(4),
                    "leagueSlug": SLUG, "tradeLeague": TARGET_LEAGUE}
            write_json(directory / "perfil.json", data)
            key = profile_config(directory)[1]
            write_json(directory / "perfil.json", {**data, "character": secrets.token_hex(4)})
            self.assertNotEqual(key, profile_config(directory)[1])
            for bad in [{"character": "../x"}, {"poeNinjaAccount": "https://invalid"}, {"leagueSlug": "other"}]:
                write_json(directory / "perfil.json", {**data, **bad})
                with self.assertRaises(ValueError):
                    profile_config(directory)

    @patch("local_character.view_page")
    def test_ladder_keeps_only_matching_aggregate_statistics(self, page):
        page.return_value = {"rows": [[76, 900, 8100, None], [76, 1100, 8500, 12000]], "total": 24}
        group = read_ladder(None, 76)
        self.assertEqual({"median": 1000, "count": 2}, group["es"])
        self.assertEqual({"median": 12000, "count": 1}, group["dps"])
        self.assertNotIn("rows", group)
        self.assertIn("min-level=76&max-level=76", group["source"])
        with self.assertRaises(ValueError):
            read_ladder(None, 75)


class PlanTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = read_json(ROOT / "web/public/data/dashboard.json")
        cls.tree = read_json(ROOT / "web/public/data/tree-1.0.json")

    @staticmethod
    def mapping_player():
        data = player()
        data["metrics"].update(fire=49, cold=44, lightning=67, chaos=9, int=155)
        data["nodes"] += ["63074", "10131", "28431", "17788"]
        data["skills"][0]["level"] = 17
        data["skills"][2]["supports"] = [{"name": s} for s in ("Unleash", "Magnified Area II", "Chaotic Freeze")]
        data["items"] = [
            parse_item("ring2", "Rarity: Normal\nSapphire Ring\nImplicits: 1\n+31% to Cold Resistance\n"
                       "+20% to Cold Resistance\n19% increased Cast Speed"),
            parse_item("ring1", "Rarity: Normal\nTopaz Ring\nImplicits: 1\n+32% to Lightning Resistance"),
            parse_item("belt", "Rarity: Normal\nBelt\nCharm Slots: 2\nImplicits: 0\n+28% to Fire Resistance\n"
                       "+13% to Chaos Resistance\n+74 to maximum Life"),
            parse_item("main", "Rarity: Normal\nStaff\nSockets: S S\nRune: Iron Rune\nRune: Iron Rune\n"
                       "Implicits: 0\n+4 to Level of all Chaos Spell Skills"),
            parse_item("amulet", "Rarity: Normal\nGold Amulet\nImplicits: 0\n+2 to Level of all Spell Skills"),
            parse_item("jewel-17788", "Rarity: Normal\nSapphire\nImplicits: 0"),
        ]
        return data

    def test_mapping_preserves_ring_order_and_recomputes_each_purchase(self):
        d = self.mapping_player()
        def replan():
            return make_plan(d, 76, self.base, self.tree, [])
        before = deepcopy(d)
        plan = replan()
        self.assertEqual(before, d)
        self.assertEqual(["jewel", "belt", "ring2"], [b["slot"] for b in plan["buys"] if b.get("mapping")])
        self.assertEqual({"fire": 75, "cold": 75, "lightning": 75, "chaos": 11}, plan["mapping"]["after"])
        self.assertEqual(["37876", "25729", "33093"], plan["steps"][0]["path"])
        self.assertIn("uncut-support-gem-4", plan["supplies"])
        self.assertIn("greater-jewellers-orb", plan["reserve"])
        self.assertNotIn("greater-jewellers-orb", plan["supplies"])
        for b in plan["buys"][:3]:
            q = b["goal"]["query"]
            self.assertTrue(q["filters"]["trade_filters"]["filters"]["fee"]["max"])
            self.assertNotIn("weight2", [s["type"] for s in q["stats"]])
        self.assertEqual("not", plan["buys"][1]["goal"]["query"]["stats"][-1]["type"])
        d["items"][2] = parse_item("belt", "Rarity: Normal\nBelt\nCharm Slots: 2\nImplicits: 0\n"
                                   "+34% to Fire Resistance\n+32% to Cold Resistance\n+16% to Lightning and Chaos Resistances")
        d["metrics"].update(fire=55, cold=76, lightning=83, chaos=12)
        d["items"].append(parse_item("jewel-47055", "Rarity: Normal\nSapphire\nImplicits: 0"))
        later = replan()
        self.assertEqual(["ring2"], [b["slot"] for b in later["buys"] if b.get("mapping")])
        self.assertEqual(50, later["buys"][0]["goal"]["rolls"]["cold"])
        d["metrics"]["fire"] = 79
        self.assertIsNone(replan()["mapping"]["after"])
        self.assertFalse(any(b.get("mapping") for b in replan()["buys"]))

    def test_missing_resists_suggest_swapping_iron_runes(self):
        d = self.mapping_player()
        d["items"].append({**d["items"][0], "slot": "helmet", "runes": ["Greater Iron Rune"], "sockets": 1})
        steps = make_plan(d, 76, self.base, self.tree, [])["steps"]
        self.assertEqual(1, sum(s["title"] == "Cubre resistencias cambiando runas" for s in steps))
        d["items"][-1]["runes"] = []
        steps = make_plan(d, 76, self.base, self.tree, [])["steps"]
        self.assertFalse(any(s["title"] == "Cubre resistencias cambiando runas" for s in steps))

    def test_mapping_does_not_spend_twice_or_break_requirements(self):
        d = self.mapping_player()
        d["items"][0]["attrs"]["int"] = 45
        d["items"][3]["corrupted"] = True
        d["items"][4]["mods"].append("Allocates Hastening Barrier")
        d["skills"][2]["supports"].append({"name": "Rapid Casting II"})
        d["nodes"].append("58932")
        plan = make_plan(d, 76, self.base, self.tree, [])
        self.assertIsNone(plan["mapping"]["after"])
        self.assertFalse(plan["supplies"])
        self.assertFalse(any(s["link"] == "#ascendencia" for s in plan["steps"]))
        d["items"][3].update(corrupted=False, runes=["Hedgewitch Assandra's Rune of Wisdom", "Greater Iron Rune"])
        self.assertFalse(make_plan(d, 76, self.base, self.tree, [])["supplies"])

    def test_mapping_prices_are_separate_and_expire_per_search(self):
        d = self.mapping_player()
        plan = make_plan(d, 76, self.base, self.tree, [])
        now = time.time()
        quotes = {}
        queries = {k for k, _, _ in quote_queue(plan, quotes)}
        for b in plan["buys"][:3]:
            base = b["goal"]["query"]
            parts = dict(currency_queries(b))
            self.assertEqual({"exalted", "chaos", "divine"}, set(parts))
            self.assertIn(signature(base), queries)
            for unit, q in parts.items():
                self.assertIn(signature(q), queries)
                self.assertEqual(q["stats"], base["stats"])
                trade = q["filters"]["trade_filters"]["filters"]
                self.assertEqual({"option": unit}, trade["price"])
                self.assertEqual(trade["fee"], base["filters"]["trade_filters"]["filters"]["fee"])
                age = 2600 if unit == "divine" else 60
                quotes[signature(q)] = {"total": 0, "observedAt": iso(now - age), "sample": []}
            self.assertNotIn("price", base["filters"]["trade_filters"]["filters"])
        view = attach_prices(plan, quotes, now)
        for b in view["buys"][:3]:
            self.assertIsNone(b["goal"]["quote"])
            self.assertIsNone(b["goal"]["byCurrency"]["divine"])
            self.assertEqual(0, b["goal"]["byCurrency"]["chaos"]["total"])
        jewel = plan["buys"][0]
        cheaper = dict(currency_queries(jewel, "wide"))
        self.assertEqual({"exalted", "chaos", "divine"}, set(cheaper))
        self.assertTrue(all(signature(q) in queries for q in cheaper.values()))
        self.assertNotEqual(cheaper, dict(currency_queries(jewel)))
        self.assertEqual({"exalted": None, "chaos": None, "divine": None},
                         view["buys"][0]["wide"]["byCurrency"])
        self.assertNotIn("byCurrency", view["buys"][1]["wide"])
        self.assertNotIn("byCurrency", plan["buys"][0]["goal"])

    def test_low_life_map_path_and_curse_level_are_conditional(self):
        d = self.mapping_player()
        d["nodes"] += ["2999", "62230", "8616", "37876", "25729", "55149", "47759"]
        chains = {"name": "Temporal Chains", "level": 12}
        d["skills"].append({"name": "Blasphemy", "level": 17, "supports": [chains]})
        plan = make_plan(d, 81, self.base, self.tree, [])
        self.assertEqual("temporal-chains", plan["steps"][0]["icon"])
        self.assertEqual("#ascendencia", plan["steps"][1]["link"])
        speed = next(s for s in plan["steps"] if s.get("path"))
        self.assertEqual(["33093"], speed["path"])
        self.assertIn("Caos puro", speed["note"])
        self.assertEqual([], speed["refund"])
        self.assertNotIn("liquid-paranoia", plan["supplies"])
        d["nodes"] += ["33093", "39241", "58932"]
        chains["level"] = 18
        after = make_plan(d, 81, self.base, self.tree, [])
        self.assertFalse(any(s["icon"] == "temporal-chains" or s["link"] == "#ascendencia" for s in after["steps"]))
        self.assertEqual(["36746", "40691", "25893", "51169"], after["steps"][0]["path"])

    def test_full_life_and_single_curse_skip_conditional_branches(self):
        d = self.mapping_player()
        d["nodes"] = [node for stage in self.tree["route"] for node in stage["nodes"]
                      if node not in ("2999", "47759", "4931")]
        d["metrics"]["chaos"] = 75
        self.assertIsNone(next_passive(d, 95, self.base["guide"], self.base["route"], self.tree))
        d["skills"].append({"name": "Blasphemy", "supports": [{"name": "Temporal Chains"}]})
        d["skills"].append({"name": "Despair", "supports": []})
        self.assertEqual(["47759"], next_passive(d, 95, self.base["guide"], self.base["route"], self.tree)[1])

    def test_only_refund_a_spare_terminal_branch_with_enough_intelligence(self):
        tree = {"nodes": {n: [0, 0, 6] for n in "1234567"}, "kinds": {"attribute": 6},
                "edges": [["1","2"], ["2","3"], ["3","4"], ["4","5"], ["5","6"], ["3","7"]]}
        d = {"metrics": {"int": 170, "reqInt": 125}, "nodes": list("1234"), "weaponInt": list("123")}
        path = ["5", "6", "33093"]
        self.assertEqual(list("123"), spare_intelligence(d, tree, path))
        d["nodes"].append("7")
        self.assertFalse(spare_intelligence(d, tree, path))
        d["nodes"].remove("7")
        d["metrics"]["int"] = 150
        self.assertFalse(spare_intelligence(d, tree, path))

    def test_goal_replaces_useful_rolls_not_already_overcapped_values(self):
        data = player()
        ring = data["items"][0]
        goal = replacement(ring, data["metrics"], 76, False)
        self.assertEqual(13, goal["rolls"]["fire"])
        self.assertEqual(75, goal["after"]["fire"])
        self.assertEqual(38, goal["rolls"]["cold"])
        self.assertEqual(60, goal["after"]["cold"])
        self.assertEqual(76, goal["query"]["filters"]["req_filters"]["filters"]["lvl"]["max"])
        filters = goal["query"]["stats"][0]["filters"]
        self.assertIn({"id": "pseudo.pseudo_total_intelligence", "value": {"min": 8}}, filters)
        self.assertEqual(ring, player()["items"][0])
        wide = replacement(ring, data["metrics"], 76, True)
        self.assertGreater(goal["gain"], wide["gain"])
        boots = replacement(data["items"][2], data["metrics"], 76, True)
        self.assertEqual(133, boots["query"]["filters"]["equipment_filters"]["filters"]["es"]["min"])
        self.assertIn({"id": "pseudo.pseudo_increased_movement_speed", "value": {"min": 20}},
                      boots["query"]["stats"][0]["filters"])

    def test_observable_milestones_adapt_to_level_attributes_and_jewel(self):
        data = player()
        first = make_plan(data, 76, self.base, self.tree, [])
        self.assertEqual(1, first["supplies"]["uncut-skill-gem-17"])
        self.assertEqual(1, first["supplies"]["greater-glacial-rune"])
        self.assertIn("jewel", [b["slot"] for b in first["buys"]])
        data["metrics"]["int"] = 180
        second = make_plan(data, 78, self.base, self.tree, [])
        self.assertEqual(2, second["supplies"]["uncut-skill-gem-18"])
        data["skills"][0]["level"] = 18
        data["skills"][1]["level"] = 18
        data["metrics"]["cold"] = 75
        data["items"].append(parse_item("jewel-47055", "Rarity: Normal\nSapphire\nImplicits: 0"))
        data["items"][0]["uncertain"] = True
        final = make_plan(data, 78, self.base, self.tree, [])
        self.assertFalse(final["supplies"])
        self.assertNotIn("jewel", [b["slot"] for b in final["buys"]])
        self.assertNotIn("ring1", [b["slot"] for b in final["buys"]])

    def test_route_uses_real_edges_and_ignores_optional_sacrifice(self):
        data = player()
        tree = {"nodes": dict.fromkeys("1234"), "edges": [["1", "2"], ["2", "3"], ["1", "4"]],
                "route": [{"id": "s1", "nodes": list("1234"), "targets": ["3", "4"]}]}
        route = {"stages": [{"tree": "s1", "levels": [1, 100]}]}
        guide = {"tree": {"notables": [{"id": "3"}, {"id": "4"}]}}
        data["nodes"] = ["1"]
        self.assertEqual(["4"], next_passive(data, 76, guide, route, tree)[1])
        data["nodes"].append("4")
        self.assertEqual(["2", "3"], next_passive(data, 76, guide, route, tree)[1])
        data["nodes"].append("3")
        self.assertIsNone(next_passive(data, 76, guide, route, tree))

    def test_moving_a_ring_or_changing_a_rune_does_not_create_a_sale(self):
        data = player()
        updated = deepcopy(data)
        ring = updated["items"][0]
        ring.update(slot="ring2", mods=["+3% to Cold Resistance"])
        self.assertFalse(previous_gear(data, updated, [], 500000))
        ring["_identity"] = "different"
        prior = previous_gear(data, updated, [], 500000)
        self.assertEqual(1, len(prior))
        self.assertFalse(previous_gear(None, data, prior, 500001))
        self.assertFalse(previous_gear(None, updated, prior, 500000 + 48*3600))


class TradeTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "ritmo.json"
        self.quota = Quota(self.path)

    def test_ip_windows_retry_after_and_blocked_state(self):
        limits = {"X-Rate-Limit-Rules": "Ip", "X-Rate-Limit-Ip": "5:10:60,15:60:300,30:300:1800"}
        for used, delay in [("1:10:0,1:60:0,2:300:0", 0), ("3:10:0,4:60:0,5:300:0", 12),
                            ("1:10:0,9:60:0,10:300:0", 62), ("1:10:0,1:60:0,18:300:0", 302),
                            ("1:10:600,1:60:0,1:300:0", 602)]:
            self.assertEqual(delay, retry_delay({**limits, "x-rate-limit-ip-state": used}, 0))
        self.assertEqual(125, retry_delay({"Retry-After": "123"}, 0))
        stamp = format_datetime(datetime.fromtimestamp(180, timezone.utc), usegmt=True)
        self.assertEqual(122, retry_delay({"Retry-After": stamp}, 60))
        self.assertGreaterEqual(retry_delay({"Retry-After": "bad"}, 0), 1800)
        self.assertGreaterEqual(retry_delay(limits, 0), 1800)

    @patch("local_trade.time.time")
    def test_two_running_clients_respect_the_same_budget(self, now):
        from stage_searches import ValidationQuota
        validator = ValidationQuota(self.path)
        for n in range(MAX_SEARCHES):
            now.return_value = 120000 + n * SPACING
            client, second = (validator, self.quota) if n % 2 else (self.quota, validator)
            client.start()
            with self.assertRaises(TimeoutError):
                second.start()
        self.assertEqual(MAX_SEARCHES, len(Quota(self.path).hits))
        now.return_value += SPACING
        with self.assertRaises(TimeoutError):
            self.quota.start()

    @patch("local_trade.time.time")
    def test_persistent_rate_budget_survives_restarts(self, now):
        for i in range(MAX_SEARCHES):
            now.return_value = 80000 + SPACING*i
            Quota(self.path).start()
            with self.assertRaises(TimeoutError):
                Quota(self.path).start()
        now.return_value = 80000 + MAX_SEARCHES * SPACING
        with self.assertRaises(TimeoutError):
            Quota(self.path).start()
        now.return_value = 80000 + CYCLE + 1
        Quota(self.path).start()
        Quota(self.path).update({"Retry-After": "2500"}, 429)
        self.assertGreaterEqual(Quota(self.path).next_time(now()), now() + 2500)
        self.path.write_text("invalid", encoding="utf-8")
        self.assertGreaterEqual(Quota(self.path).next_time(now()), now() + CYCLE)

    def test_listing_allowlist_and_no_external_target(self):
        price = {"amount": 16, "currency": "chaos"}
        row = {"listing": {"price": price, "fee": 231, "account": "discard", "whisper": "discard"},
               "item": {"id": "discard", "note": "discard"}}
        self.assertEqual([{"unit": "chaos", "price": 16, "gold": 231}],
                         prices([None, {}, row, {"listing": {"price": {"amount": 1, "currency": "other"}}}]))
        for url, q in [("https://invalid/", None), (API + "anything", None), (API + "fetch/test", {})]:
            with self.assertRaises(ValueError):
                read(url, self.quota, q)

    @patch("local_trade.read")
    def test_lookup_does_one_search_one_batch_then_discards_ids(self, send):
        send.side_effect = [{"total": 127, "result": [str(i) for i in range(25)], "id": "unused"},
                            {"result": [{"listing": {"price": {"amount": 1, "currency": "chaos"}}}]}]
        stop = threading.Event()
        with patch.object(stop, "wait", return_value=False):
            result = lookup({"status": {"option": "securable"}}, self.quota, stop)
        self.assertEqual(2, send.call_count)
        self.assertEqual(SEARCH, send.call_args_list[0].args[0])
        self.assertEqual(API + "fetch/0,1,2,3,4,5,6,7,8,9?query=unused&realm=poe2", send.call_args.args[0])
        self.assertNotIn("unused", json.dumps(result))
        self.assertTrue(fresh(result, time.time()))
        self.assertFalse(fresh(result, time.time() + 2401))

    @patch("local_trade.read")
    def test_stop_before_fetch_on_rate_warning(self, send):
        def blocked(*args):
            self.quota.update({"Retry-After": "60"}, 200)
            return {"total": 1, "result": ["one"], "id": "query"}
        send.side_effect = blocked
        with self.assertRaises(TimeoutError):
            lookup({}, self.quota, threading.Event())
        self.assertEqual(1, send.call_count)
        self.assertGreater(Quota(self.path).hold, time.time())


class PanelTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = Path(tmp.name)
        self.stop = threading.Event()
        self.addCleanup(self.stop.set)
        self.state = State("2026/12/11 20:00:00")
        self.dist = ROOT / "web/public"
        self.panel = self.new_panel()

    def new_panel(self):
        return Panel(self.directory, self.state, self.stop, self.dist)

    def test_catalog_tracks_prices_across_restart(self):
        data = deepcopy(self.panel.base)
        data["catalog"] = [{"id": "test", "name": "Test", "history": [], "valueDivine": 3}]
        self.panel.update_market(public_feed(data))
        self.assertEqual(self.new_panel().dashboard()["catalog"], data["catalog"])
        del data["catalog"]
        self.panel.update_market(public_feed(data))
        self.assertEqual(self.new_panel().dashboard()["catalog"], [])

    def test_signals_follow_refresh_correction_and_restart(self):
        data = deepcopy(self.panel.base)
        market = data["market"]
        at = market["generatedAt"]
        market["exchangeAt"] = at
        data["signals"] = build_signals({**market, "items": []}, [], {}, {}, at)
        self.panel.base["market"]["generatedAt"] = "2020-01-01T00:00:00Z"
        self.panel.base["signals"] = {"marketAt": "old"}
        self.panel.update_market(public_feed(data))
        self.assertEqual(self.panel.dashboard()["signals"], data["signals"])
        data["signals"]["discarded"] = {"pocoVolumen": 3}
        self.panel.update_market(public_feed(data))
        self.assertEqual(self.new_panel().dashboard()["signals"], data["signals"])
        del data["signals"]
        self.panel.update_market(public_feed(data))
        self.assertIsNone(self.new_panel().dashboard().get("signals"))

    def test_legacy_feed_refreshes_on_first_use_but_respects_failure_backoff(self):
        legacy = public_feed(self.panel.base)
        del legacy["signals"]
        write_json(self.panel.feed_path, legacy)
        self.panel.status["feed"] = {"ok": iso(time.time()), "next": iso(time.time() + 200)}
        self.panel.persist()
        restored = self.new_panel()
        self.assertIsNone(restored.dashboard().get("signals"))
        self.assertNotIn("next", restored.status.get("feed", {}))
        self.panel.status["feed"]["error"] = "HTTP 429"
        self.panel.persist()
        self.assertIn("next", self.new_panel().status["feed"])

    def test_bad_signals_never_replace_prices_or_expose_extra_fields(self):
        data = deepcopy(self.panel.base)
        market = data["market"]
        market["exchangeAt"] = market["generatedAt"]
        signals = build_signals({**market, "items": []}, [], {}, {}, market["exchangeAt"])
        row = dict(id="test", name="Test", nameEs="Prueba", source=None, category=None,
                   priceDivine=2, startDivine=1, movePct=100, readings=24, volumeDivine=51,
                   largestJumpPct=8, risks=[], confidence="media",
                   exchange=dict(units=25, priceDivine=2, gapPct=0))
        signals["rising"] = [row]
        extra = deepcopy(signals)
        for obj in (extra, extra["rules"], extra["rising"][0], extra["rising"][0]["exchange"]):
            obj["privateTest"] = "hidden"
        self.assertEqual(public_feed({**data, "signals": extra}).get("signals"), signals)
        for bad in (None, {}, {**signals, "marketAt": "old"}, {**signals, "exchangeAt": None},
                    {**signals, "rising": [None]}, {**signals, "rules": []},
                    {**signals, "falling": [{**row, "priceDivine": {"privateTest": 1}}]}):
            feed = public_feed({**data, "signals": bad})
            self.assertEqual(feed["market"], market)
            self.assertIsNone(feed.get("signals"))

    def test_freshness_offline_recovery_and_anonymous_public_data(self):
        self.panel.update_profile(player())
        before = self.panel.snapshot()
        self.assertNotIn("_identity", json.dumps(before))
        def offline():
            raise OSError("private URL")
        self.panel.refresh("profile", 1800, offline, self.panel.update_profile)
        restarted = self.new_panel()
        after = restarted.snapshot()
        self.assertEqual(before["profile"], after["profile"])
        self.assertNotIn("private URL", restarted.cache_path.read_text(encoding="utf-8"))
        self.assertFalse(restarted.usable(time.time() + MAX_AGE))
        self.assertIsNone(restarted.next_quote(time.time() + MAX_AGE))
        self.assertNotIn("profile", restarted.dashboard())
        public = public_ladder({**self.panel.base["ladder"], "profile": player(), "prices": ["private"]})
        self.assertEqual(self.panel.base["ladder"], public)
        self.assertNotIn("profile", public_feed({**self.panel.base, "profile": player()}))
        with self.assertRaises(ValueError):
            public_feed({**self.panel.base, "market": {**self.panel.base["market"], "league": "other"}})

    def test_unusable_cache_does_not_break_service_and_incomplete_update_is_atomic(self):
        for bad in ["{", "null", '{"version": 1, "profile": {}}', '{"version": 1, "status": []}']:
            self.panel.cache_path.write_text(bad, encoding="utf-8")
            self.assertIsNone(self.new_panel().snapshot()["profile"])
        self.panel.update_profile(player())
        before = self.panel.snapshot()
        damaged = player()
        del damaged["metrics"]["fire"]
        with self.assertRaises(KeyError):
            self.panel.update_profile(damaged)
        self.assertEqual(before["profile"], self.panel.snapshot()["profile"])
        with patch("local_panel.write_json", side_effect=OSError()):
            self.panel.persist()
        self.assertTrue(self.panel.snapshot()["cacheError"])
        self.panel.persist()
        self.assertFalse(self.panel.snapshot()["cacheError"])

    def test_fallback_is_retained_until_a_more_recent_export(self):
        self.panel.import_code(code(example()))
        self.panel.update_profile(player())
        self.assertEqual("manual", self.panel.snapshot()["profile"]["source"])
        self.panel.update_profile({**player(), "snapshotAt": iso(time.time() + 1)})
        self.assertEqual("poe.ninja", self.panel.snapshot()["profile"]["source"])
        with self.assertRaises(ValueError):
            self.panel.update_profile({**player(), "level": 60})
        self.assertEqual(76, self.panel.snapshot()["level"])

    def test_level_invalidates_old_quotes_and_ladder(self):
        self.panel.update_profile(player())
        self.panel.ladder = {"level": 76}
        first = self.panel.plan["buys"][0]["goal"]["query"]
        self.panel.quotes[signature(first)] = {"total": 123, "observedAt": iso(time.time()), "sample": []}
        self.assertIsNotNone(self.panel.snapshot()["plan"]["buys"][0]["goal"]["quote"])
        self.state.level = 78
        view = self.panel.snapshot()
        self.assertEqual(78, view["level"])
        self.assertIsNone(view["ladder"])
        self.assertIsNone(view["plan"]["buys"][0]["goal"]["quote"])
        self.assertNotIn(signature(first), self.panel.quotes)
        self.assertEqual(78, view["plan"]["buys"][0]["goal"]["query"]["filters"]["req_filters"]["filters"]["lvl"]["max"])

    def test_fair_rotation_includes_relaxed_queries_and_sales(self):
        self.panel.update_profile(player())
        now = time.time()
        jobs = list(quote_queue(self.panel.plan, {}))
        for key, query, _ in jobs:
            next_job = self.panel.next_quote(now)
            self.assertIsNotNone(next_job)
            k, _ = next_job
            self.assertNotIn(k, self.panel.quotes)
            self.panel.quotes[k] = {"observedAt": iso(now), "total": 0, "sample": []}
            now += 1
        self.assertIsNone(self.panel.next_quote(now))
        self.assertEqual(jobs[0][0], self.panel.next_quote(now + CYCLE)[0])

    def test_rate_limit_keeps_last_valid_price_without_turning_it_into_zero(self):
        self.panel.update_profile(player())
        now = time.time()
        for key, _, _ in quote_queue(self.panel.plan, {}):
            self.panel.quotes[key] = {"observedAt": iso(now - CYCLE - 1), "total": 2, "sample": []}
        with patch("local_panel.lookup", side_effect=HTTPError("", 429, "", {}, None)):
            self.panel.update_trade()
        self.assertEqual("HTTP 429", self.panel.snapshot()["status"]["trade"]["error"])
        self.assertTrue(all(v["total"] == 2 for v in self.panel.quotes.values()))

    def test_no_idle_requests_and_no_stuck_busy_flag_after_restart(self):
        self.assertEqual(0, self.panel.until)
        self.panel.status["feed"] = {"busy": True, "ok": iso(time.time())}
        self.panel.persist()
        restored = self.new_panel()
        self.assertFalse(restored.status["feed"].get("busy"))
        restored.snapshot()
        self.assertGreater(restored.until, time.time())

    def test_http_only_same_origin_no_private_path_and_reject_bad_imports(self):
        dist = self.directory / "public"
        dist.mkdir()
        (dist / "index.html").write_text("<html><head></head></html>", encoding="utf-8")
        self.panel.dist = dist
        server = Server(("127.0.0.1", 0), make_handler(self.panel))
        self.addCleanup(server.server_close)
        thread = threading.Thread(target=server.serve_forever, args=(.02,), daemon=True)
        thread.start()
        self.addCleanup(server.shutdown)
        host = "127.0.0.1:" + str(server.server_port)
        private = {"X-Panel-Local": "1"}
        post = {**private, "Origin": "http://" + host, "Content-Type": "text/plain"}

        def call(path, expected, headers=None, method="GET", body=None):
            conn = HTTPConnection(host, timeout=2)
            try:
                conn.request(method, path, body=body, headers=headers or {})
                response = conn.getresponse()
                self.assertEqual(expected, response.status)
                self.assertIsNone(response.getheader("Access-Control-Allow-Origin"))
                self.assertEqual("no-store", response.getheader("Cache-Control"))
                self.assertEqual("same-origin", response.getheader("Cross-Origin-Resource-Policy"))
                self.assertIn("frame-ancestors 'none'", response.getheader("Content-Security-Policy"))
                return response.read()
            finally:
                conn.close()

        self.assertIn(b"panel-local", call("/", 200))
        for headers in [{}, {**private, "Origin": "null"}, {**private, "Origin": "https://example.invalid"},
                        {**private, "Sec-Fetch-Site": "cross-site"}, {**private, "Host": "example.invalid"},
                        {**private, "Sec-Fetch-Site": "same-site"}]:
            call("/estado", 403, headers)
        call("/estado", 403, private, "OPTIONS")
        for path in ["/perfil.json", "/../perfil.json", "/%2e%2e/perfil.json", "/scripts/level_server.py"]:
            call(path, 404, private)
        call("/importar", 403, private, "POST", code(example()))
        call("/importar", 403, {**post, "Origin": "https://example.invalid"}, "POST", code(example()))
        call("/importar", 400, {**post, "Content-Type": "application/json"}, "POST", code(example()))
        call("/importar", 400, post, "POST", "invalid")
        call("/importar", 400, post, "POST", "a" * (MAX_CODE + 1))
        self.assertIsNone(json.loads(call("/estado", 200, private))["profile"])
        call("/importar", 204, post, "POST", code(example()))
        self.assertEqual("manual", json.loads(call("/estado", 200, private))["profile"]["source"])
        self.assertNotIn("profile", json.loads(call("/data/dashboard.json", 200)))


class SharingTests(unittest.TestCase):
    def test_marks_travel_newest_wins_and_nothing_personal_is_shared(self):
        remote = {"settings": {"trade-lang": {"v": "es", "at": 10.0},
                               "hidden-alerts": {"v": ["vieja"], "at": 1.0},
                               "inventada": {"v": "x", "at": 99.0}}, "quotes": {}}
        sent = []

        def request(method, body=None):
            if method == "GET":
                return deepcopy(remote), "abc"
            sent.append(json.loads(base64.b64decode(body["content"])))
            self.assertEqual(body["sha"], "abc")
            return None, None

        class Fake:
            settings = {"hidden-alerts": {"v": ["nueva"], "at": 5.0}}

            def merge_shared(self, data):
                self.seen = data

            def shared(self):
                return {"settings": self.settings, "quotes": {}}

        self.assertTrue(sync_once(Fake(), request))
        self.assertEqual(sent[0]["settings"]["hidden-alerts"]["v"], ["nueva"])
        self.assertEqual(sent[0]["settings"]["trade-lang"]["v"], "es")
        self.assertEqual(set(sent[0]), {"version", "settings", "quotes"})
        remote.update(sent[0])
        self.assertFalse(sync_once(Fake(), request))

    def test_only_known_preferences_are_accepted(self):
        self.assertTrue(valid_setting("trade-lang", "es"))
        self.assertTrue(valid_setting("uniques-seen", ["The Burden of Shadows"]))
        self.assertTrue(valid_setting("monk-gear", ["Tense Crossbow", "Blackheart"]))
        self.assertTrue(valid_setting("monk-level", 23))
        for key, value in (("trade-lang", "fr"), ("perfil", []), ("hidden-alerts", "x"), ("hidden-alerts", [1]),
                           ("monk-level", 0), ("monk-level", 101), ("monk-level", 7.5), ("monk-level", True),
                           ("monk-level", "23"), ("monk-gear", ["x" * 121]), ("monk-gear", ["x"] * 301)):
            self.assertFalse(valid_setting(key, value))

    def test_installed_server_imports_without_checkout(self):
        from panel_windows import MODULES
        with tempfile.TemporaryDirectory() as folder:
            for name in MODULES:
                shutil.copyfile(ROOT / "scripts" / (name + ".py"), Path(folder) / (name + ".py"))
            result = subprocess.run([sys.executable, "-I", "-B", "-c",
                                     "import sys; sys.path.insert(0, '.'); import level_server"],
                                    cwd=folder, capture_output=True, timeout=15)
            self.assertEqual(result.returncode, 0, result.stderr)

    def test_price_commits_do_not_trigger_a_reinstall(self):
        base = b"100644 blob aaa\tscripts/x.py\n100644 blob bbb\tweb/public/data/dashboard.json\n"
        self.assertEqual(fingerprint(base), fingerprint(base.replace(b"bbb", b"ccc")))
        self.assertNotEqual(fingerprint(base), fingerprint(base.replace(b"aaa", b"ddd")))


class DetectorTests(unittest.TestCase):
    def test_only_matching_level_and_zone_after_cutoff_even_across_rotation(self):
        state = State("2026/12/11 20:00:00")
        token = secrets.token_hex(4)
        state.select(token)
        stamp = "2026/12/12 21:37:05 10 abcd "
        prefix = stamp + "[INFO Client 99] : "
        level = prefix + token + " (Liche) es ahora nivel 78"
        area = stamp + '[DEBUG Client 99] Generating level 70 area "MapTest" with seed 0'
        for line in [level.replace(token, "other"), level.replace("12/12", "12/01"),
                     level.replace(" : ", " : # "), prefix + "other " + level, level + " suffix"]:
            state.feed(line)
        self.assertIsNone(state.snapshot()["level"])
        stop = threading.Event()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "Client.txt"
            watcher = threading.Thread(target=follow, args=([path], state, stop, .01), daemon=True)
            watcher.start()

            def until(check):
                for _ in range(120):
                    if check():
                        return
                    stop.wait(.01)
                self.fail("Timeout following synthetic log")

            try:
                path.write_bytes((area + "\n" + level[:-2]).encode())
                until(lambda: state.snapshot()["area"])
                self.assertIsNone(state.snapshot()["level"])
                with path.open("ab") as log:
                    log.write(b"78\r\n")
                until(lambda: state.snapshot()["level"] == 78)
                path.write_bytes((prefix + token.upper() + " (Lich) is now level 79\n").encode())
                until(lambda: state.snapshot()["level"] == 79)
                state.feed(level)
                result = state.snapshot()
                self.assertEqual(79, result["level"])
                self.assertEqual("MapTest", result["area"]["code"])
                self.assertNotIn(token, json.dumps(result))
                self.assertEqual({"available", "at", "area", "level"}, set(result))
            finally:
                stop.set()
                watcher.join(2)


class MonkSnapshotTests(unittest.TestCase):
    def test_private_summary_is_optional_and_filtered(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            self.assertIsNone(monk_snapshot(root))
            path = root / "pob-automatico" / "status.json"
            path.parent.mkdir()
            path.write_text("{")
            self.assertIsNone(monk_snapshot(root))
            path.write_text(json.dumps({"status": "auth"}))
            self.assertEqual(monk_snapshot(root), {"status": "auth"})
            data = {"status": "busy", "updatedAt": iso(time.time()), "account": "private",
                    "sheet": {"level": 52, "nodes": ["345"], "skills": ["A"], "notes": "private",
                              "items": {"Helmet": "A", "other": "private"}, "stats": {"Life": 800, "B": 4}}}
            path.write_text(json.dumps(data))
            result = monk_snapshot(root)
            self.assertNotIn("private", json.dumps(result))
            self.assertEqual(result["sheet"]["stats"], {"Life": 800})
            self.assertEqual(result["sheet"]["level"], 52)
            data["sheet"]["nodes"] = [None]
            path.write_text(json.dumps(data))
            self.assertIsNone(monk_snapshot(root))


if __name__ == "__main__":
    unittest.main()


