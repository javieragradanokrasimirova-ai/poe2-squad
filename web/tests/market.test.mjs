import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  activeAlerts, bestListing, bestVariant, change, comparable, convert, currencies, goldReturns, liveQuote,
  bestObserved, mapQuery, opportunities, priceCaps, recentSearches, suggest, summaryGains, toMapBuy, tradePayload, trend,
} from "../src/market.ts";
import { materials, minima, splitOffers } from "../src/mapping.ts";

const rates = { divineToExalted: 80, divineToChaos: 20 };
const dashboard = JSON.parse(readFileSync(new URL("../public/data/dashboard.json", import.meta.url), "utf8"));
const ring = dashboard.route.mapBuys.find(b => b.slot === "ring");
const now = new Date().toISOString();
const old = new Date(Date.now() - 86401000).toISOString();
const market = { league: "test", targetLaunchLeague: "test", generatedAt: now, rates };
const listing = (price, unit = "exalted", gold = 10000) => ({ price, unit, gold });
const sample = (...rows) => ({ sample: rows, total: rows.length, observedAt: now });
const item = (slot, cost, gain) => ({
  slot, title: slot, icon: slot, goal: { gain, quote: sample(listing(cost)), query: ring.query, asks: ["goal"] },
  wide: { gain: gain / 2, quote: null, query: ring.wide, asks: ["wide"] },
});

test("ranking is last, preserves level, gold, count/not and each currency cap, with an anonymous fallback", () => {
  for (const row of dashboard.route.mapping) {
    for (const buy of [row, row.alternative].filter(Boolean)) {
      const saved = structuredClone(buy);
      const caps = priceCaps(buy.maxDiv, market);
      const q = buy.query;
      assert.equal(q.filters.trade_filters.filters.fee.max, buy.fee);
      assert.equal(q.stats.some(s => s.type === "weight2"), false);
      if (buy.slot === "jewel") assert.equal(q.stats[1].type, "count");
      if (buy.slot === "belt") assert.equal(q.stats[1].type, "not");
      for (const [i, unit] of currencies.entries()) {
        const withPrice = mapQuery(buy, unit, { wide: false, price: caps[i] });
        const payload = tradePayload(withPrice, 80, buy.ranking);
        const t = payload.query.filters.trade_filters.filters;
        assert.deepEqual(t.price, { option: unit, max: caps[i] });
        assert.equal(t.fee.max, buy.fee);
        assert.equal(payload.query.filters.req_filters.filters.lvl.max, 80);
        assert.equal(payload.query.stats.at(-1).type, "weight2");
        assert.deepEqual(payload.query.stats.slice(0,-1), q.stats);
        assert.deepEqual(payload.sort, { ["statgroup." + q.stats.length]: "desc" });
        assert.deepEqual(tradePayload(withPrice, 80).sort, { price: "asc" });
      }
      assert.equal(tradePayload(q, 80, buy.ranking).query.filters.trade_filters.filters.price, undefined);
      assert.deepEqual(buy, saved);
    }
  }
  assert.deepEqual(priceCaps(1.25, { ...market, generatedAt: old }), [0, 0, 1.25]);
  assert.deepEqual(priceCaps(1.25, market), [100, 25, 1.25]);
});

test("redistribute two offers in either direction without changing gold, charm slots or casting", () => {
  const pair = dashboard.route.mapping.filter(g => g.slot !== "jewel").map(template => ({ template }));
  const saved = structuredClone(pair);
  const [belt, ring] = ["belt", "ring"].map(s => pair.find(g => g.template.slot === s));
  const a = minima(belt), b = minima(ring);
  const result = splitOffers(pair, { slot: "belt", fire: String(a.fire+4), cold: String(a.cold+8) });
  assert.deepEqual(result.other, { fire: b.fire-4, cold: b.cold-8 });
  const adjusted = result.changes.get("ring");
  assert.deepEqual(minima({ template: adjusted }), result.other);
  assert.match(adjusted.asks.join(" "), new RegExp("frío " + result.other.cold + " %"));
  for (const {template} of pair) {
    const changed = result.changes.get(template.slot).query;
    assert.deepEqual(changed.filters, template.query.filters);
    assert.deepEqual(changed.stats.slice(1), template.query.stats.slice(1));
    assert.deepEqual(changed.stats[0].filters.slice(2), template.query.stats[0].filters.slice(2));
  }
  const fromRing = splitOffers(pair, { slot: "ring", fire: String(b.fire+7), cold: "" });
  assert.deepEqual(fromRing.other, { fire: a.fire-7, cold: a.cold });
  assert.equal(splitOffers(pair, { slot: "ring", fire: "", cold: "" }).changes.size, 0);
  for (const fire of ["-1", "3.5", "bad", String(a.fire+b.fire)]) {
    assert.equal(splitOffers(pair, { slot: "belt", fire, cold: "" }), null);
  }
  assert.equal(splitOffers([belt], { slot:"belt", fire:"25", cold:"" }), null);
  assert.deepEqual(pair, saved);
});

