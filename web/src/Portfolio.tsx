import { useMemo, useState, useRef } from "react";
import type { Dashboard, MarketItem } from "./types";
import { useStored } from "./store";
import { useNow } from "./clock";
import { isCurrent } from "./market";
import { delta, freshQuote, isBook, position, price, total, type Lot, type Unit } from "./holdings";
import "./personal.css";

const format=new Intl.NumberFormat("es-ES",{maximumSignificantDigits:5});
const show=(n:number|null)=>n===null?"—":format.format(n);
const fold=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
const name=(i:MarketItem)=>i.nameEs?i.nameEs+" ("+i.name+")":i.name;
function Trend({item}:{item:MarketItem}){
  const values=item.history.filter((v):v is number=>v!==null&&Number.isFinite(v));
  if(values.length<2)return <small>Historial insuficiente</small>;
  const lo=Math.min(...values),hi=Math.max(...values);
  const y=(n:number)=>hi===lo?21:39-36*(n-lo)/(hi-lo);
  const pct=delta(item);
  return <span className="sq-trend"><svg viewBox="0 0 120 42" role="img" aria-label="Últimas 24 h en divinos">
    {item.history.map((v,j,a)=>v===null||!j||a[j-1]===null?null:
      <line key={j} stroke="currentColor" strokeWidth="2" x1={5*(j-1)} x2={5*j} y1={y(a[j-1]!)} y2={y(v)}/>)}
  </svg>{pct===null?"Sin 24 h":show(pct)+" %"}</span>
}
export function Portfolio({data}:{data:Dashboard}){
  const {market:m}=data;
  const key="portfolio-v1-"+m.targetLaunchLeague;
  const [book,setBook]=useStored<Lot[]>(key,[],isBook);
  const [q,setQ]=useState("");
  const [draft,setDraft]=useState<Lot|null>(null);
  const [warning,warn]=useState("");
  const modal=useRef<HTMLDialogElement>(null);
  const now=useNow();
  const valid=isCurrent(m),fresh=freshQuote(m.generatedAt,!valid,now);
  const quotes=useMemo(()=>new Map([...data.watch,...data.catalog??[]].map(i=>[i.id,i])),[data]);
  const sum=total(book,quotes,m.rates);
  const found=[...quotes.values()].filter(i=>fold(name(i)+" "+i.id).includes(fold(q)));
  const rows=book.map(l=>({l,i:quotes.get(l.id),...position(l,quotes.get(l.id),m.rates,fresh)}));
  const hits=rows.filter(r=>r.hit).length;
  function edit(l:Lot){setDraft(l);modal.current?.showModal()}
  function save(list:Lot[]){
    if(!isBook(list)){warn("Revisa los importes y cantidades del lote.");return}
    setBook(list);modal.current?.close();setDraft(null);warn("");
    try{if(localStorage.getItem("poe2-squad-"+key)===JSON.stringify(list))return}catch{}
    warn("El navegador no ha guardado los cambios. Solo quedan en esta pestaña.");
  }
  if(!valid)return <p>Patrimonio en pausa hasta que haya precios de la liga actual.</p>;
  return <section className="squad-personal sq-portfolio" aria-label="Patrimonio">
    <div className="sq-line"><h2>Patrimonio</h2><strong>{show(sum.value)} div</strong>
    {sum.missing>0&&<span>Faltan {sum.missing} lotes por valorar</span>}
    {hits>0&&<strong>{hits} objetivos alcanzados</strong>}</div>
    <p>Órdenes pendientes · {show(sum.reserved)} div reservados{sum.unpriced?" · Hay órdenes sin coste":""}. Excluidos del total.</p>
    {!fresh&&<p role="status">Última referencia de {new Date(m.generatedAt).toLocaleString("es-ES")}. Avisos de precio en pausa.</p>}
    {warning&&<p role="alert">{warning}</p>}
    {rows.map(({l,i,current,value,gain,perGold,hit})=>
      <button key={l.key} className="sq-row" onClick={()=>edit(l)}>
        <span><b>{l.name}</b><small>{l.filled} en cartera · {l.pending} pendientes · {show(current)} {l.unit}/ud.</small>
        {l.target!==null&&<small>{hit?"Objetivo alcanzado":"Objetivo"} {l.direction==="above"?"≥":"≤"} {show(l.target)} {l.unit}</small>}</span>
        {i&&<Trend item={i}/>}
        <span>{show(value)} div<small>{gain===null?"Editar":(gain>=0?"+":"")+show(gain)+" "+l.unit+" latentes"}</small>
        {perGold!==null&&<small>{show(perGold)} div / 10 mil de Oro</small>}</span>
      </button>)}
    <details open={!book.length}><summary>Añadir objeto o vigilar un precio</summary>
      <input type="search" aria-label="Buscar en el catálogo" placeholder="Busca por nombre en español o inglés" value={q} onChange={e=>setQ(e.target.value)}/>
      <small>{found.length} coincidencias · precios de índice y variación en divinos de 24 h</small>
      <div className="sq-scroll">{found.slice(0,40).map(i=><button key={i.id} className="sq-row" onClick={()=>edit({
        key:crypto.randomUUID(),id:i.id,name:name(i),filled:0,pending:0,cost:null,target:null,unit:"div",direction:"above",gold:null
      })}><span>{name(i)}</span><Trend item={i}/><b>{show(price(i))} div</b></button>)}</div>
      {found.length>40&&<small>Se muestran 40. Afina la búsqueda para ver más.</small>}
    </details>
    <small>Solo en este navegador · Datos compartidos entre tus personajes de la liga. Las alertas se comprueban al consultar esta vista. La valoración usa el cambio del momento, antes de costes. No acredita ventas.</small>
    <dialog ref={modal} aria-label="Lote de inversión" onClose={()=>setDraft(null)}>
      {draft&&<form key={draft.key} onSubmit={e=>{
        e.preventDefault();
        const f=new FormData(e.currentTarget);
        const optional=(k:string)=>f.get(k)?Number(f.get(k)):null;
        const updated={...draft,filled:Number(f.get("filled")),pending:Number(f.get("pending")),
          unit:f.get("unit") as Unit,cost:optional("cost"),gold:optional("gold"),
          target:optional("target"),direction:f.get("direction") as Lot["direction"]};
        save([...book.filter(l=>l.key!==draft.key),updated]);
      }}>
        <h2>{draft.name}</h2><p>Para vigilarlo sin comprar, deja las cantidades a cero.</p>
        <div className="sq-fields">
          <label>En cartera<input type="number" min="0" max="1000000000" required name="filled" defaultValue={draft.filled}/></label>
          <label>Compra pendiente<input type="number" min="0" max="1000000000" required name="pending" defaultValue={draft.pending}/></label>
          <label>Moneda<select name="unit" defaultValue={draft.unit}><option>div</option><option>caos</option><option>ex</option></select></label>
          <label>Coste por unidad<input type="number" min="0.000000001" step="any" name="cost" defaultValue={draft.cost??""}/></label>
          <label>Avisar si<select name="direction" defaultValue={draft.direction}><option value="above">Alcanza o supera</option><option value="below">Cae hasta o por debajo</option></select></label>
          <label>Precio objetivo<input type="number" min="0.000000001" step="any" name="target" defaultValue={draft.target??""}/></label>
          <label>Oro ya gastado<input type="number" min="0" max="1000000000" name="gold" defaultValue={draft.gold??""}/></label>
        </div>
        <p>Si la orden se llena, suma las unidades recibidas a tu cartera y réstalas de las pendientes.</p>
        <div className="sq-line"><button type="submit">Guardar</button>
        <button type="button" onClick={()=>modal.current?.close()}>Cancelar</button>
        {book.some(l=>l.key===draft.key)&&<button type="button" onClick={()=>{if(confirm("¿Quitar este lote del registro local?"))save(book.filter(l=>l.key!==draft.key))}}>Quitar</button>}</div>
      </form>}
    </dialog>
  </section>
}
