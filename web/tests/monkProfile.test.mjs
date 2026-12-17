import {test} from "node:test";
import assert from "node:assert/strict";
import {activeNodes,gaps,weaponSlot} from "../src/monkProfile.ts";

test("rank resistance gaps without inventing missing stats",()=>{
  assert.deepEqual(gaps({ColdResist:62,LightningResist:31,FireResist:80}),[{label:"Rayo",missing:44},{label:"Hielo",missing:13}]);
  assert.deepEqual(gaps({FireResist:75}),[]);
  assert.deepEqual(gaps({ColdResist:-10}),[{label:"Hielo",missing:85}]);
});
test("use the equipped weapon set and reject unknown sets",()=>{
  assert.deepEqual(["1","2","3"].map(weaponSlot),["Weapon 1","Weapon 1 Swap","Weapon 1 Set 3"]);
  assert.throws(()=>weaponSlot("4"));
});

test("exclude swap-only passives but keep shared nodes",()=>{
  assert.deepEqual(activeNodes("1,2,3,4,4,bad",["2,4","3,4"],2),["1","3","4"]);
});
