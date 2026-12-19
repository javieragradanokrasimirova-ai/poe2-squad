import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, comparison, manualFilters } from "../src/tablets.ts";
const c=JSON.parse(readFileSync(new URL("../public/tablets.json", import.meta.url),"utf8"));
const read=(kind,mods)=>analyse("Rareza: Mágica\nTablilla de "+kind+"\n--------\n10 usos restantes\n--------\n"+mods.join("\n"),c);
const mod=k=>c.mods[c.ids[k]][0].replace("#","12");
test("Copia avanzada de Fisura: reconoce cuatro mods y tasa los valores reales",()=>{
  const text=`Clase de objeto: Tablilla
Rareza: Raro
Citación cósmica
Tablilla de fisura

--------
Nivel de objeto: 68

--------
{ Mod. implícito }
Agrega una fisura de otro mundo a un mapa
10 usos restantes

--------
{ Mod. de prefijo "del retador" (Grado: 1) }
Los monstruos tienen su efectividad aumentada un 10(10-15)%
{ Mod. de prefijo "reproductora" (Grado: 1) }
Tamaño de los grupos de monstruos del mapa aumentado un 5(5-7)%
{ Mod. de sufijo "de la invasión" (Grado: 1) }
Las fisuras inestables del mapa generan 2(1-2) monstruos raros adicionales cuando se estabilizan
{ Mod. de sufijo "de la invocación" (Grado: 1) }
El mapa tiene la probabilidad de contener un círculo de invocación aumentada un 73(70-100)%

--------
Se puede usar en un artefacto de mapas personal para agregar modificadores a un mapa.`;
  const row=analyse(text.replaceAll("\n","\r\n"),c);
  assert.deepEqual(row.lines.map(m=>m.id),["2065500219","2017682521","3762913035","267210597"]);
  assert.deepEqual(row.lines.map(m=>m.value),[10,5,2,73]);
  assert.equal(row.action,"Vender");
  assert.equal(row.sale,true);
  assert.deepEqual(row.spec,{kind:"Breach",rare:true,uses:10,mods:[["3762913035",2],["2065500219",10]]});
  const selected=manualFilters(row);
  assert.deepEqual(selected,[...row.spec.mods,["2017682521",5]]);
  assert.deepEqual(comparison({...row.spec,mods:selected}).stats[0].filters.map(x=>x.value.min),[2,10,5,10]);
  assert.deepEqual(row.options[3],["267210597",73]);
  assert.equal(analyse(text.replace("2(1-2)","1(1-2)"),c).action,"Comparar antes de reforjar");
  assert.equal(analyse(text.replace("10(10-15)","13 (10–15)"),c).spec.mods[1][1],13);
});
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
