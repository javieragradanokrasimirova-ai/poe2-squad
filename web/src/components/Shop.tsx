import { useState } from "react";
import { ArrowRight, Check, Copy, ExternalLink, Gem, SlidersHorizontal, ShoppingBag } from "lucide-react";
import { tradeUrl } from "../route";
import { bestListing, bestVariant, convert, currencies, elementName, elements, findItem, isCurrent, liveQuote, stale, suggest, toMapBuy, upper } from "../market";
import type { MapBuy, Upgrade } from "../types";
import { ItemName } from "./Loadout";
import { Bilingual, fmt, GameIcon } from "./ui";
import { BuyLinks, Coin, MarketIcon, QuoteNote } from "./MarketUI";
import type { PlayerPage } from "./Today";

function CopyName({ name }: { name: string }) {
  const [copied, show] = useState(false);
  const [failed, fallback] = useState(false);
  return failed ? <input className="copy-fallback" aria-label="Nombre en inglés" readOnly value={name} onFocus={e => e.target.select()} autoFocus /> :
    <button className="icon-btn" type="button" aria-label={"Copiar " + name} title={copied ? "Nombre copiado" : "Copiar nombre en inglés"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(name);
          show(true);
          window.setTimeout(() => show(false),2000);
        } catch { fallback(true); }
      }}>
      {copied ? <Check size={16}/> : <Copy size={15}/>}
    </button>;
}

function Supplies({ data, state }: PlayerPage) {
  const plan = state.snapshot?.plan;
  const wanted = Object.entries(plan?.supplies ?? {});
  return <section className="plate supplies">
    <div className="plate-head"><h2><Gem/>Mercado de divisas</h2></div>
    <p className="subtext">{wanted.length ? "Cantidades según el montaje. Comprueba en el juego qué tienes y cuánto Oro cobra." : plan ? "No hay materiales pendientes que se puedan confirmar." : "Las cantidades dependen de la foto del personaje."}</p>
    {wanted.map(([id,n]) => {
      const item = stale(data.market.generatedAt) ? undefined : findItem(data,id);
      return item ? <div key={id} className="supply">
        <MarketIcon item={item} size={38} />
        <div>
          <strong>{n} × {item.nameEs}</strong>
          <span className="en">({item.name})</span>
          <div className="total"><Coin unit="exalted" value={n*item.valueExalted} size={18}/><span>≈</span><Coin unit="chaos" value={item.valueChaos ? n*item.valueChaos : null} size={18}/>
            <span>≈</span><Coin unit="divine" value={item.valueDivine ? n*item.valueDivine : null} size={18}/></div>
        </div>
        <CopyName name={item.name} />
      </div> : <p className="subtext" key={id}>Sin precio de la liga para {id.replaceAll("-"," ")}.</p>;
    })}
    {wanted.length > 0 && <p className="subtext">Precio total por fila. Se recalcula con la ficha de <a href="?vista=liche#hoy">Mi Liche</a>.</p>}
  </section>;
}

