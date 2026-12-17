import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MONK_GEAR, MONK_STAGES, campaignArea, changeAt, clampLevel, gearPlan, gearStatus, kindLabel, knownMarks, monkQuery, nextChange, stageIndex,
} from "../src/monk.ts";
import { tradeUrl } from "../src/market.ts";

// The table and link builder of the page before this change.
const before = [
  [1, "Makeshift Crossbow", "Makeshift Crossbow"], [1, "Seven-League Step"], [1, "The Wanderer"], [1, "Blackheart"],
  [1, "Midnight Braid"], [1, "Painter's Servant"], [5, "Rampart Raptor", "Tense Crossbow"], [5, "Greymake"],
  [8, "Surefooted Sigil"], [27, "Thrillsteel"], [38, "Rampart Raptor", "Runeforged Tense Crossbow"],
  [55, "Rampart Raptor", "Runemastered Tense Crossbow"], [55, "Eventide Petals"],
];
const league = "Conquerors of Wraeclast";
const oldLink = ([min, en, type]) => tradeUrl(league, "en",
  { status: { option: "securable" }, name: en === "Makeshift Crossbow" ? undefined : en, type, stats: [] }, min);

test("saved monk marks keep working: same keys, same pieces, same order", () => {
  assert.deepEqual(MONK_GEAR.map(g => g.key), before.map(([, en, type]) => type ?? en));
  assert.deepEqual(MONK_GEAR.map(g => [g.level, g.en]), before.map(([level, en]) => [level, en]));
  assert.equal(new Set(MONK_GEAR.map(g => g.key)).size, MONK_GEAR.length);
});

test("buy links are the same instant-buyout searches as before", () => {
  MONK_GEAR.forEach((item, i) => {
    assert.equal(tradeUrl(league, "en", monkQuery(item), item.level), oldLink(before[i]), item.key);
  });
  const url = tradeUrl(league, "en", monkQuery(MONK_GEAR[6]), 5);
  assert.match(url, /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/Conquerors%20of%20Wraeclast\?q=/);
  const payload = JSON.parse(decodeURIComponent(url.split("?q=")[1]));
  assert.deepEqual(payload.query.status, { option: "securable" });
  assert.equal(payload.query.name, "Rampart Raptor");
  assert.equal(payload.query.type, "Tense Crossbow");
  assert.equal(payload.query.filters.req_filters.filters.lvl.max, 5);
});

test("the stage follows the level", () => {
  const cases = [[1, 0], [4, 0], [5, 1], [7, 1], [8, 2], [9, 2], [10, 3], [21, 3], [22, 4], [27, 5], [38, 6], [54, 6], [55, 7], [100, 7]];
  for (const [level, index] of cases) assert.equal(stageIndex(level), index, "level " + level);
  assert.equal(MONK_STAGES.length, 8);
});

test("the next change names the level, the pieces, the skills and what they replace", () => {
  const first = nextChange(1);
  assert.equal(first.level, 5);
  assert.deepEqual(first.gear.map(g => g.key), ["Tense Crossbow", "Greymake"]);
  assert.deepEqual(first.replaces.map(g => g.key), ["Makeshift Crossbow"]);
  assert.equal(first.stage.short, "Ballesta");
  const herald = nextChange(9);
  assert.equal(herald.level, 10);
  assert.deepEqual(herald.skills.map(s => s.en), ["Herald of Ice"]);
  assert.equal(nextChange(26).level, 27);
  assert.deepEqual(nextChange(26).replaces.map(g => g.key), ["Greymake"]);
  const palm = nextChange(40);
  assert.equal(palm.level, 41);
  assert.equal(palm.stage, null);
  assert.deepEqual(palm.skills.map(s => s.en), ["Shattering Palm"]);
  assert.deepEqual(nextChange(54).gear.map(g => g.key), ["Runemastered Tense Crossbow", "Eventide Petals"]);
  assert.equal(nextChange(55), null);
  assert.equal(changeAt(38).replaces[0].key, "Tense Crossbow");
});

test("replaced pieces leave the list; marked pieces stay marked", () => {
  const byKey = Object.fromEntries(MONK_GEAR.map(g => [g.key, g]));
  assert.equal(gearStatus(byKey["Makeshift Crossbow"], 5, [], null), "past");
  assert.equal(gearStatus(byKey["Makeshift Crossbow"], 4, [], 5), "now");
  assert.equal(gearStatus(byKey.Greymake, 27, ["Greymake"], null), "past");
  assert.equal(gearStatus(byKey.Greymake, 10, ["Greymake"], 22), "owned");
  assert.equal(gearStatus(byKey.Thrillsteel, 20, [], 22), "later");
  assert.equal(gearStatus(byKey.Thrillsteel, 26, [], 27), "next");
});

test("the plan puts priority pieces first and keeps optional ones apart", () => {
  const plan = gearPlan(1, []);
  assert.deepEqual(plan.now.map(g => g.kind), ["core", "core", "core", "core", "core", "optional"]);
  assert.equal(plan.now.at(-1).key, "Painter's Servant");
  assert.deepEqual(plan.next.map(g => g.key), ["Tense Crossbow", "Greymake"]);
  assert.equal(plan.past.length, 0);
  const later = gearPlan(30, ["Blackheart", "Greymake", "Unknown"]);
  assert.deepEqual(later.owned.map(g => g.key), ["Blackheart"]);
  assert.deepEqual(later.past.map(g => g.key), ["Makeshift Crossbow", "Greymake"]);
  assert.equal(later.now.some(g => g.key === "Tense Crossbow"), true);
  const total = Object.values(later).reduce((n, list) => n + list.length, 0);
  assert.equal(total, MONK_GEAR.length);
  assert.deepEqual(knownMarks(["Blackheart", "Unknown", "Greymake"]), ["Blackheart", "Greymake"]);
  assert.deepEqual([kindLabel("core"), kindLabel("optional"), kindLabel("transition")], ["Prioritario", "Opcional", "Transición"]);
});

test("levels are whole numbers from 1 to 100", () => {
  assert.deepEqual([0, -3, 1, 7.9, 100, 101, NaN].map(clampLevel), [1, 1, 1, 7, 100, 100, 1]);
});

test("only a recent campaign zone suggests a level", () => {
  const now = Date.parse("2026-12-17T12:00:00Z");
  const at = (minutes) => new Date(now - minutes * 60000).toISOString();
  assert.deepEqual(campaignArea({ code: "G2_town", level: 17, at: at(5) }, now), { act: 2, level: 17 });
  assert.equal(campaignArea({ code: "MapBluff", level: 70, at: at(5) }, now), null);
  assert.equal(campaignArea({ code: "G3_1", level: 30, at: at(91) }, now), null);
  assert.equal(campaignArea({ code: "G3_1", level: 30, at: at(-6) }, now), null);
  assert.equal(campaignArea({ code: "G3_1", level: 0, at: at(1) }, now), null);
  assert.equal(campaignArea(null, now), null);
});
