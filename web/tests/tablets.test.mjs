import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, comparison } from "../src/tablets.ts";
const c=JSON.parse(readFileSync(new URL("../public/tablets.json", import.meta.url),"utf8"));
const read=(kind,mods)=>analyse("Rareza: Mágica\nTablilla de "+kind+"\n--------\n10 usos restantes\n--------\n"+mods.join("\n"),c);
const mod=k=>c.mods[c.ids[k]][0].replace("#","12");
test("Ritual: preserve exact reroll and minimum uses",()=>{
  const r=analyse("Rarity: Rare\nDream Code\nRitual Tablet\n--------\n10 Uses remaining\n--------\nMap contains 2 additional Rare Chests\n29% increased Gold found in Map\nRitual Altars in Map allow rerolling Favours 2 additional times\nMap has 81% increased chance to contain Rogue Exiles",c);
  assert.equal(r.sale,true);
  assert.deepEqual(comparison(r.spec).stats[0].filters.map(x=>x.value.min),[2,10]);
});
test("Recognise valuable combinations and refuse ambiguous crafts",()=>{
  assert.match(read("fisura",["Las fisuras inestables del mapa generan 2 monstruos raros adicionales cuando se estabilizan",mod("effect")]).action,/Guardar/);
  for(const [kind,k] of [["expedición","verisium"],["templo","crystal"],["abismo","depths"],["ritual","omen"]])
    assert.match(read(kind,[mod(k),mod("loot")]).action,/Guardar/);
  assert.match(read("fisura",[mod("loot"),mod("rarity")]).action,/Alquimia/);
  assert.match(read("fisura",[mod("loot"),"Sin identificar"]).action,/Revisar/);
  assert.match(read("fisura",[mod("loot"),"Línea desconocida"]).action,/Revisar/);
  assert.equal(analyse("un objeto cualquiera",c),null);
});