function Filters({ buy, upgrade, ...props }: PlayerPage & { buy: MapBuy; upgrade?: Upgrade }) {
  const { data, state } = props;
  const [picked, choose] = useState<boolean | null>(null);
  const wide = picked ?? (upgrade ? bestVariant(upgrade) === upgrade.wide : false);
  const [fee, setFee] = useState("");
  const [limit, setLimit] = useState("");
  const sameLeague = isCurrent(data.market) && !stale(data.market.generatedAt);
  const profile = state.snapshot?.profile;
  const variant = wide ? upgrade?.wide : upgrade?.goal;
  const quote = !fee && !limit && !state.lost && !state.snapshot?.stale ? liveQuote(variant?.quote ?? null) : null;
  const best = sameLeague ? bestListing(quote,data.market.rates) : undefined;
  const ceiling = Number(limit.replace(",", "."));
  const capped = sameLeague && limit.length > 0;
  const caps = capped ? currencies.map(unit => {
    const cap = convert(ceiling,data.market.rates,"divine",unit);
    return cap !== null && cap > 0 ? Math.floor(cap * 100 + 1e-8)/100 : 0;
  }) : undefined;
  const base = wide ? buy.wide : buy.query;
  return <div className="filter-body">
    <div className="filter-heading">
      <div className="gem"><GameIcon slug={buy.icon} size={42}/><h3><Bilingual text={buy.title}/></h3></div>
      <div className="segmented" aria-label="Exigencia de la búsqueda" role="group">
        {["Objetivo","Flexible"].map((label,i)=><button type="button" key={label} aria-pressed={wide === !!i}
          onClick={() => choose(!!i)}>{label}</button>)}
      </div>
    </div>
    {profile && upgrade?.removed && variant?.after && variant.rolls && <div className="calculator">
      <p className="small">Si sustituyes <b>{upgrade.base && <ItemName en={upgrade.base}/>}</b></p>
      <div className="calc-grid">
        <span></span>{elements.map(k => <b className={k} key={k}>{elementName[k]}</b>)}
        <span>Ahora</span>{elements.map(k => <span key={k}>{profile.metrics[k]} %</span>)}
        <span>Quitas</span>{elements.map(k => <span key={k}>{upgrade.removed![k] || "—"}</span>)}
        <span>Buscas</span>{elements.map(k => <span key={k}>{variant.rolls![k] || "—"}</span>)}
        <span>Quedaría</span>{elements.map(k => <strong className={variant.after![k] >= upper ? "up" : k} key={k}>{variant.after![k]} %</strong>)}
      </div>
      <p className="muted small">Estimación sin viales. Incluye implícitos y runas de la pieza que sale. El excedente sobre el 75 % no cuenta como mejora.</p>
    </div>}
    <ul className="list asks">{(wide ? buy.wideAsks : buy.asks).map(ask => <li key={ask}>{ask}</li>)}</ul>
    {!fee && !limit && <div className="offer-action">
      <a className="btn primary" href={tradeUrl(data.market.targetLaunchLeague,state.lang,base,state.level)} target="_blank" rel="noreferrer">Ver todas las monedas <ExternalLink size={14}/></a>
      {upgrade && <span>{best && <strong><Coin unit={best.unit} value={best.price}/> {best.gold != null && " + " + fmt(best.gold,0) + " Oro"}</strong>}
        <QuoteNote quote={quote}/></span>}
    </div>}
    <BuyLinks {...{ buy, state, caps, quote }} rates={data.market.rates} league={data.market.targetLaunchLeague} options={{wide,fee:Number(fee)}}/>
    {upgrade && <p className="quote-note">{fee || limit ? "Los topes personalizados se aplican al abrir el mercado." :
      quote ? "Precios de los primeros anuncios. Puede haber más ofertas en otras monedas." :
      wide ? "Los filtros flexibles se consultan cuando el objetivo no da resultados y queda margen." :
      "El panel consulta las piezas por turnos. Puedes abrir el mercado en cualquier momento."}</p>}
    <div className="filters-assist">
      <span>Nivel ≤ {state.level}</span><span>Compra instantánea</span><span>Menor precio primero</span>
    </div>
    {profile && <p className="muted small">Antes de pagar, revisa los atributos y lo que perderías en otros modificadores. Ahora tienes {fmt(profile.metrics.str)} de Fuerza, {fmt(profile.metrics.dex)} de Destreza y {fmt(profile.metrics.int)} de Inteligencia.</p>}
    <details className="faq option-fields">
      <summary>Topes opcionales e idioma de trade2</summary>
      <div className="limits">
        <label>Tope en divinos
          <input type="text" inputMode="decimal" maxLength={9} disabled={!sameLeague} value={limit} placeholder="Sin tope"
            onChange={e=>{ if (/^\d*([.,]\d{0,2})?$/.test(e.target.value)) setLimit(e.target.value); }} />
        </label>
        <label>Oro máximo
          <input type="number" inputMode="numeric" min={1} placeholder="Sin tope" value={fee} onChange={e=>setFee(e.target.value ? String(Math.max(1,Math.floor(+e.target.value))) : "")}/>
        </label>
        <label>Idioma
          <select className="select" value={state.lang} onChange={e=>state.setLang(e.target.value==="es"?"es":"en")}>
            <option value="en">Inglés</option><option value="es">Español</option>
          </select>
        </label>
      </div>
    </details>
    {buy.why && <p className="muted"><Bilingual text={buy.why}/></p>}
    <p className="small muted">Confirma filtros, precio y Oro en trade2. Si te pide iniciar sesión, vuelve a pulsar el enlace después.</p>
  </div>;
}

