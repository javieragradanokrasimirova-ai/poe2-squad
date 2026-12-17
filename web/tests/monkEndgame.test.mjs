import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  ASCENDANCY, BUDGETS, CI_CRITERIA, ENDGAME_STAGES, GEAR_SLOTS, OBSERVED, PURCHASES, SECTIONS, SKILL_SETUPS, SUPPORTS, TOTAL_POINTS,
  TRANSITION_STEPS, VERIFIED_STATS, emptyProgress, fieldVerdict, activeSupports, gemIssues, limitQuery, nextPurchase, normalizeProgress,
  pointsAtLevel, purchasesFor, routeProgress, stageForLevel, toggle, transitionVerdict, voranaVerdict,
} from "../src/monkEndgame.ts";
import { tradeUrl } from "../src/market.ts";
import { parsePlace } from "../src/nav.ts";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const monk = read("../public/data/monk-tree-1.0.json");
const web = read("../public/data/tree-1.0.json");
const league = "Conquerors of Wraeclast";

function adjacency(edges) {
  const adj = new Map();
  for (const [a, b] of edges) {
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a).add(b);
    adj.get(b).add(a);
  }
  return adj;
}

test("the generated route follows the official 1.0 tree one connected point at a time", () => {
  assert.equal(monk.version, "1.0.0");
  assert.equal(monk.source, web.source, "same export as the Lich tree");
  assert.equal(monk.start, "44683");
  const adj = adjacency(web.edges);
  const allocated = new Set([monk.start]);
  const starts = new Set(Object.entries(web.nodes).filter(([, n]) => n[2] === 5).map(([id]) => id));
  for (const stage of monk.stages) {
    for (const id of stage.nodes) {
      assert.ok(web.nodes[id], id + " exists in tree-1.0.json");
      assert.notEqual(web.nodes[id][2], 4, id + " is not a mastery");
      assert.ok(!starts.has(id), id + " is not a class start");
      assert.ok(!allocated.has(id), id + " only once");
      assert.ok([...adj.get(id) ?? []].some(n => allocated.has(n)), stage.id + ": " + id + " touches an allocated point");
      allocated.add(id);
    }
    assert.equal(allocated.size - 1, stage.points, stage.id + " cumulative points");
    assert.equal(stage.budget, stage.level - 1 + stage.questPoints);
    assert.ok(stage.points <= stage.budget, stage.id + " fits the budget");
  }
  assert.deepEqual(monk.stages.map(s => [s.id, s.level, s.points, s.budget]),
    [["n55", 55, 62, 70], ["n65", 65, 80, 88], ["n80", 80, 97, 103], ["n95", 95, 117, 118]]);
  assert.equal(TOTAL_POINTS, 117);
  // Chaos Inoculation connects once the 80 stage is in.
  const [via, ci] = monk.chaosInoculation.nodes;
  assert.equal(monk.chaosInoculation.after, "n80");
  assert.equal(web.nodes[ci][4], "Chaos Inoculation");
  assert.ok([...adj.get(via)].some(n => allocated.has(n)));
  assert.ok(adj.get(ci).has(via));
});

test("names and stats come from the export with the Monk's overrides", () => {
  for (const stage of monk.stages) for (const id of stage.nodes) {
    assert.equal(monk.info[id][1], web.nodes[id][4], id);
    assert.deepEqual(monk.info[id][2], web.nodes[id][5], id);
  }
});

test("the notables in the guide are exactly the notables of each generated stage, in order", () => {
  assert.deepEqual(ENDGAME_STAGES.map(s => s.id), monk.stages.map(s => s.id));
  for (const [i, stage] of ENDGAME_STAGES.entries()) {
    const generated = monk.stages[i].nodes.filter(id => [1, 2].includes(monk.info[id][0]));
    assert.deepEqual(stage.notables.map(([id]) => id), generated, stage.id);
    for (const [id, en, why] of stage.notables) {
      assert.equal(monk.info[id][1], en, id);
      assert.ok(why.length > 8);
    }
    assert.equal(stage.level, monk.stages[i].level);
  }
});

test("the eight ascendancy points connect from the Martial Artist start in the guide's order", () => {
  const asc = monk.ascendancy;
  assert.equal(asc.name, "Martial Artist");
  assert.equal(asc.order.length, 8);
  const adj = adjacency(asc.edges);
  const taken = new Set([asc.start]);
  for (const id of asc.order) {
    assert.ok(asc.nodes[id], id);
    assert.ok([...adj.get(id)].some(n => taken.has(n)), id + " connects");
    taken.add(id);
  }
  assert.deepEqual(ASCENDANCY.map(a => [a.via, a.id]), [0, 2, 4, 6].map(i => [asc.order[i], asc.order[i + 1]]));
  assert.deepEqual(ASCENDANCY.map(a => asc.nodes[a.id][4]), ASCENDANCY.map(a => a.en));
});

