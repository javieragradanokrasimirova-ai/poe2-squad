import test from "node:test";
import assert from "node:assert/strict";
import { campaignXp, combatArea } from "../src/campaignXp.ts";

test("campaign XP handles both directions and the level 16 breakpoint", () => {
  assert.equal(campaignXp(15, 19).direction, "high");
  assert.equal(campaignXp(16, 20).ratio, 1);
  assert.equal(campaignXp(22, 18).ratio, 1);
  assert.equal(campaignXp(22, 17).direction, "low");
  assert.equal(campaignXp(22, 26).ratio, 1);
  assert.equal(campaignXp(22, 40).ratio.toFixed(3), "0.013");
  assert.equal(campaignXp(1, 1).low, 1);
  assert.equal(campaignXp(65, 65).high, 65);
});

test("exclude invalid levels and endgame", () => {
  for (const n of [0, -1, 3.5, 66, NaN, Infinity]) {
    assert.equal(campaignXp(n, 30), null);
    assert.equal(campaignXp(30, n), null);
  }
});

test("towns, transitions and maps never supply an XP comparison", () => {
  for (const id of ["G3_town", "G3_10_Airlock", "G1_2_town", "MapBluff", "G_Endgame", undefined])
    assert.equal(combatArea(id), false);
  assert.equal(combatArea("G3_7"), true);
  assert.equal(combatArea("G2_4_2"), true);
});
