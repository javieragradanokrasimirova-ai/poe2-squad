import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  activeAlerts, change, cheapest, convert, currencies, elementalMinimums, goldReturns, mapQuery,
  observedPrices, opportunities, replacement, ringRolls, runesNeeded, supplies, trend,
} from "../src/market.ts";

const rates = { divineToExalted: 80, divineToChaos: 20 };
const dashboard = JSON.parse(readFileSync(new URL("../public/data/dashboard.json", import.meta.url), "utf8"));
const ring = dashboard.route.mapBuys.find(b => b.slot === "ring");
const now = new Date().toISOString();
const old = new Date(Date.now() - 86401000).toISOString();
const market = { league: "test", targetLaunchLeague: "test", generatedAt: now, rates };
const listing = price => ({ price, gold: 10000 });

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

test("ring calculations distinguish lost rolls, empty slots and temporary protection", () => {
  const profile = { fire: 47, cold: 45, lightning: 68, chaos: 18, coldBuff: 25 };
  const removed = { fire: 0, cold: 30, lightning: 0, chaos: 0 };
  const target = ringRolls(ring.query);
  assert.deepEqual(target, { fire: 34, cold: 45, lightning: 0, chaos: 16 });
  const result = replacement(profile, removed, target, 0);
  assert.deepEqual(result, { fire: 81, cold: 60, lightning: 68, chaos: 34 });
  assert.equal(runesNeeded(profile.cold), 2);
  assert.equal(runesNeeded(result.cold), 1);
  assert.equal(runesNeeded(replacement(profile, removed, target, 1).cold), 0);
  assert.deepEqual(elementalMinimums(profile, removed, 1, 16), { fire: 28, cold: 42, lightning: 7, chaos: 16 });
  assert.equal(elementalMinimums(profile, removed, 4, 12).cold, 0);
  const custom = { fire: 0, cold: 50, lightning: 7, chaos: 15 };
  const query = mapQuery(ring, "chaos", { wide: false, ring: custom });
  assert.deepEqual(ringRolls(query), custom);
  assert.equal(query.stats[0].filters.length, 3);
  assert.deepEqual(query.filters.trade_filters.filters, { price: { option: "chaos" } });
});

test("conversion respects missing rates and quotes in the seller's currency", () => {
  assert.equal(convert(30, rates, "chaos", "exalted"), 120);
  assert.equal(convert(0, rates, "divine", "chaos"), 0);
  assert.equal(convert(1, {}, "divine", "chaos"), null);
  assert.equal(convert(null, rates, "divine", "divine"), null);
  assert.deepEqual(cheapest([3, 1, 1].map(listing), rates), { price: 3, unit: "exalted", div: 3/80 });
  assert.equal(cheapest([null, listing(30), listing(1)], rates).unit, "divine");
  assert.equal(cheapest([null, null, null], rates), undefined);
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

test("manual samples expire or disappear on a different level or league", () => {
  const wide = [null, listing(30), listing(1)];
  const ladder = { league: "test", profile: { level: 71 }, prices: { ring: { observedAt: now, wide } } };
  const read = (sample, level = 71) => observedPrices({ market, ladder: sample }, "ring", true, level);
  assert.deepEqual(read(ladder), wide);
  assert.equal(read(ladder, 72), undefined);
  assert.equal(read({ ...ladder, prices: { ring: { ...ladder.prices.ring, observedAt: old } } }), undefined);
  assert.equal(read({ ...ladder, league: "other" }), undefined);
});

test("profit measures include costs and never divide by zero", () => {
  assert.deepEqual(goldReturns(2, 5000, 30), { perGold: 4, perHour: 4 });
  assert.deepEqual(goldReturns(-1, 10000, 60), { perGold: -1, perHour: -1 });
  assert.deepEqual(goldReturns(1, 0, 0), { perGold: null, perHour: null });
});

test("the shopping and sales lists follow progress and level together", () => {
  const player = { level: 71, cold: 45 };
  const done = ["runes", "gems-17", "perfect"];
  assert.equal(supplies(dashboard.route, player, []).length, 4);
  assert.deepEqual(supplies(dashboard.route, player, done), []);
  assert.deepEqual(supplies(dashboard.route, { ...player, level: 78 }, done), [["uncut-skill-gem-18", 2, "gems-18"]]);
});

test("alerts cross date boundaries even while the page is left open", () => {
  const alert = { createdAt: "2026-12-13T10:00:00+01:00", expiresAt: "2026-12-13T11:00:00+01:00" };
  assert.deepEqual(activeAlerts([alert], Date.parse("2026-12-13T08:59:59Z")), []);
  assert.deepEqual(activeAlerts([alert], Date.parse("2026-12-13T09:00:00Z")), [alert]);
  assert.deepEqual(activeAlerts([alert], Date.parse("2026-12-13T10:00:00Z")), []);
});