test("the stage follows the level and the point budget uses the quest points of the route", () => {
  const cases = [[1, "n55"], [54, "n55"], [55, "n55"], [64, "n55"], [65, "n65"], [79, "n65"], [80, "n80"], [95, "n95"], [100, "n95"]];
  for (const [level, id] of cases) assert.equal(stageForLevel(level).id, id, "level " + level);
  assert.equal(pointsAtLevel(40), null);
  assert.equal(pointsAtLevel(55), 70);
  assert.equal(pointsAtLevel(65), 88);
  assert.equal(pointsAtLevel(95), 118);
});

test("the player's pointer names the next points and their stage", () => {
  const start = routeProgress(monk, 0, 3);
  assert.equal(start.done, 0);
  assert.equal(start.total, 117);
  assert.deepEqual(start.next, monk.stages[0].nodes.slice(0, 3));
  assert.equal(start.stage.id, "n55");
  assert.equal(routeProgress(monk, 62).stage.id, "n65");
  assert.equal(routeProgress(monk, 500).done, 117);
  assert.equal(routeProgress(monk, 500).stage, null);
  assert.deepEqual(routeProgress(monk, 500).next, []);
  assert.equal(routeProgress(monk, -4).done, 0);
});

test("gem links are legal: five supports at most, one per category, each lineage gem once", () => {
  assert.deepEqual(gemIssues(), []);
  for (const setup of SKILL_SETUPS) for (const name of setup.supports) assert.ok(SUPPORTS[name], name);
  const buttons = SKILL_SETUPS.filter(s => s.kind === "button" || s.kind === "optional");
  assert.ok(buttons.length <= 5);
  const palm = SKILL_SETUPS.find(s => s.en === "Shattering Palm");
  assert.ok(palm.supports.includes("Rapid Attacks II"), "the manager keeps Rapid Attacks II");
  assert.ok(!palm.supports.includes("Rigwald's Ferocity"));
  assert.deepEqual(SUPPORTS["Rigwald's Ferocity"].categories, SUPPORTS["Rapid Attacks II"].categories);
  assert.ok(SUPPORTS["Vorana's Siege"].categories.includes(SUPPORTS["Magnified Area II"].categories[0]));
  assert.equal(palm.swap.from, "Magnified Area II");
  const zenith = SKILL_SETUPS.find(s => s.en === "Midnight Zenith");
  assert.ok(!zenith.supports.includes("Elemental Armament II"), "the Zenith is not an attack");
  // The checker catches what it should.
  const twoAreas = [{ ...palm, supports: ["Magnified Area II", "Vorana's Siege"], swap: undefined }];
  assert.match(gemIssues(twoAreas)[0].problem, /categoría/);
  const lineageTwice = [{ ...palm, id: "a", supports: ["Ailith's Chimes"], swap: undefined }, { ...palm, id: "b", supports: ["Ailith's Chimes"], swap: undefined }];
  assert.match(gemIssues(lineageTwice)[0].problem, /otra habilidad/);
  const six = [{ ...palm, supports: [...palm.supports, "Cold Mastery"], swap: undefined }];
  assert.ok(gemIssues(six).some(i => /cinco/.test(i.problem)));
  const many = Array.from({ length: 6 }, (_, i) => ({ id: "b" + i, es: "x", en: "x", kind: "button", role: "", supports: [] }));
  assert.ok(gemIssues(many).some(i => /botones/.test(i.problem)));
});

test("purchases use instant buyout and only verified trade2 filters", () => {
  const categories = new Set(["weapon.warstaff", "armour.gloves", "armour.boots", "armour.chest", "accessory.ring"]);
  for (const p of PURCHASES) {
    assert.ok(BUDGETS.some(b => b.div >= p.tier), p.id + " has a budget");
    if (p.where !== "trade") { assert.equal(p.variants.length, 0, p.id); continue; }
    assert.ok(p.variants.length > 0, p.id);
    for (const v of p.variants) {
      assert.deepEqual(v.query.status, { option: "securable" }, v.id);
      for (const group of v.query.stats) for (const f of group.filters) assert.ok(VERIFIED_STATS.has(f.id), v.id + ": " + f.id);
      const cat = v.query.filters?.type_filters?.filters?.category?.option;
      if (cat) assert.ok(categories.has(cat), v.id + ": " + cat);
      if (!v.query.name) assert.equal(v.query.filters.type_filters.filters.rarity.option, "nonunique", v.id);
      if (v.observed) {
        assert.ok(Date.parse(v.observed.at) <= Date.parse("2026-12-17T20:00:00Z"), v.id + " is a dated observation");
        assert.match(v.observed.text, /dic/);
      }
    }
  }
  // The crit filter of the weapon is the final value: above the ≈21,6 % ceiling there are no results.
  for (const v of PURCHASES.find(p => p.id === "staff").variants) assert.ok(v.query.filters.equipment_filters.filters.crit.min <= 21);
  // Lineage gems are not listed on trade2.
  for (const id of ["ailith", "rigwald"]) assert.equal(PURCHASES.find(p => p.id === id).where, "exchange");
  assert.ok(PURCHASES.find(p => p.id === "rigwald").avoid);
  assert.ok(Date.parse(OBSERVED.trade) < Date.parse("2026-12-18T00:00:00Z"));
});

