import test from "node:test";
import assert from "node:assert/strict";
import { position, total, isBook, delta, freshQuote } from "../src/holdings.ts";
import { scopedKey, validProfiles } from "../src/profiles.ts";

const rates={divineToChaos:10, divineToExalted:100};
const lot={id:"sample",key:"one",name:"Test",filled:3,pending:4,cost:5,unit:"caos",gold:5000,target:9,direction:"above"};
const item={valueDivine:1};

test("only filled quantities affect valuation and unrealized gains",()=>{
  assert.deepEqual(position(lot,item,rates,true),{current:10,value:3,gain:15,reserved:2,perGold:3,hit:true});
  assert.deepEqual(total([lot],new Map([[lot.id,item]]),rates),{value:3,reserved:2,missing:0,unpriced:0});
  assert.equal(position({...lot,filled:0},item,rates,true).gain,null);
});
test("missing quotes, missing rates and stale targets",()=>{
  assert.deepEqual(total([lot],new Map(),{}),{missing:1,unpriced:1,value:0,reserved:0});
  assert.equal(position(lot,item,{},true).current,null);
  assert.equal(position(lot,item,rates,false).hit,false);
  assert.equal(position({...lot,direction:"below",target:10},item,rates,true).hit,true);
  const at="2026-01-01T00:00:00Z",now=Date.parse(at);
  for(const d of [-1,10800000])assert.equal(freshQuote(at,false,now+d),false);
  assert.equal(freshQuote(at,true,now),false);
  assert.equal(freshQuote(at,false,now),true);
  assert.equal(delta({history:[1,2]}),null);
  assert.equal(delta({history:[1,...Array(23).fill(null),2]}),100);
});
test("reject malformed transactions and duplicate keys",()=>{
  assert.ok(isBook([lot]));
  assert.ok(!isBook([lot,lot]));
  for(const overrides of [{pending:0.1},{gold:-1},{cost:Infinity},{unit:"x"},{filled:true}]){
    assert.ok(!isBook([{...lot,...overrides}]));
  }
});
test("alternate characters have independent progress and share the league ledger",()=>{
  const id="a".repeat(24),p={id,name:"Otro"};
  assert.ok(validProfiles([p]));
  assert.ok(!validProfiles([p,p]));
  assert.equal(scopedKey("monk-level",""),"monk-level");
  for(const k of ["monk-level","monk-sheet-v1","monk-endgame","monk-gear"])
    assert.notEqual(scopedKey(k,id),scopedKey(k,""));
  assert.equal(scopedKey("portfolio-v1-test",id),"portfolio-v1-test");
});