export default function Shop(props: PlayerPage) {
  const {data, state, hash} = props;
  const {mapBuys,uniques} = data.route!;
  const plan = state.snapshot?.plan;
  const live = plan?.buys.length ? plan : null;
  const choices = live ? live.buys.map(toMapBuy) : mapBuys;
  const key = hash === "ring" ? "ring1" : hash;
  const suggested = live ? suggest(live,data.market)?.buy.slot : null;
  const buy = choices.find(b => b.slot === key || b.slot === hash) ?? choices.find(b => b.slot === suggested) ?? choices[0];
  const upgrade = live?.buys.find(b => b.slot === buy.slot);
  return <div className="columns shop">
    <section className="plate">
      <div className="plate-head">
        <h2><SlidersHorizontal />{live ? "Mejoras para tu equipo" : "Filtros de referencia"}</h2>
        <a className="link" href="?vista=liche#etapa">Nivel {state.level}</a>
      </div>
      {state.snapshot?.stale && live && <p className="subtext warn">Foto antigua. Comprueba que sigues llevando el mismo equipo.</p>}
      <nav className="buy-slots" aria-label="Pieza a buscar">
        {choices.map(item => {
          const option = live?.buys.find(b=> b.slot === item.slot);
          const quote = option && !state.lost && !state.snapshot?.stale ? liveQuote(bestVariant(option).quote) : null;
          const price = isCurrent(data.market) && !stale(data.market.generatedAt) ? bestListing(quote,data.market.rates) : null;
          return <a key={item.slot} href={"#" + item.slot} aria-current={buy.slot === item.slot ? "true" : undefined}>
            <GameIcon slug={item.icon} size={32}/>{item.title.split(" (")[0]}
            {option && <small>{price ? <Coin value={price.price} unit={price.unit} size={15}/> : quote?.total === 0 ? "Sin ofertas" : "—"}</small>}
          </a>;
        })}
      </nav>
      <Filters {...props} key={buy.slot + state.level + (state.snapshot?.profile?.checkedAt ?? "")} buy={buy} upgrade={upgrade}/>
    </section>
    <aside className="side">
      <Supplies {...props}/>
      <section className="plate secondary-buys">
        <div className="plate-head"><h2><ShoppingBag />Otras piezas</h2></div>
        <div className="panel-body">
          <a className="link" href="?vista=liche#etapa">Armas y alternativas por etapa <ArrowRight size={14}/></a>
          <details className="faq"><summary>Únicos de referencia</summary>
            {uniques.filter(u=>u.buy).map(u=> <a className="unique-link" key={u.nameEn} href={tradeUrl(data.market.targetLaunchLeague,state.lang,state.lang === "es" ? u.queryEs : u.query,state.level)} target="_blank" rel="noreferrer">
              <GameIcon slug={u.icon} size={30} /><span>{u.nameEs} <span className="en">({u.nameEn})</span></span><ExternalLink size={13}/>
            </a>)}
            <p className="small muted">Revisa los requisitos y el filtro de nivel en trade2.</p>
          </details>
        </div>
      </section>
    </aside>
  </div>;
}
