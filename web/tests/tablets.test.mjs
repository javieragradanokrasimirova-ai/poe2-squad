import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse, comparison, manualFilters, tradeRoll } from "../src/tablets.ts";
const c=JSON.parse(readFileSync(new URL("../public/tablets.json", import.meta.url),"utf8"));
const read=(kind,mods)=>analyse("Rareza: Mágica\nTablilla de "+kind+"\n--------\n10 usos restantes\n--------\n"+mods.join("\n"),c);
const mod=k=>c.mods[c.ids[k]][0].replace("#","12");
function copy(kind,lines,rarity="Rare",uses="10 Uses Remaining"){
  return ["Item Class: Tablet\nRarity: "+rarity+"\n"+kind+" Tablet","Item Level: 80",uses,lines.join("\n")].join("\n--------\n");
}
test("All eight families, normal, magic, rare and protected copies",()=>{
  assert.equal(Object.keys(c.types).length,8);
  for(const [label,kind] of Object.entries(c.types)){
    const lines=["Monsters have 11(10-15)% increased Effectiveness","7% increased Pack Size in Map",
      "Map has 15% increased Monster Rarity","Map contains 2 additional Rare Chests"];
    const row=analyse(copy(kind,lines),c);
    assert.equal(row.sale,true,kind);
    assert.equal(comparison(row.spec).type,kind+" Tablet");
    const spanish=copy(kind,[mod("loot"),mod("effect"),mod("rarity"),mod("rares")])
      .replace(kind+" Tablet","Tablilla "+({capataz:"del capataz",irradiada:label}[label]??"de "+label));
    assert.equal(analyse(spanish,c).sale,true,label);
    for(const rarity of ["Normal","Magic","Rare"]){
      const raw=copy(kind,lines.slice(0,rarity==="Normal"?0:rarity==="Magic"?2:4),rarity);
      assert.equal(analyse(raw,c).spec.kind,kind);
      assert.match(analyse(raw+"\n--------\nCorrupted",c).action,/Revisar/);
    }
  }
});
test("Each catalogue text is readable in Spanish and English with advanced rolls",()=>{
  for(const [id,pair] of Object.entries(c.mods)) for(const template of pair){
    const line=template.replace("#","14(10-15)");
    const row=analyse(copy("Abyss",[line]),c);
    const m=row.lines[0];
    assert.ok(m?.id,line);
    assert.deepEqual(c.mods[m.id],c.mods[id],line);
    if(template.includes("#")) assert.equal(m.value,14,line);
  }
});
test("Boss drops, negative filters, unknown lines and unique tablets",()=>{
  const boss=analyse(copy("Overseer",["40% increased Rarity of Items dropped by Map Bosses",
    "Map Bosses grant 55% increased Experience","Map contains an additional Strongbox","27% increased Gold found in Map"]),c);
  assert.equal(boss.sale,true);
  assert.deepEqual(boss.spec.mods,[["4255069232",40],["3860150265",55]]);
  const tribute=read("ritual",["Reservar favores en los altares de ritual en el mapa cuesta tributo reducido un 15(10-20)%",mod("omen")]);
  assert.deepEqual(comparison(tribute.spec).stats[0].filters[1].value,{max:-15});
  const unknown=read("abismo",["Primera línea desconocida","Segunda desconocida"]);
  assert.equal(unknown.lines.length,2);
  assert.match(unknown.action,/Revisar/);
  const u=analyse("Rareza: Única\nWraeclast asediado\nTablilla de fisura\n--------\n7 usos restantes",c);
  assert.equal(comparison(u.spec).name,"Wraeclast Besieged");
  assert.equal(u.sale,false);
});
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

test("Only high percentages get a margin within the displayed tier",()=>{
  for(const [roll,line,want] of [[35,"35(10-40)%",30],[35,"35 %",30],[73,"73(70-100)%",70],
    [100,"100%",95],[19,"19%",19],[2,"2(1-2) additional Rare Monsters",2],[35,"35 additional",35],
    [-30,"30% reduced",-25],[20,"20(20-40)%",20],[1,"1 additional Modifier",1]]){
    assert.equal(tradeRoll(roll,line,true),want);
    assert.equal(tradeRoll(roll,line,false),roll);
  }
});
