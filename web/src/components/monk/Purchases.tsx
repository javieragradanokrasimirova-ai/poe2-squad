import { useState } from "react";
import { ArrowUpRight, Check, ChevronRight, Coins, ShoppingBag } from "lucide-react";
import { MONK_GEAR, MONK_SUPPLIES, kindLabel, monkQuery, type MonkGear } from "../../monk";
import { BUDGETS, PURCHASES, limitQuery, proofLabel, type Observed, type Purchase } from "../../monkEndgame";
import { findItem, freshness, tradeUrl } from "../../market";
import { useNow } from "../../clock";
import { Coin, CopyName } from "../shared/MarketUI";
import { fmt, fmtDate } from "../shared/ui";
import { Choice, Entity, Mark, Measure, PageHead, Picture, TextLink, WeaponSwitch } from "./Common";
import { external, priceFor, sectionLink, type Journey, type WithBuild } from "./journey";
import { buyImage, tierForVariant } from "./upgrades";
import "./purchases.css";

type Props = WithBuild & { palm: boolean; hash: string };
type Show = "pending" | "all" | "done";
type Entry = { id: string; es: string; en: string; image: string; hint: string; done: boolean; toggle: () => void; level: number;
  campaign?: MonkGear; purchase?: Purchase };

function buildEntries(build: Journey, palm: boolean, pinned: string): Entry[] {
  const { level, monk, plan, list, progress } = build;
  if (palm) {
    const target = PURCHASES.find(p => p.id === pinned);
    const available = target && !list.includes(target) ? [target, ...list] : list;
    return available.map(p => ({
      id:p.id, es:p.es, en:p.en, level:p.level, image:buyImage(p), purchase:p,
      done:progress.buys.includes(p.id), toggle:() => build.mark("buys",p.id),
      hint:p.slot + (p.avoid ? " · Opcional" : p.tier > build.budget.div ? " · Otra franja" :
        build.detected(p.id) ? " · En PoB2" : p.level>level ? " · Nv. " + p.level : p.where === "exchange" ? " · Divisas" : ""),
    }));
  }
  return [...plan.now,...plan.next,...plan.later,...plan.owned,...plan.past].map(g => ({
    id:g.key.replaceAll(" ","-"), es:g.es, en:g.en, level:g.level, image:g.en, campaign:g, done:monk.owned.includes(g.key),
    toggle:() => monk.toggle(g.key), hint:"Nv. " + g.level + " · " + (g.variant ?? kindLabel(g.kind))
      + (plan.past.includes(g) ? " · Sustituida" : plan.next.includes(g) ? " · Próxima" : ""),
  }));
}
export function Supplies({ build }: WithBuild) {
  const { data } = build;
  const fresh = freshness(data.market,useNow()) === "fresh";
  return <section className="folio folio-pad provision">
    <h2>Materiales de campaña</h2>
    <div>{MONK_SUPPLIES.map(s => {
      const item = s.id && fresh ? findItem(data,s.id) : undefined;
      const total = item && s.count ? item.valueExalted * s.count : null;
      return <article key={s.en}>
        <Picture name={s.en} size={45} slot/><div>
          <Entity en={s.en} es={item?.nameEs ?? s.es}/><p>{s.amount}</p>
          {s.id ? <a href={"?vista=comercio#precio-" + s.id}>{total != null ? <>≈ <Coin unit="exalted" value={total} size={17}/> en total</> : "Consultar precio"}</a> :
            <span className="small-note">Mercado de divisas (Currency Exchange)</span>}
        </div>
      </article>;
    })}</div>
  </section>;
}
function PriceSeen({ entry }: { entry: Observed }) {
  return <div className="price-seen"><strong>{entry.price}</strong>
    {entry.gold && <span>Oro · {entry.gold}</span>}
    <small title={entry.text}>{entry.total != null ? fmt(entry.total,0) + " anuncios · " : ""}{fmtDate(entry.at)}</small>
  </div>;
}
function PurchaseDetail({ build, item }: WithBuild & { item: Entry }) {
  const { level, budget, league, data } = build;
  const p = item.purchase;
  const g = item.campaign;
  const now = useNow();
  const recent = freshness(data.market,now) === "fresh";
  const rate = recent ? data.market.rates.divineToExalted : null;
  const [cap, setCap] = useState<number | null>(null);
  const [gold, setGold] = useState<number | null>(null);
  const [byLevel, setByLevel] = useState(true);
  const quote = p?.where === "exchange" ? priceFor(data,p.en,p.watchId) : undefined;
  const live = recent ? quote : undefined;
  const limitsUnavailable = !!cap && (!rate || cap*rate<1);
  return <section className="folio buy-detail" aria-label="Detalle de compra">
    <div className="buy-title">
      <Picture name={item.image} size={68} slot/>
      <div><small className="overline">{item.hint}</small>
        <h2>{item.es}</h2><span className="en">({item.en}{g?.base && g.en!==g.base ? " · " + g.base : ""})</span></div>
      <CopyName name={item.en}/>
    </div>
    <div className="purchase-body">
      {p && p.tier > budget.div && <p className="warning-note">Fuera de la franja elegida. La guía lo contempla desde {p.tier} div.</p>}
      {item.level > level && <p className="warning-note">Para más adelante · Nivel {item.level} de la guía.</p>}
      {p && build.detected(p.id) && <p className="frost">Aparece en PoB2. Compara los valores antes de comprar otra unidad.</p>}
      {p && <p className="reason-label">{proofLabel[p.proof]} · {p.where === "trade" ? "Búsqueda en trade2" : p.where === "exchange" ? "Mercado de divisas" : "Comprobación manual"}</p>}
      <p>{p?.avoid && <strong>Sin prioridad. </strong>}{p?.why ?? g?.note}</p>
      {g && <>
        {g.until && <p className="small-note">Se sustituye desde el nivel {g.until}.</p>}
        <a className="action" href={tradeUrl(league,"en",monkQuery(g),g.level)} {...external}>Buscar en trade2 <ArrowUpRight size={16}/></a>
        <p className="small-note">Compra instantánea, con el nivel de requisito de la pieza. Revisa la base, los requisitos tras añadir runas y el coste en Oro.</p>
      </>}
      {p?.where === "trade" && <>
        <div className="cap-fields">
          <Measure label="Tope por pieza" value={cap} set={setCap} max={1000} unit="div"/>
          <Measure label="Oro máximo" value={gold} set={setGold} max={10000000} unit="Oro"/>
          <label><input type="checkbox" checked={byLevel} onChange={e => setByLevel(e.target.checked)}/>Requisito máximo de nivel {level}</label>
        </div>
        {limitsUnavailable && <p className="warning-note">{rate ? "El tope equivale a menos de un exaltado." : "Falta una tasa reciente para aplicar el tope."} Quita o ajusta el límite para abrir la búsqueda.</p>}
        <div className="variant-list">{p.variants.map(v => {
          const href = tradeUrl(league,"en", limitQuery(v.query, {maxDiv:cap, divineToExalted:rate, maxGold:gold}),byLevel ? level : undefined);
          return <div key={v.id}>
            <a href={limitsUnavailable ? undefined : href} aria-disabled={limitsUnavailable || undefined} {...external}
              aria-label={"Buscar " + p.es + " · " + v.label + " en trade2"}>
              <span><small>{tierForVariant(v) ?? "Alternativa"} · trade2</small><strong>{v.label}</strong></span><ArrowUpRight size={18}/></a>
            {v.observed ? <PriceSeen entry={v.observed}/> : <span className="small-note">Sin cotización</span>}
          </div>;
        })}</div>
        <p className="small-note">Anuncios históricos. La fecha corresponde a la muestra, sin aplicar tus topes. Verifica los filtros, el Oro y el precio actual en trade2.</p>
      </>}
      {p?.where === "exchange" && <div className="exchange-place">
        <h3><Coins size={18}/> Mercado de divisas (Currency Exchange)</h3>
        {live ? <a href={"?vista=comercio#precio-" + live.id}>Índice ≈ <Coin unit="exalted" value={live.valueExalted}/></a> :
          p.observed && <><p className="small-note">Lectura histórica de poe2scout</p><PriceSeen entry={p.observed}/></>}
        {!live && quote && <TextLink href={"?vista=comercio#precio-" + quote.id}>Último índice y seguimiento</TextLink>}
        <p>Busca el nombre en el juego y confirma la orden y el Oro antes del intercambio.</p>
      </div>}
      {p?.where === "advice" && <p className="small-note">Sin filtro verificado. Comprueba los modificadores en el juego.</p>}
      <div className="buy-mark"><Mark active={item.done} name={item.es} off={p ? "Marcar como comprado" : "Lo tengo"} on={p ? "Comprado" : "En el alijo"} onClick={item.toggle}/>
        <TextLink href={sectionLink(!!p,"equipo")}>Comparar equipo</TextLink>
      </div>
    </div>
  </section>;
}
export default function Purchases({ build, palm: initial, hash }: Props) {
  const [palm,setPalm] = useState(initial);
  const { level,progress,budget,update } = build;
  const deep = hash.replace(/^monje-(?:mapas-compra|equipo-compras)-/, "");
  const [pinned, pin] = useState(deep === hash ? "" : deep);
  const [filter, show] = useState<Show>(pinned ? "all" : "pending");
  const entries = buildEntries(build,palm,pinned);
  const active = entries.filter(row => !row.campaign?.until || row.campaign.until>level);
  const pending = active.filter(row => !row.done && !row.purchase?.avoid &&
    !(palm && ((row.id === "gloves" && progress.buys.includes("maligaro")) ||
      (row.id === "maligaro" && progress.buys.includes("gloves")))));
  const done = entries.filter(row => row.done);
  const shown = filter === "all" ? entries : filter === "done" ? done : pending;
  const selected = shown.find(g => g.id===pinned) ?? (palm && filter === "pending" && build.nextBuy ?
    shown.find(g => g.id===build.nextBuy?.id) : null) ?? shown[0];
  const change = (f: Show) => { show(f); pin(""); };
  return <div className="purchase-view">
    <PageHead title="Lista de compras" eyebrow={"Nivel " + level + " · " + (palm ? "Palma y mapas" : "Campaña")}>
      <WeaponSwitch palm={palm} set={v => { setPalm(v); change("pending"); }}/>
    </PageHead>
    {palm && <div className="folio budget-bar">
      <div><strong>Presupuesto orientativo</strong><p>{budget.note}</p></div>
      <Choice name="Presupuesto" options={BUDGETS.map(b => [b.id,b.label] as const)} value={progress.budget}
        onChange={budget => { update(p => ({...p,budget})); change("pending"); }}/>
    </div>}
    <div className="buy-grid">
      <section className="folio priority-list">
        <div className="row-head"><h2><ShoppingBag/>Prioridad</h2>
          <Choice name="Estado de compras" options={[["pending","Pendientes " + pending.length],["done","Marcadas " + done.length],["all","Todas"]]}
            value={filter} onChange={change}/></div>
        {shown.map((row,i) => <div key={row.id} className="priority-row" data-current={selected?.id === row.id} data-done={row.done}>
          <button type="button" className="open-buy" aria-pressed={selected?.id === row.id}
            onClick={() => { pin(row.id); if (matchMedia("(max-width: 900px)").matches)
              requestAnimationFrame(() => document.querySelector(".buy-detail")?.scrollIntoView({block:"start"})); }}>
            <i>{i+1}</i><Picture name={row.image} size={45} slot/>
            <span><b>{row.es}</b> <span className="en">({row.en})</span><small>{row.hint}</small></span><ChevronRight size={17}/>
          </button>
          <Mark name={row.es + " nivel " + row.level} active={row.done} compact onClick={row.toggle}/>
        </div>)}
        {!shown.length && <div className="empty-buys"><Check size={18}/><span>{filter==="done" ? "No hay compras marcadas." : "Sin compras pendientes en esta franja."}</span>
          <button className="link" onClick={() => change("all")}>Ver todas</button></div>}
        <p className="small-note">{palm ? "El presupuesto es orientativo. En Todas puedes revisar también las alternativas y las piezas sin prioridad." :
          "Las mismas marcas que en Equipo. Las piezas sustituidas aparecen en Todas."}</p>
      </section>
      {selected && <PurchaseDetail build={build} item={selected}/>}
    </div>
    {!palm && <Supplies build={build}/>}
    <div className="source-row">Propuestas de la guía · Enlaces de compra instantánea en inglés
      <a href="?vista=comercio#tasas">Calcular el coste</a><a href="?vista=monje#monje-guia">Ver guía</a>
    </div>
  </div>;
}