test("the shopping list distinguishes future gems, optional sockets and already equipped upgrades", () => {
  const plan = { supplies: { "uncut-support-gem-4": 1 } };
  const character = { metrics: { int: 141 }, skills: [
    { name:"Essence Drain", level:17 }, { name:"Contagion", supports:[{},{},{}] },
  ] };
  const parts = materials(dashboard.route, 76, character, plan);
  assert.equal(parts[1].items[0][0], "greater-jewellers-orb");
  assert.equal(parts[1].optional, true);
  assert.match(parts[2].title, /Al cumplir/);
  assert.equal(parts[2].items[0][0], "uncut-skill-gem-18");
  character.skills[0].level = 18;
  assert.deepEqual(materials(dashboard.route, 80, character, { supplies:{} }), []);
  const mapped = { ...item("ring2", 30, 20), mapping: true };
  mapped.goal.quote = sample();
  mapped.wide.quote = sample(listing(1));
  assert.equal(bestVariant(mapped), mapped.goal);
});

test("the Low Life route skips the full-life anoint even with an older panel plan", () => {
  const plan = { supplies: { "liquid-paranoia": 2, "diluted-liquid-greed": 1 } };
  const profile = { items: [], nodes: [], metrics: { int: 160 }, skills: [] };
  const offered = (c, p) => materials(dashboard.route, 85, c, p).some(s => s.title.includes("Hastening Barrier"));
  assert.equal(offered(undefined, undefined), false);
  assert.equal(offered(profile, plan), true);
  assert.equal(offered({ ...profile, nodes: ["2999"] }, plan), false);
  assert.equal(offered({ ...profile, items: [{ unique: "Coward's Legacy" }] }, plan), false);
});

test("the three independent links preserve item, availability and roll constraints", () => {
  for (const buy of dashboard.route.mapBuys) {
    for (const wide of [false, true]) {
      const initial = structuredClone(wide ? buy.wide : buy.query);
      for (const unit of currencies) {
        const query = mapQuery(buy, unit, { wide, price: 2, fee: 10000 });
        assert.deepEqual(query.filters.trade_filters.filters, { price: { option: unit, max: 2 }, fee: { max: 10000 } });
        assert.deepEqual(query.filters.type_filters, initial.filters.type_filters);
        assert.equal(query.status.option, "securable");
        assert.deepEqual(query.stats, initial.stats);
      }
      assert.deepEqual(wide ? buy.wide : buy.query, initial);
    }
  }
});

test("two rings retain their own computed minima, level and optional caps", () => {
  const first = item("ring1", 10, 4), second = item("ring2", 6, 2);
  second.goal.query = structuredClone(first.goal.query);
  second.goal.query.stats[0].filters[0].value.min += 10;
  second.goal.query.filters.req_filters = { filters: { lvl: { max: 80 } } };
  const expected = structuredClone(second.goal.query);
  const query = mapQuery(toMapBuy(second), "chaos", { wide: false, price: 2, fee: 3000 });
  assert.deepEqual(query.stats, expected.stats);
  assert.notDeepEqual(query.stats, first.goal.query.stats);
  assert.deepEqual(query.filters.req_filters, expected.filters.req_filters);
  assert.deepEqual(query.filters.trade_filters.filters, { price: { option: "chaos", max: 2 }, fee: { max: 3000 } });
  assert.deepEqual(second.goal.query, expected);
  assert.deepEqual(toMapBuy(first).wideAsks, ["wide"]);
  assert.deepEqual(summaryGains({ after: { fire: 90, cold: 88, lightning: 37, chaos: 28 } },
    { fire: 85, cold: 71, lightning: 37, chaos: 25 }), ["Frío +4 %", "Caos +3 %"]);
});

test("convert mixed currency samples and use gold as a tiebreaker", () => {
  assert.equal(convert(30, rates, "chaos", "exalted"), 120);
  assert.equal(convert(0, rates, "divine", "chaos"), 0);
  assert.equal(convert(1, {}, "divine", "chaos"), null);
  assert.equal(convert(null, rates, "divine", "divine"), null);
  const q = sample(listing(4), listing(1, "divine"), listing(1, "chaos", 120), listing(1, "chaos", 400));
  assert.deepEqual(bestListing(q, rates), { ...listing(1, "chaos", 120), amount: 1/20 });
  assert.equal(bestListing(q, rates, "divine").price, 1);
  assert.equal(bestListing(sample(listing(3)), rates, "chaos"), undefined);
  assert.equal(bestListing(sample(), rates), undefined);
  assert.equal(bestListing({ ...q, error: "an error" }, rates), undefined);
  assert.equal(bestListing({ ...q, observedAt: old }, rates), undefined);
});

