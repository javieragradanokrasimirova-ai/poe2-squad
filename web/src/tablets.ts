import type { TradeQuery, TradeGroup } from "./types";

export type Catalog = {
  buys: TradeQuery[]; types: Record<string,string>; ids: Record<string,string>;
  groups: Record<string,string>; mods: Record<string,string[]>;
};
export type Spec = {kind:string; uses:number; rare:boolean; mods:[string, number][]};
export function comparison(s: Spec): TradeQuery {
  const filters: TradeGroup["filters"] = s.mods.map(([key,n]) => ({
    id:"explicit.stat_"+key, ...(n ? {value:{[n<0?"max":"min"]:n}} : {})
  }));
  if(s.uses) filters.push({id:"pseudo.pseudo_number_of_uses_remaining",value:{min:s.uses}});
  return {status:{option:"securable"},type:s.kind+" Tablet",stats:[{type:"and",filters}],
    ...(s.rare ? {filters:{type_filters:{filters:{rarity:{option:"rare"}}}}} : {})};
}

const norm=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim().replace(/\s+/g," ");
// Advanced copy shows the rolled value followed by its tier range, e.g. 13(10-15)%.
// Remove only numeric ranges, keeping the original line for display.
const tierRange=/(?<=\d)\s*\(\s*[+−-]?\d+(?:[.,]\d+)?%?\s*[-–—−]\s*[+−-]?\d+(?:[.,]\d+)?%?\s*\)/g;
const shape=(s:string)=>norm(s.split(" (")[0]).replace(/[+−-]?(?:\d+(?:[.,]\d+)?|#)/g,"#")
  .replace("reduced","increased").replace("reducido","aumentado");
const usesPattern=/(\d+) (?:uses? remaining|usos? restantes?|remaining uses?)|(?:usos? restantes?|uses? remaining|remaining uses?):\s*(\d+)|quedan? (\d+) usos?/;
export function analyse(text:string, c:Catalog) {
  const s=norm(text), rarities=[...s.matchAll(/\b(?:rareza|rarity):\s*(\w+)/g)];
  const type=Object.entries(c.types).find(([es,en])=>new RegExp("tablilla (?:de |del )?"+norm(es)+"\\b|\\b"+norm(en)+" tablet\\b").test(s));
  if(!type || rarities.length!==1 || text.length>16000) return null;
  const [label,kind]=type, rarity=rarities[0][1], rare=/^(rare|rara|raro)$/.test(rarity);
  const uses=Number(s.match(usesPattern)?.slice(1).find(Boolean) || 0);
  const keys=new Map(Object.entries(c.ids).map(([k,id])=>[id,k]));
  const patterns=new Map(Object.entries(c.mods).flatMap(([id,strings])=>strings.map(t=>[shape(t),id] as const)));
  function match(line:string) {
    const t=norm(line.replace(tierRange,"").split(" (")[0]);
    let id=patterns.get(shape(t));
    if(/unstable breaches|fisuras inestables/.test(t) && /rare monster|monstruo.*raro/.test(t) && t.includes("stabil")) id=c.ids.pair;
    if(/rerolling favours|aleatorizar/.test(t) && /additional|adicional/.test(t) && t.includes("ritual")) id=c.ids.reroll;
    if(/map contains \d+ additional rare chests|mapa contiene \d+ cofres raros adicionales/.test(t)) id="231864447";
    const value=Number(t.match(/\d+/)?.[0]??1);
    return {line,id,key:id && (keys.get(id)??id),value};
  }
  const lines=text.replaceAll("\r","").split(/^-{4,}\s*$/m).slice(1).flatMap(block=>{
    if(/level:|nivel de objeto:|requerimientos:|requirements:|implicit/i.test(norm(block))) return [];
    const items=block.split("\n").map(x=>x.trim()).filter(x=>x&&!/^[{(]/.test(x)&&!usesPattern.test(norm(x))).map(match);
    return items.some(m=>m.id) ? items : [];
  });
  const values=new Map(lines.map(m=>[m.key,m.value]));
  const has=(k:string)=>values.has(k), v=(k:string)=>values.get(k)??0;
  const good=("extra exile "+(c.groups[kind]??"")).split(" ").filter(has);
  const keep=has("extra")||has("exile")||({
    Ritual:has("reroll")||has("omen")||good.length>=2,
    Breach:v("pair")>=2||Math.max(v("blood"),v("gifts"))>=50||(has("blood")&&has("gifts")),
    Temple:has("crystal")||has("unique"), Abyss:has("depths")||has("pits")||good.length>=2,
    Expedition:has("verisium"), Irradiated:has("stones")&&has("effect"), Delirium:good.length>=2
  } as Record<string,boolean>)[kind];
  const n=lines.length, magic=/^(magic|magica|magico)$/.test(rarity);
  const uncertain=!uses||uses>100||!n||n>4||values.size!==n||lines.some(m=>!m.id||m.value>1000);
  let action="Revisar · no modificar", sale=false;
  if(!/\b(corrupted|corrupt[oa]|sin identificar|unidentified|mirrored|reflejad[oa])\b/.test(s) && kind!=="Overseer" && (magic||rare||rarity==="normal")){
    if(kind==="Delirium"&&!rare&&!keep) action="Comparar sin fabricar";
    else if(rarity==="normal") action="Transmutación y volver a copiar";
    else if(!uncertain){
      if(magic&&n===1) action="Aumento y volver a copiar";
      if(magic&&n===2) action=keep?"Guardar · Regio y Exaltado":"Alquimia · sustituye ambos mods";
      if(rare&&n===3) action="Exaltado y volver a copiar";
      if(rare&&n===4){
        sale=true;
        action=kind==="Irradiated"&&has("stones")&&has("effect")&&uses>=10?"Usar en mapas":keep?"Vender":"Comparar antes de reforjar";
      }
    }
  }
  const focus=good.length?good.slice(0,3):lines.filter(x=>x.key).map(x=>x.key!).slice(0,2);
  function filter(k:string): [string,number] {
    const id=c.ids[k]??k;
    return [id,["cost","defer"].includes(k)?-v(k):c.mods[id][1].includes("#")||v(k)>1?v(k):0];
  }
  const mods=focus.map(filter);
  const options=lines.map(m=>m.key ? filter(m.key) : null);
  return {label,action,sale,focus,options,lines,spec:{kind,uses,rare,mods}};
}

export function manualFilters(row:NonNullable<ReturnType<typeof analyse>>) {
  const mods=[...row.spec.mods];
  // Pack size narrows Breach comparisons without changing the crafting decision.
  const pack=row.options.find(m=>m?.[0]==="2017682521");
  if(row.spec.kind==="Breach" && pack && mods.length<3 && !mods.some(([id])=>id===pack[0])) mods.push(pack);
  return mods;
}
