import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  activeAlerts, bestListing, bestVariant, change, comparable, convert, currencies, goldReturns, liveQuote,
  mapQuery, opportunities, suggest, summaryGains, toMapBuy, trend,
} from "../src/market.ts";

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