test("combine fresh currencies without summing duplicate listings or reviving stale deals", () => {
  const rows = recentSearches({ quote: sample(listing(1,"divine")), byCurrency: {
    divine: sample(listing(1,"divine")), chaos: sample(listing(16,"chaos")),
    exalted: { ...sample(listing(1)), observedAt: old },
  } });
  assert.equal(rows.length, 3);
  assert.equal(bestObserved(rows, rates).unit, "chaos");
  assert.equal(bestObserved(rows, rates, "divine").price, 1);
  assert.equal(bestObserved(rows, rates, "exalted"), undefined);
});

test("24h changes use rates at both ends and keep missing hours empty", () => {
  const history = [{ divineToExalted: 40 }, null, rates];
  const item = { id: "example", history: [1, null, .75] };
  assert.deepEqual(trend(item, { history }, "exalted"), [40, null, 60]);
  assert.deepEqual(trend({ ...item, id: "exalted" }, { history }, "exalted"), [1, null, 1]);
  assert.equal(change(item.history), -25);
  assert.equal(change(trend(item, { history }, "exalted")), 50);
  assert.equal(change([null, 1, 2]), null);
  assert.equal(change([1, 2, null]), null);
});

test("stale, fallback and low-volume data cannot become sale signals", () => {
  const item = { id: "example", valueDivine: 1, volumeExalted: 800, history: [2, 1] };
  const watch = [item, { ...item, volumeExalted: 799 }, { ...item, id: "chaos" }, { ...item, history: [null, 1] }];
  assert.deepEqual(opportunities({ market, watch }), [item]);
  for (const state of [{ generatedAt: old }, { isPreLaunchFallback: true }, { league: "different" }]) {
    assert.deepEqual(opportunities({ market: { ...market, ...state }, watch }), []);
  }
});

test("only rank helpful, recent offers from the correct league, including a wider fallback", () => {
  const empty = item("belt", 15, 20), ring = item("ring2", 10, 6), jewel = item("jewel", 1, 200);
  const plan = { buys: [jewel, empty, ring] };
  assert.equal(suggest(plan, market).buy, empty);
  empty.goal.quote = sample();
  assert.equal(suggest(plan, market).buy, ring);
  empty.wide.quote = sample(listing(6));
  assert.equal(bestVariant(empty), empty.wide);
  assert.equal(suggest(plan, market).variant, empty.wide);
  empty.goal.quote = sample(listing(12));
  assert.equal(bestVariant(empty), empty.goal);
  empty.goal.quote.observedAt = old;
  assert.equal(bestVariant(empty), empty.wide);
  assert.equal(suggest(plan, { ...market, league: "other" }).price, undefined);
  assert.equal(suggest(plan, { ...market, generatedAt: old }).price, undefined);
  assert.equal(suggest({buys: [jewel]}, market), undefined);
});

test("profit measures include costs and never divide by zero", () => {
  assert.deepEqual(goldReturns(2, 5000, 30), { perGold: 4, perHour: 4 });
  assert.deepEqual(goldReturns(-1, 10000, 60), { perGold: -1, perHour: -1 });
  assert.deepEqual(goldReturns(1, 0, 0), { perGold: null, perHour: null });
});

test("a sale band needs five recent listings and skips the cheapest two", () => {
  const q = sample(...[1, 2, 4, 7, 9].map(n => listing(n)));
  assert.deepEqual(comparable(q).map(v => v.price), [4, 7, 9]);
  assert.deepEqual(comparable(sample(...q.sample.slice(0, 4))), []);
  assert.deepEqual(comparable({ ...q, observedAt: old }), []);
  assert.equal(liveQuote({ ...q, observedAt: "invalid date" }), null);
  assert.equal(liveQuote({ ...q, observedAt: new Date(Date.now() - 41 * 60000).toISOString() }), null);
});

test("public assets contain only aggregate comparisons", () => {
  assert.deepEqual(Object.keys(dashboard.ladder).sort(), ["groups","league","observedAt","source"].sort());
  assert.equal(dashboard.profile, undefined);
  assert.equal(dashboard.plan, undefined);
  assert.equal(dashboard.ladder.prices, undefined);
});

test("alerts cross date boundaries even while the page is left open", () => {
  const alert = { createdAt: "2026-12-13T10:00:00+01:00", expiresAt: "2026-12-13T11:00:00+01:00" };
  assert.deepEqual(activeAlerts([alert], Date.parse("2026-12-13T08:59:59Z")), []);
  assert.deepEqual(activeAlerts([alert], Date.parse("2026-12-13T09:00:00Z")), [alert]);
  assert.deepEqual(activeAlerts([alert], Date.parse("2026-12-13T10:00:00Z")), []);
});
