import { test } from "node:test";
import assert from "node:assert/strict";
import { craftPlan, emptyCraft } from "../src/craft.ts";
import { madridTime, signalView } from "../src/signals.ts";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const craft = over => craftPlan({ ...emptyCraft, discount: 0, ...over });

test("a failure that ruins the base: expected cost, failures, break-even and budget", () => {
  const r = craft({ base: 1, perTry: 1, chance: 25, sale: 12, salvage: .5, goldPerTry: 4000, minutesPerTry: 2, budget: 8 });
  assert.equal(r.ok, true);
  close(r.tries, 4);
  close(r.bases, 4);
  close(r.costPerSuccess, 2 * 4 - .5 * 3);   // 6.5
  close(r.failCost, (2 - .5) * 3);           // 4.5
  close(r.net, 12 - 6.5);
  close(r.breakEvenSale, 6.5);
  close(r.breakEvenChance, 1.5 / 11.5 * 100); // (2 - .5) / (12 - .5)
  close(r.gold, 16000);
  close(r.perGold, 5.5 * 10000 / 16000);
  close(r.perHour, 5.5 * 60 / 8);
  assert.equal(r.budgetTries, 4);
  close(r.loseAll, .75 ** 4);
  assert.equal(r.tries90, 9);                 // .75^8 > .1 >= .75^9
  close(r.cost90, 18);
});

test("a kept base: one base, attempts repeat on it", () => {
  const r = craft({ base: 3, perTry: .2, chance: 10, sale: 6, discount: 10, budget: 4, consumesBase: false });
  close(r.costPerSuccess, 3 + 2);
  close(r.failCost, .2 * 9);
  close(r.netSale, 5.4);
  close(r.breakEvenSale, 5 / .9);
  close(r.breakEvenChance, .2 / (5.4 - 3) * 100);
  assert.equal(r.bases, 1);
  assert.equal(r.budgetTries, 5);              // (4 - 3) / .2
  assert.equal(r.perGold, null);              // no Gold given: no efficiency
  assert.equal(r.perHour, null);
});

test("missing or impossible inputs give limits, never a number", () => {
  const r = craftPlan(emptyCraft);
  assert.equal(r.ok, false);
  assert.equal(r.missing.length, 3);
  assert.equal(craft({ base: 1, chance: 150, sale: 2 }).ok, false);
  assert.equal(craft({ base: 1, chance: 50, sale: 2, discount: 100 }).ok, false);
  assert.equal(craft({ base: -5, perTry: NaN, chance: 50, sale: 2 }).ok, false);
  // Selling below the base: no chance can break even.
  const loss = craft({ base: 10, perTry: 1, chance: 50, sale: 5 });
  assert.equal(loss.breakEvenChance, null);
  assert.ok(loss.net < 0);
  // A certain success needs exactly one attempt.
  const sure = craft({ base: 1, chance: 100, sale: 2 });
  assert.equal(sure.tries90, 1);
  close(sure.failCost, 0);
});

const at = (min) => new Date(Date.parse("2026-12-17T19:20:00Z") + min * 60000).toISOString();
const row = (id, movePct) => ({ id, name: id, nameEs: null, movePct, risks: [], confidence: "media" });
const market = { league: "L", targetLaunchLeague: "L", isPreLaunchFallback: false, generatedAt: at(0), exchangeAt: at(-80) };
const signals = { status: "ok", reason: null, marketAt: at(0), exchangeAt: at(-80),
  rising: [row("a", 20), row("b", 15)], falling: [row("a", -12), row("c", -30)], discarded: {} };
const now = Date.parse(at(10));

test("signals show only for the same, fresh download, each item once", () => {
  const ok = signalView({ market, signals }, now);
  assert.equal(ok.state, "ok");
  assert.deepEqual(ok.rising.map(r => r.id), ["a", "b"]);
  assert.deepEqual(ok.falling.map(r => r.id), ["c"]);
  assert.equal(signalView({ market }, now).state, "off");
  assert.equal(signalView({ market, signals: { ...signals, status: "caducada", reason: "x" } }, now).reason, "x");
  assert.equal(signalView({ market, signals: { ...signals, marketAt: at(-20) } }, now).state, "off");
  assert.equal(signalView({ market, signals: { ...signals, exchangeAt: at(-100) } }, now).state, "off");
  // Two hours after the download the source is stale: no signals.
  const late = signalView({ market, signals }, Date.parse(at(125)));
  assert.equal(late.state, "off");
  assert.match(late.reason, /caducada/);
  assert.equal(signalView({ market: { ...market, isPreLaunchFallback: true }, signals }, now).state, "off");
});

test("times are shown in Madrid whatever the device zone", () => {
  assert.match(madridTime("2026-12-17T18:00:00Z"), /19:00/);
  assert.match(madridTime("2026-07-01T18:00:00Z"), /20:00/);
  assert.equal(madridTime(null), "—");
  assert.equal(madridTime("sin fecha"), "—");
});
