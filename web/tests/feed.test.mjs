import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { POLL, dueOnReturn, retryDelay, signature, validDashboard } from "../src/feed.ts";
import { decode, isLevel, isStringList } from "../src/store.ts";
import { activeAlerts, autoUnit, exchangeTime, freshness, hideAlert, volumeDivine } from "../src/market.ts";

const dashboard = JSON.parse(readFileSync(new URL("../public/data/dashboard.json", import.meta.url), "utf8"));
const clone = () => structuredClone(dashboard);

test("signal corrections and withdrawals redraw even with unchanged timestamps", () => {
  const first = { ...dashboard, signals: { rising: [{ id: "a", movePct: 12 }] } };
  const corrected = structuredClone(first);
  corrected.signals.rising[0].movePct = 14;
  assert.notEqual(signature(first), signature(corrected));
  assert.notEqual(signature(first), signature({ ...first, signals: null }));
});

test("a download is accepted only with the market and its lists", () => {
  assert.equal(validDashboard(dashboard), true);
  assert.equal(validDashboard({ ...dashboard, guide: null, route: null, ladder: null }), true);
  for (const broken of [null, {}, { ...clone(), market: null }, { ...clone(), watch: "x" }, { ...clone(), alerts: undefined }]) {
    assert.equal(validDashboard(broken), false);
  }
  const noRate = clone();
  noRate.market.rates.divineToExalted = null;
  assert.equal(validDashboard(noRate), false);
});

test("an identical download does not redraw the page; a new one does", () => {
  assert.equal(signature(dashboard), signature(clone()));
  for (const change of [
    d => { d.generatedAt = "2030-01-01T00:00:00Z"; },
    d => { d.market.exchangeAt = "2030-01-01T00:00:00Z"; },
    d => { d.alerts.push({ id: "nuevo", expiresAt: "2030-01-01T00:00:00Z" }); },
    d => { if (d.alerts[0]) d.alerts[0].expiresAt = "2031-01-01T00:00:00Z"; else d.alerts.push({ id: "x" }); },
  ]) {
    const copy = clone();
    change(copy);
    assert.notEqual(signature(copy), signature(dashboard));
  }
});

test("failed downloads retry sooner, then back off to the normal interval", () => {
  assert.equal(retryDelay(0, POLL.web), POLL.web);
  assert.deepEqual([1, 2, 3, 4, 5, 9].map(n => retryDelay(n, POLL.web)), [15000, 30000, 60000, 120000, 240000, 300000]);
  assert.equal(retryDelay(4, POLL.panel), POLL.panel);
  assert.equal(POLL.panel < POLL.web, true);
});

test("a page that comes back asks at once only when the data may have changed", () => {
  const now = 1_000_000;
  assert.equal(dueOnReturn(null, now, 0), true);
  assert.equal(dueOnReturn(now - 30_000, now, 0), false);
  assert.equal(dueOnReturn(now - 60_000, now, 0), true);
  assert.equal(dueOnReturn(now - 1_000, now, 2), true);
});

test("stored marks survive, corrupt or foreign values fall back to the default", () => {
  assert.deepEqual(decode(null, [], isStringList), []);
  assert.deepEqual(decode("not json", ["a"], isStringList), ["a"]);
  assert.deepEqual(decode('["Blackheart","Greymake"]', [], isStringList), ["Blackheart", "Greymake"]);
  assert.deepEqual(decode('{"a":1}', [], isStringList), []);
  assert.equal(decode("23", 1, isLevel), 23);
  for (const bad of ["0", "101", "7.5", '"5"', "true"]) assert.equal(decode(bad, 1, isLevel), 1, bad);
  assert.equal(isStringList(Array(300).fill("x")), true);
  assert.equal(isStringList(Array(301).fill("x")), false);
  assert.equal(isStringList(["x".repeat(121)]), false);
  assert.equal(isStringList([1]), false);
  assert.equal(decode('"es"', "en"), "es");
});

test("alerts: one per id, most urgent and newest first, none expired or early", () => {
  const now = Date.parse("2026-12-17T12:00:00Z");
  const a = (id, urgency, createdAt, expiresAt = "2026-12-20T00:00:00Z") => ({ id, urgency, createdAt, expiresAt });
  const list = [
    a("baja", "baja", "2026-12-17T10:00:00Z"),
    a("media", "media", "2026-12-16T10:00:00Z"),
    a("alta-vieja", "alta", "2026-12-15T10:00:00Z"),
    a("alta-nueva", "alta", "2026-12-17T11:00:00Z"),
    a("media", "media", "2026-12-17T11:30:00Z"),
    a("caducado", "alta", "2026-12-10T10:00:00Z", "2026-12-17T11:59:59Z"),
    a("futuro", "alta", "2026-12-17T12:30:00Z"),
  ];
  assert.deepEqual(activeAlerts(list, now).map(x => x.id), ["alta-nueva", "alta-vieja", "media", "baja"]);
  assert.equal(activeAlerts(list, now).find(x => x.id === "media").createdAt, "2026-12-16T10:00:00Z");
});

test("hiding an alert keeps the newest marks within the panel's limit", () => {
  assert.deepEqual(hideAlert(["a", "b"], "c"), ["a", "b", "c"]);
  assert.deepEqual(hideAlert(["a", "b"], "a"), ["b", "a"]);
  const many = Array.from({ length: 250 }, (_, i) => "x" + i);
  const kept = hideAlert(many, "nuevo");
  assert.equal(kept.length, 200);
  assert.equal(kept.at(-1), "nuevo");
  assert.equal(isStringList(kept), true);
});

test("freshness follows the exchange snapshot, not only the download", () => {
  const now = Date.parse("2026-12-17T14:00:00Z");
  const ago = minutes => new Date(now - minutes * 60000).toISOString();
  const market = (download, exchange) => ({ league: "L", targetLaunchLeague: "L", isPreLaunchFallback: false,
    generatedAt: ago(download), exchangeAt: exchange == null ? null : ago(exchange) });
  assert.equal(freshness(market(10, 110), now), "fresh");
  assert.equal(freshness(market(10, 200), now), "late");
  assert.equal(freshness(market(90, 120), now), "late");
  assert.equal(freshness(market(10, 400), now), "old");
  assert.equal(freshness(market(10, null), now), "fresh");
  assert.equal(freshness({ ...market(10, 10), league: "Standard" }, now), "other");
  assert.equal(freshness({ ...market(10, 10), isPreLaunchFallback: true }, now), "other");
  assert.equal(exchangeTime(market(10, null)), ago(10));
  assert.equal(exchangeTime({ ...market(10, 20), exchangeAt: "nunca" }), ago(10));
  assert.equal(exchangeTime(market(10, 20)), ago(20));
});

test("prices read in divines from one divine up, and volume converts to divines", () => {
  assert.equal(autoUnit({ valueDivine: 1 }), "divine");
  assert.equal(autoUnit({ valueDivine: 0.4 }), "exalted");
  assert.equal(autoUnit({ valueDivine: null }), "exalted");
  const rates = { divineToExalted: 200, divineToChaos: 20, chaosToExalted: 10 };
  assert.equal(volumeDivine({ volumeExalted: 2000 }, rates), 10);
  assert.equal(volumeDivine({ volumeExalted: 0 }, rates), null);
});
