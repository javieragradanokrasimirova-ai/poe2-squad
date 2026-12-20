import type { TradeQuery, TradeGroup } from "./types";

export type Catalog = {
  buys: TradeQuery[]; types: Record<string,string>; ids: Record<string,string>;
  groups: Record<string,string>; mods: Record<string,string[]>; uniques?:Record<string,string>;
};
export type Spec = {kind:string; uses:number; rare:boolean; mods:[string, number][]; unique?:string};
export function comparison(s: Spec): TradeQuery {
  const filters: TradeGroup["filters"] = s.mods.map(([key,n]) => ({
    id:"explicit.stat_"+key, ...(n ? {value:{[n<0?"max":"min"]:n}} : {})
  }));
  if(s.uses) filters.push({id:"pseudo.pseudo_number_of_uses_remaining",value:{min:s.uses}});
  return {status:{option:"securable"},type:s.kind+" Tablet",stats:[{type:"and",filters}],
    ...(s.unique && s.unique!=="unknown" ? {name:s.unique}:{}),
    ...(s.rare||s.unique ? {filters:{type_filters:{filters:{rarity:{option:s.unique?"unique":"rare"}}}}} : {})};
}

const norm=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim().replace(/\s+/g," ");
// Advanced copy shows the rolled value followed by its tier range, e.g. 13(10-15)%.
// Remove only numeric ranges, keeping the original line for display.
const tierRange=/(?<=\d)\s*\(\s*[+−-]?\d+(?:[.,]\d+)?%?\s*[-–—−]\s*[+−-]?\d+(?:[.,]\d+)?%?\s*\)/g;
const shape=(s:string)=>norm(s.split(" (")[0]).replace(/[+−-]?(?:\d+(?:[.,]\d+)?|#)/g,"#")
  .replace(/\s+%/g,"%").replace("reduced","increased").replace(/reducid([oa]s?)/,"aumentad$1")
  .replace("slower","faster").replace("mas lento","mas rapido")
  .replace(/\ben el mapa\b/g,"del mapa")
  .replace(/(monstruos unicos tienen # modificador) raro/,"$1")
  .replace(/modificadores (?:raros )?adicionales/,"modificador adicional")
  .replace("additional rare modifiers","additional rare modifier")
  .replace("additional modifiers","additional modifier");
const usesPattern=/(\d+)(?:\s*\/\s*\d+)? (?:uses? remaining|usos? restantes?|remaining uses?)|(?:usos? restantes?|uses? remaining|remaining uses?):\s*(\d+)|quedan? (\d+) usos?/;
const variants:Record<string,string[]>={
  "4104094246":["Las fisuras inestables del mapa tardan # segundos adicionales en colapsar después de que se llene el contador","Unstable Breaches in Map take # additional seconds to collapse after timer is filled"],
  "1653625239":["Las fisuras del mapa generan # monstruos raros adicionales","Breaches in Map spawn # additional Rare Monsters"],
  "231864447":["El mapa contiene # cofres raros adicionales","Map contains # additional Rare Chests"],
  "3550168289":["El mapa está habitado por # exiliados renegados adicionales","Map is inhabited by # additional Rogue Exiles"],
  "588512487":["El mapa tiene # modificadores aleatorios adicionales","Map has # additional random Modifiers"],
  "2224050171":["Las fisuras del mapa contienen # puños cerrados adicionales","Breaches in Map contain # additional Clasped Hands"],
  "3753446846":["Las expediciones del mapa tienen # remanentes","Expeditions in Map have # Remnants"],
  "358129101":["El mapa contiene # espíritus azmerianos adicionales","Map contains # additional Azmeri Spirits"],
  "395808938":["El mapa contiene # esencias adicionales","Map contains # additional Essences"],
  "1468737867":["El mapa contiene # santuarios adicionales","Map contains # additional Shrines"],
};
export function analyse(text:string, c:Catalog) {
  if(text.length>16000)return null;
  const blocks=text.replace(/\r\n?/g,"\n").split(/^[ \t]*-{4,}[ \t]*$/m);
  const header=norm(blocks[0]);
  const s=norm(text), rarities=[...s.matchAll(/\b(?:rareza|rarity):\s*(\w+)/g)];
  const type=Object.entries(c.types).find(([es,en])=>new RegExp("tablilla (?:de |del )?"+norm(es)+"\\b|\\b"+norm(en)+" tablet\\b").test(header));
  if(!type || rarities.length!==1 || text.length>16000) return null;
  const [label,kind]=type, rarity=rarities[0][1], rare=/^(rare|rara|raro)$/.test(rarity);
  const uses=Number(s.match(usesPattern)?.slice(1).find(Boolean) || 0);
  const unique=/^(unique|unic[ao])$/.test(rarity)
    ? Object.entries(c.uniques??{}).find(pair=>pair.some(name=>header.includes(norm(name))))?.[1]??"unknown":undefined;
  const keys=new Map(Object.entries(c.ids).map(([k,id])=>[id,k]));
  const patterns=new Map(Object.entries(c.mods).flatMap(([id,strings])=>[...strings,...(variants[id]??[])].map(t=>[shape(t),id] as const)));
  function match(line:string) {
    const t=norm(line.replace(tierRange,"").split(" (")[0]);
    let id=patterns.get(shape(t));
    if(/unstable breaches|fisuras inestables/.test(t) && /rare monster|monstruo.*raro/.test(t) && t.includes("stabil")) id=c.ids.pair;
    if(/rerolling favours|aleatorizar/.test(t) && /additional|adicional/.test(t) && t.includes("ritual")) id=c.ids.reroll;
    const value=Number(t.match(/\d+/)?.[0]??1);
    return {line,id,key:id && (keys.get(id)??id),value};
  }
  const lines=blocks.slice(1).flatMap(block=>{
    const b=norm(block);
    if(!b||/^(?:nivel de objeto|item level|requerimientos|requirements|nivel del area|area level):/.test(b)
      ||/^(?:se puede usar|puedes usar|can be used|place in|corrupted$|corrupt[oa]$|unidentified$|sin identificar$)/.test(b))return [];
    const explicit=/\{[^}]*\b(?:prefijo|sufijo|prefix|suffix)\b/.test(b);
    if(!explicit && b.includes("implicit"))return [];
    const items=block.split("\n").map(x=>x.trim()).filter(x=>x&&!/^[{(]/.test(x)&&!usesPattern.test(norm(x)))
      .filter(x=>!(/^(?:adds? .* to a map|agrega .* a un mapa|applies .* to a map)/.test(norm(x))&&!explicit)).map(match);
    if(!explicit && usesPattern.test(b) && !items.some(m=>m.id))return [];
    return items;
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
  if(unique) action="Única · comparar sin modificar";
  else if(!/\b(corrupted|corrupt[oa]|sin identificar|unidentified|mirrored|reflejad[oa])\b/.test(s) && (magic||rare||rarity==="normal")){
    if(kind==="Delirium"&&!rare&&!keep) action="Comparar sin fabricar";
    else if(rarity==="normal"&&!n&&uses) action="Transmutación y volver a copiar";
    else if(!uncertain){
      if(magic&&n===1) action="Aumento y volver a copiar";
      if(magic&&n===2) action=keep?"Guardar · Regio y Exaltado":kind==="Overseer"?"Comparar antes de fabricar":"Alquimia · sustituye ambos mods";
      if(rare&&n===3) action="Exaltado y volver a copiar";
      if(rare&&n===4){
        sale=true;
        action=kind==="Irradiated"&&has("stones")&&has("effect")&&uses>=10?"Usar en mapas":kind==="Overseer"?"Comparar precio":keep?"Vender":"Comparar antes de reforjar";
      }
    }
  }
  const focus=unique?[]:good.length?good.slice(0,3):lines.filter(x=>x.key).map(x=>x.key!).slice(0,2);
  function filter(k:string): [string,number] {
    const id=c.ids[k]??k;
    const reduced=/\b(reduced|reducid[oa]s?|slower|mas lento)\b/.test(norm(lines.find(m=>m.key===k)!.line));
    return [id,reduced?-v(k):c.mods[id][1].includes("#")||v(k)>1?v(k):0];
  }
  const mods=focus.map(filter);
  const options=lines.map(m=>m.key ? filter(m.key) : null);
  return {label,action,sale,focus,options,lines,spec:{kind,uses,rare,mods,...(unique?{unique}:{})}};
}

export function manualFilters(row:NonNullable<ReturnType<typeof analyse>>) {
  const mods=[...row.spec.mods];
  // Pack size narrows Breach comparisons without changing the crafting decision.
  const pack=row.options.find(m=>m?.[0]==="2017682521");
  if(!row.spec.unique && row.spec.kind==="Breach" && pack && mods.length<3 && !mods.some(([id])=>id===pack[0])) mods.push(pack);
  return mods;
}

// Only relax high percentages on user-opened links. Keep the roll for crafting and panel quotes.
export function tradeRoll(n:number, line:string, relaxed:boolean) {
  if(!relaxed || Math.abs(n)<20 || !line.replace(tierRange,"").includes("%")) return n;
  const tier=line.match(/\d\s*\(\s*(\d+)\s*[-–—−]\s*\d+\s*\)/);
  const magnitude=Math.abs(n);
  const margin=Math.min(5,Math.round(magnitude*0.15));
  const floor=tier ? Math.min(magnitude,Number(tier[1])) : 0;
  return Math.sign(n)*Math.max(floor,magnitude-margin);
}