test("trade links carry the level, the price cap in exalted equivalent and the Gold fee", () => {
  const staff = PURCHASES.find(p => p.id === "staff").variants[1].query;
  const url = tradeUrl(league, "en", limitQuery(staff, { maxDiv: 5, divineToExalted: 260.9, maxGold: 60000 }), 70);
  assert.match(url, /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/Conquerors%20of%20Wraeclast\?q=/);
  const payload = JSON.parse(decodeURIComponent(url.split("?q=")[1]));
  assert.deepEqual(payload.sort, { price: "asc" });
  const f = payload.query.filters;
  assert.deepEqual(f.trade_filters.filters, { price: { max: 1304 }, fee: { max: 60000 } });
  assert.equal(f.req_filters.filters.lvl.max, 70);
  assert.deepEqual(f.equipment_filters.filters, { pdps: { min: 380 }, crit: { min: 20 } });
  assert.equal(f.type_filters.filters.category.option, "weapon.warstaff");
  // Without a current rate the price cap is dropped rather than limited to one currency.
  assert.equal(limitQuery(staff, { maxDiv: 5, divineToExalted: null }), staff);
  assert.deepEqual(limitQuery(staff, { maxDiv: 5, divineToExalted: null, maxGold: 1000 }).filters.trade_filters.filters, { fee: { max: 1000 } });
  assert.equal(limitQuery(staff, {}), staff);
});

test("the budget decides what to buy, priority first, discouraged and done last", () => {
  const cheap = purchasesFor(1, 55).map(p => p.id);
  assert.deepEqual(cheap, ["petals", "staff", "gloves", "maligaro", "ailith"]);
  const all = purchasesFor(100, 95, ["staff"]).map(p => p.id);
  assert.equal(all.at(-1), "rigwald");
  assert.ok(all.indexOf("staff") > all.indexOf("jewels"));
  assert.equal(nextPurchase(1, 55, []).id, "petals");
  assert.equal(nextPurchase(1, 55, ["petals"]).id, "staff");
  assert.equal(nextPurchase(1, 70, ["petals", "staff", "gloves", "maligaro"]).id, "ailith");
  assert.equal(nextPurchase(1, 60, ["petals", "staff", "gloves", "maligaro"]), null);
  assert.ok(!purchasesFor(100, 100).some(p => p.avoid && nextPurchase(100, 100, []) === p));
});

test("the reversible switch test only says switch when both times favour the palm", () => {
  assert.equal(transitionVerdict({}).state, "missing");
  const fast = { crossGroups: 30, palmGroups: 20, crossBoss: 60, palmBoss: 45 };
  for (const level of [40, 41, 54]) assert.equal(transitionVerdict(fast, level).state, "wait");
  assert.equal(transitionVerdict(fast, 55).state, "go");
  assert.equal(transitionVerdict({ crossGroups: 30, palmGroups: 25, crossBoss: 60 }).state, "missing");
  assert.equal(transitionVerdict({ crossGroups: 30, palmGroups: 25, crossBoss: 60, palmBoss: 60 }).state, "go");
  assert.equal(transitionVerdict({ crossGroups: 30, palmGroups: 35, crossBoss: 60, palmBoss: 70 }).state, "wait");
  const mixed = transitionVerdict({ crossGroups: 30, palmGroups: 25, crossBoss: 60, palmBoss: 80 });
  assert.equal(mixed.state, "mixed");
  assert.match(mixed.text, /crítico/);
  assert.equal(transitionVerdict({ crossGroups: 0, palmGroups: 25, crossBoss: 60, palmBoss: 60 }).state, "missing");
});

