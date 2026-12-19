import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronRight, Coins, Search, Star, X } from "lucide-react";
import { autoUnit, change, coinNames, convert, currencies, trend, units, volumeDivine } from "../../market";
import { useStored } from "../../store";
import type { Currency, Dashboard, MarketItem } from "../../types";
import { Coin, CopyName, Delta, MarketIcon, Spark } from "../shared/MarketUI";
import { GameIcon, fmt, fmtDate } from "../shared/ui";
import { Choice, PageHead, TextLink } from "../monk/Common";
import { fold } from "../monk/journey";
import { PriceChart } from "./PriceChart";

type Unit = Currency | "auto";
type Props = { data: Dashboard & { catalog?: MarketItem[] }; watchOnly: boolean; hash: string };
const isWatchlist = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 5000 && v.every(x => typeof x === "string" && x.length <= 120);
type Follow = { follows: string[]; toggle: (id: string) => void };
const categories: Record<string,string> = {
  currency:"Divisas", ritual:"Ritual", runes:"Runas", ultimatum:"Ultimátum", uncutgems:"Gemas sin tallar", delirium:"Delirio",
  lineagesupportgems:"Asistencias de linaje", fragments:"Fragmentos", vaultkeys:"Llaves", incursion:"Incursión",
  abyss:"Abismo", expedition:"Expedición", vaal:"Vaal", idol:"Ídolos", essences:"Esencias", verisium:"Verisio", breach:"Brecha",
};
const choices = [["auto","Auto"] as const,...currencies.map(u => [u,<span title={coinNames[u]}><GameIcon slug={u} size={19}/>{units[u]}</span>] as const)];
const isUnit = (v: unknown): v is Unit => v==="auto" || currencies.some(c=>c===v);
function displayUnit(item: MarketItem, unit: Unit): Currency {
  // Comparing a currency to itself is only useful for explicit unit selections.
  if (unit !== "auto") return unit;
  return item.id === "divine" ? "exalted" : item.id==="exalted" ? "divine" : autoUnit(item);
}
function FollowButton({ item, actions, text = false }: { item: MarketItem; actions: Follow; text?: boolean }) {
  const active = actions.follows.includes(item.id);
  const title = active ? "Quitar de seguimiento" : "Seguir";
  return <button type="button" className={"follow-button" + (text ? " with-caption" : "")} aria-pressed={active}
    aria-label={title + " · " + (item.nameEs ?? item.name)} title={title} onClick={() => actions.toggle(item.id)}>
    <Star size={18} fill={active ? "currentColor" : "none"}/>{text && (active ? "Siguiendo" : "Seguir")}</button>;
}
function PriceDetail({ data, item, unit, actions }: { data: Dashboard; item: MarketItem; unit: Currency; actions: Follow }) {
  const [hours,set] = useState("24");
  const [qty, amount] = useState("1");
  const { market } = data;
  const volume = volumeDivine(item,market.rates);
  const values = trend(item,market,unit).slice(-Number(hours)-1);
  const count = Number(qty);
  const asUnit = (u: Currency) => convert(item.valueDivine,market.rates,"divine",u);
  return <section className="folio price-inspector" aria-label="Detalle de precio">
    <div className="quote-hero">
      <div className="quote-meta"><span className="overline">{categories[item.category] ?? item.category}</span>
        <FollowButton item={item} actions={actions} text/></div>
      <div className="quote-title">
        <MarketIcon item={item} size={67}/><div>
          <h2>{item.nameEs ?? item.name}</h2>{item.nameEs && <span className="en">({item.name})</span>}
        </div><CopyName key={item.id} name={item.name}/>
      </div>
      <div className="quote-number"><Coin unit={unit} value={asUnit(unit)} size={30}/><Delta value={change(values)}/>
        <span className="small-note">{hours} h</span></div>
    </div>
    <div className="price-content">
      <div className="row-head"><h3>Precio por unidad</h3>
        <Choice name="Periodo del gráfico" value={hours} onChange={set} options={[["6","6 h"],["12","12 h"],["24","24 h"]]}/></div>
      <PriceChart market={market} values={values} unit={unit} key={item.id+unit+hours}/>
      {item.id===unit && <p className="small-note">La divisa coincide con la unidad elegida. Cambia a Auto para ver su evolución en otra divisa.</p>}
      <div className="lot-box">
        <label>Unidades<input value={qty} inputMode="numeric" type="text" maxLength={8} onFocus={e=>e.currentTarget.select()}
          onChange={e => { if (/^\d*$/.test(e.target.value)) amount(e.target.value); }}/></label>
        <div className="lot-totals" aria-live="polite">
          {currencies.map(c => {
            const price = asUnit(c);
            return <Coin key={c} unit={c} size={19} value={price!=null && count>0 ? price*count : null}/>;
          })}
        </div>
      </div>
      <div className="quote-source">
        <p>Volumen de referencia · {volume == null ? "Sin dato" : "≈ " + fmt(volume,volume>=10 ? 0 : 1) + " div"}</p>
        <p>Índice de {item.source ?? "mercado"} · {fmtDate(market.generatedAt)}. Confirma la orden y el Oro en el juego.</p>
        {!item.nameEs && <p>Nombre oficial en español pendiente.</p>}
      </div>
      <div className="row-head"><TextLink href="#tasas">Calcular rentabilidad</TextLink>
        <TextLink href="#patrimonio">Cartera y objetivos</TextLink></div>
    </div>
  </section>;
}
type Row = { item: MarketItem; unit: Currency; value: number | null; values: (number | null)[]; delta: number | null };
function filterRows(items: MarketItem[], data: Dashboard, follows: string[], watchOnly: boolean, query: string, category: string, unit: Unit, sort: string) {
  const terms = fold(query).replace(/[’']/g,"").split(/\s+/).filter(Boolean);
  const rows: Row[] = [];
  for (const item of items) {
    if (watchOnly && !follows.includes(item.id)) continue;
    if (category && category !== "*" && category !== item.category) continue;
    const search = fold([item.nameEs ?? "",item.name,item.id,categories[item.category] ?? ""].join(" ")).replace(/[’']/g,"");
    if (!terms.every(s => search.includes(s))) continue;
    const shown = displayUnit(item,unit);
    const values = trend(item,data.market,shown);
    rows.push({ item, unit:shown, value:convert(item.valueDivine,data.market.rates,"divine",shown), values, delta:change(values) });
  }
  if (sort === "high" || sort === "low") rows.sort((a,b) => (sort === "low" ? 1 : -1) * (a.item.valueExalted-b.item.valueExalted));
  if (sort === "volume") rows.sort((a,b) => b.item.volumeExalted - a.item.volumeExalted);
  if (sort === "up" || sort === "down") {
    const dir = sort === "up" ? -1 : 1;
    rows.sort(({ delta:a },{ delta:b }) => a==null ? b==null ? 0 : 1 : b==null ? -1 : dir * (a-b));
  }
  if (sort === "watch" && watchOnly) rows.sort((a,b) => follows.indexOf(a.item.id) - follows.indexOf(b.item.id));
  return rows;
}

export function PriceBook(props: Props) {
  const { data, hash, watchOnly } = props;
  const [follows,setFollows] = useStored<string[]>("market-favorites",[],isWatchlist);
  const [unit,setUnit] = useStored<Unit>("market-unit","auto",isUnit);
  const [q,query] = useState("");
  const [sort,order] = useState("watch");
  const [category,pick] = useState("");
  const actions: Follow = { follows, toggle:id => setFollows(prev => prev.includes(id) ? prev.filter(v=>v!==id) : [...prev,id]) };
  const id = hash.replace(/^(precio-|seguimiento-)/,"");
  const catalog = useMemo(() => {
    const seen = new Set(data.watch.map(i => i.id));
    return data.catalog?.length ? [...data.watch,...data.catalog.filter(i => !seen.has(i.id))] : data.watch;
  },[data]);
  // The initial list stays short. Search, categories, favourites and deep links include the extended index.
  const source = useMemo(() => {
    if (watchOnly || category || q.trim()) return catalog;
    const pinned = catalog.find(i => i.id === id);
    return pinned && !data.watch.includes(pinned) ? [pinned,...data.watch] : data.watch;
  },[catalog,watchOnly,category,q,id,data.watch]);
  const rows = useMemo(() => filterRows(source,data,follows,watchOnly,q,category,unit,sort),
    [source,data,follows,watchOnly,q,category,unit,sort]);
  const selected = rows.find(r => r.item.id === id) ?? rows[0];
  const count = catalog.filter(item=>follows.includes(item.id)).length;
  const distinct = [...new Set(catalog.filter(i=>!watchOnly || follows.includes(i.id)).map(i=>i.category))]
    .sort((a,b) => (categories[a] ?? a).localeCompare(categories[b] ?? b,"es"));
  const [limit, show] = useState(60);
  useEffect(() => show(60), [q,category,sort]);
  const visible = rows.slice(0, Math.max(limit, rows.indexOf(selected)+1));
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const small = () => matchMedia("(max-width: 900px)").matches;
  useEffect(() => {
    const hit = list.current?.querySelector<HTMLElement>("[aria-current=true]");
    if (hit && list.current) {
      const rail = list.current;
      const top = hit.getBoundingClientRect().top - rail.getBoundingClientRect().top;
      if (top < 0 || top + hit.offsetHeight > rail.clientHeight) rail.scrollTop += top - rail.clientHeight*.35;
    }
  },[hash,sort,category,q]);
  const open = () => {
    if (small()) requestAnimationFrame(() => panel.current?.scrollIntoView({block:"start"}));
  };
  const empty = watchOnly && !count;
  return <div className="market-room">
    <PageHead title={watchOnly ? "Seguimiento" : "Precios"} eyebrow={watchOnly ? "Favoritos de este navegador" : "Mercado · " + data.market.league}>
      <Choice name="Moneda" className="quote-currency" value={unit} options={choices} onChange={setUnit}/>
    </PageHead>
    {empty ? <section className="folio watch-empty">
      <div><Star size={32}/><h2>Tu lista de seguimiento</h2>
        <p>Marca la estrella de cualquier objeto para ver aquí su precio y su evolución.</p>
        <a className="action" href="#precios">Explorar precios <ArrowRight size={17}/></a>
      </div>
    </section> : <div className="price-book">
      <section className="folio quote-list" aria-label={watchOnly ? "Precios seguidos" : "Precios de mercado"}>
        <div className="market-search">
          <label><Search size={18}/><input aria-label="Buscar por nombre" type="search" placeholder={watchOnly ? "Buscar en seguimiento" : catalog.length > data.watch.length ? "Buscar en " + catalog.length + " objetos" : "Buscar en español o inglés"} maxLength={100} value={q} onChange={e=>query(e.target.value)}/>
            {q && <button type="button" aria-label="Borrar búsqueda" onClick={()=>query("")}><X size={15}/></button>}</label>
          <select aria-label="Categoría de mercado" value={category} onChange={e=>pick(e.target.value)}>
            <option value="">{!watchOnly && catalog.length>data.watch.length && !q.trim() ? "Lista habitual" : "Todas las categorías"}</option>
            {!watchOnly && catalog.length > data.watch.length && <option value="*">Todo el catálogo</option>}
            {distinct.map(c => <option key={c} value={c}>{categories[c] ?? c}</option>)}
          </select>
          <select aria-label="Ordenar precios" value={sort} onChange={e=>order(e.target.value)}>
            <option value="watch">Orden de la lista</option><option value="up">Mayores subidas</option>
            <option value="down">Mayores caídas</option><option value="high">Mayor precio</option>
            <option value="low">Menor precio</option><option value="volume">Más volumen</option>
          </select>
        </div>
        <div className="quotes-head" aria-hidden="true">
          <span>{rows.length} {rows.length===1 ? "objeto" : "objetos"}</span><span>Precio</span><span>Evolución</span><span>24 h</span>
        </div>
        <div className="quotes-scroll" ref={list}>
          {visible.map(row => {
            const { item } = row;
            return <div key={item.id} className="book-row" data-picked={selected===row}>
              <FollowButton actions={actions} item={item}/>
              <a href={(watchOnly ? "#seguimiento-" : "#precio-")+item.id} aria-current={selected===row || undefined}
                onClick={e=>{ if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) open(); }}>
                <MarketIcon item={item} size={41}/>
                <span className="quote-name"><b>{item.nameEs ?? item.name}</b>{item.nameEs && <small>({item.name})</small>}</span>
                <Coin unit={row.unit} value={row.value} size={19}/>
                <span className="row-line"><Spark values={row.values}/></span><Delta value={row.delta}/><ChevronRight size={15}/>
              </a>
            </div>;
          })}
          {visible.length < rows.length && <div className="more-prices"><button type="button" className="quiet"
            onClick={()=>show(visible.length + 60)}>Mostrar {Math.min(60, rows.length-visible.length)} más · {visible.length} de {rows.length}</button></div>}
          {!rows.length && <div className="no-hits"><Search size={24}/><p>No hay resultados para estos filtros.</p>
            <button type="button" className="quiet" onClick={()=>{ query("");pick(""); }}>Quitar filtros</button></div>}
        </div>
        <div className="quotes-foot">
          <span>Variación en {unit === "auto" ? "la moneda de cada fila" : units[unit]} · 24 h</span>
          {watchOnly ? <a href="#precios"><Coins size={16}/>Todos los precios</a> : <a href="#seguimiento"><Star size={15}/>Seguimiento ({count}) <ChevronRight size={14}/></a>}
        </div>
      </section>
      <div className="inspector-wrap" ref={panel}>
        {selected ? <PriceDetail data={data} item={selected.item} unit={selected.unit} actions={actions}/> :
          <section className="folio no-hits"><Coins size={31}/><p>Elige un objeto para consultar las lecturas.</p></section>}
        <button type="button" className="quiet to-list" onClick={()=>list.current?.closest("section")?.scrollIntoView({block:"start"})}>Volver a la lista</button>
      </div>
    </div>}
  </div>;
}
