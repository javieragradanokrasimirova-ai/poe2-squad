import type { MarketItem, Rates } from "./types";
export type Unit="div"|"caos"|"ex";
export type Lot={ key:string; id:string; name:string; filled:number; pending:number; cost:number|null;
  unit:Unit; target:number|null; direction:"above"|"below"; gold:number|null };
const positive=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>0;
const count=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
export function isBook(x:unknown):x is Lot[]{
  return Array.isArray(x)&&x.length<=1000&&x.every(l=>l&&typeof l.key==="string"&&typeof l.id==="string"&&typeof l.name==="string"&&
    count(l.filled)&&count(l.pending)&&["div","caos","ex"].includes(l.unit)&&["above","below"].includes(l.direction)&&
    (l.cost===null||positive(l.cost))&&(l.target===null||positive(l.target))&&(l.gold===null||count(l.gold))) &&
    new Set(x.map(l=>l.key)).size===x.length;
}
export function rate(unit:Unit,r:Rates){
  const n=unit==="div"?1:unit==="ex"?r.divineToExalted:r.divineToChaos;
  return positive(n)?n:null;
}
export function price(item?:MarketItem){
  return positive(item?.valueDivine)?item.valueDivine:null;
}
export function position(l:Lot,item:MarketItem|undefined,r:Rates,fresh:boolean){
  const ratio=rate(l.unit,r), div=price(item);
  const current=ratio&&div?ratio*div:null;
  const gain=current&&l.cost&&l.filled?(current-l.cost)*l.filled:null;
  return {current, value:div===null?null:div*l.filled, gain,
    reserved:l.cost!==null&&ratio?l.cost*l.pending/ratio:null,
    perGold:l.gold&&gain!==null&&ratio?gain/ratio*10000/l.gold:null,
    hit:!!(fresh&&current&&l.target&&(l.direction==="above"?current>=l.target:current<=l.target))};
}
export function total(lots:Lot[],quotes:Map<string,MarketItem>,rates:Rates){
  let value=0,reserved=0,missing=0,unpriced=0;
  for(const l of lots){
    const p=position(l,quotes.get(l.id),rates,false);
    if(l.filled&&p.value===null) missing++;
    if(l.pending&&p.reserved===null) unpriced++;
    value+=p.value??0;
    reserved+=p.reserved??0;
  }
  return {value,reserved,missing,unpriced};
}
export function delta(item:MarketItem){
  const h=item.history;
  if(h.length!==25||!positive(h[0])||!positive(h[24]))return null;
  return 100*(h[24]/h[0]-1);
}
export function freshQuote(at:string, fallback:boolean,now:number){
  const age=now-Date.parse(at);
  return !fallback&&age>=0&&age<3*3600000;
}