test("the field test applies the report's rules and never recommends Rigwald for damage", () => {
  assert.equal(fieldVerdict({}).state, "missing");
  assert.equal(fieldVerdict({ jumps: 2, waves: 4 }).state, "go");
  const weak = fieldVerdict({ jumps: 3, waves: 4 });
  assert.equal(weak.state, "wait");
  assert.match(weak.advice.join(" "), /bastón primero/);
  assert.match(weak.advice.join(" "), /no lo arregla/);
  const crit = fieldVerdict({ jumps: 2, waves: 9 });
  assert.equal(crit.state, "wait");
  assert.match(crit.advice.join(" "), /45 %/);
  assert.equal(fieldVerdict({ jumps: 2, waves: 6 }).state, "mixed");
  assert.match(fieldVerdict({ jumps: 2, waves: 4, manaEmpty: true }).advice[0], /Combate cercano/);
  assert.match(voranaVerdict(40, 30), /Vorana gana/);
  assert.match(voranaVerdict(30, 40), /no pierde/);
  assert.equal(voranaVerdict(null, 30), null);
});

test("stored progress is repaired instead of trusted", () => {
  assert.deepEqual(normalizeProgress(null), emptyProgress());
  assert.deepEqual(normalizeProgress("roto"), emptyProgress());
  const repaired = normalizeProgress({
    points: 999, ascendancy: -3, ci: [true, "sí"], gear: ["weapon", "weapon", "nada"], buys: ["staff", 7], steps: ["set2", "x"],
    transition: { crossGroups: 30.04, palmGroups: -1, crossBoss: "60", palmBoss: Infinity },
    field: { jumps: 2, waves: 999, manaEmpty: "sí" }, decision: "otra", budget: "b99",
  });
  assert.equal(repaired.points, 117);
  assert.equal(repaired.ascendancy, 0);
  assert.deepEqual(repaired.ci, [true, false, false]);
  assert.deepEqual(repaired.gear, ["weapon"]);
  assert.deepEqual(repaired.buys, ["staff"]);
  assert.deepEqual(repaired.steps, ["set2"]);
  assert.deepEqual(repaired.transition, { crossGroups: 30, palmGroups: null, crossBoss: null, palmBoss: null });
  assert.deepEqual(repaired.field, { jumps: 2, waves: null, manaEmpty: false, magnified: null, vorana: null });
  assert.equal(repaired.decision, null);
  assert.equal(repaired.budget, "b10");
  assert.equal(normalizeProgress({ decision: "palma", ascendancy: 8 }).decision, "palma");
  assert.equal(normalizeProgress({ ascendancy: 12 }).ascendancy, 8);
  assert.deepEqual(toggle(["a"], "a"), []);
  assert.deepEqual(toggle([], "a"), ["a"]);
  assert.equal(CI_CRITERIA.length, 3);
  assert.ok(GEAR_SLOTS.every(g => !g.buy || PURCHASES.some(p => p.id === g.buy)), "gear links point to purchases");
  assert.equal(new Set(TRANSITION_STEPS.map(s => s.id)).size, TRANSITION_STEPS.length);
});

test("every section anchor opens the Palma y mapas tab", () => {
  for (const s of SECTIONS) {
    const place = parsePlace("?vista=liche", "#" + s.id, "liche");
    assert.deepEqual([place.route, place.tab, place.explicit], ["monje", "monje-mapas", true], s.id);
  }
  const buy = parsePlace("?vista=liche", "#monje-mapas-compra-staff", "liche");
  assert.equal(buy.tab, "monje-mapas");
});

test("monk endgame texts are PoE2 only, Spanish with English names and without emojis", () => {
  const files = ["../src/monkEndgame.ts", "../src/components/monk/MonkEndgame.tsx", "../src/components/monk/MonkTree.tsx", "../public/data/monk-tree-1.0.json"];
  const text = files.map(f => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
  const blacklist = new URL("../../knowledge/poe1-blacklist.json", import.meta.url);
  if (existsSync(blacklist)) {
    for (const term of JSON.parse(readFileSync(blacklist, "utf8")).forbiddenTerms) {
      assert.doesNotMatch(text, new RegExp(term.pattern, "i"), term.id);
    }
  }
  assert.doesNotMatch(text, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u);
  for (const p of PURCHASES) assert.ok(p.es && p.en, p.id);
  for (const s of Object.values(SUPPORTS)) assert.ok(s.es && s.en && s.es !== s.en, s.en);
});

test("boss swap waits for Vorana's level and leaves mapping unchanged", () => {
  const palm = SKILL_SETUPS.find(s => s.id === "palm");
  assert.deepEqual(activeSupports(palm, true, 64), palm.supports);
  const links = activeSupports(palm, true, 65);
  assert.ok(links.includes("Vorana's Siege"));
  assert.ok(!links.includes("Magnified Area II"));
  assert.ok(activeSupports(palm, false, 95).includes("Magnified Area II"));
});
