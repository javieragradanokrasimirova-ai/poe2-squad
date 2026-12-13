import { useState } from "react";
import { ArrowRight, Check, ChevronRight, Copy, ExternalLink, Gem, SlidersHorizontal, ShoppingBag } from "lucide-react";
import { tradeUrl, useStored } from "../route";
import { cheapest, convert, currencies, elementalMinimums, elementName, elements, findItem, isCurrent, missing, observedPrices, replacement, ringRolls, supplies, type Resists } from "../market";
import type { MapBuy, Profile } from "../types";
import { Bilingual, fmt, fmtDate, GameIcon } from "./ui";
import { BuyLinks, Coin, MarketIcon } from "./MarketUI";
import { CheckStep, type PlayerPage } from "./Today";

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

function Supplies({ data, profile, done }: PlayerPage) {
  const wanted = supplies(data.route!,profile,done);
  return <section className="plate supplies">
    <div className="plate-head"><h2><Gem/>Mercado de divisas</h2></div>
    <p className="subtext">{wanted.length ? "En el juego · Copia el nombre y confirma la cantidad y el Oro." : <>No hay compras pendientes. <a href="?vista=liche#hoy">Ver mi plan</a></>}</p>
    {wanted.map(([id,n]) => {
      const item = findItem(data,id);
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
    {wanted.length > 0 && <p className="subtext">Totales por fila. Se ocultan las tareas completadas en <a href="?vista=liche#hoy">Mi Liche</a>.</p>}
  </section>;
}

type Removed = Record<keyof Resists, string>;
const blank: Removed = { cold:"", fire:"", lightning:"", chaos:"" };

function RingCalculator({ profile, rolls, setRolls }: {
  profile: Profile; rolls: Resists; setRolls: (v: Resists) => void;
}) {
  const [old, setOld] = useStored<Removed>("old-ring", blank);
  const [count, setCount] = useState(0);
  const known = elements.every(key => old[key] !== "");
  const removed = Object.fromEntries(elements.map(k => [k, Number(old[k])])) as Resists;
  const total = replacement(profile, removed, rolls, count);
  const target = elementalMinimums(profile, removed, count, rolls.chaos);
  const empty = elements.every(k => !rolls[k]);
  return <div className="calculator">
    <div className="calc-grid">
      <span></span>{elements.map(k => <b className={k} key={k}>{elementName[k]}</b>)}
      <span>Tu ficha</span>{elements.map(k => <span key={k}>{profile[k]} %</span>)}
      <span>Quitas (%)</span>{elements.map(k => <input type="number" inputMode="numeric" min="0" max="200" key={k}
        aria-label={"Anillo actual · " + elementName[k]} placeholder="?" value={old[k]}
        onChange={e => setOld({...old,[k]:e.target.value === "" ? "" : String(Math.min(200, Math.max(0, Math.trunc(Number(e.target.value)))))})}/>)}
      <span>Buscas (%)</span>{elements.map(k => <input type="number" inputMode="numeric" min="0" max="200" key={k}
        aria-label={"Anillo nuevo · " + elementName[k]} value={rolls[k] || ""} placeholder="0"
        onChange={e => setRolls({...rolls,[k]:Math.min(200,Math.max(0,Math.trunc(Number(e.target.value))))})} />)}
      <span>Quedaría</span>{elements.map(k => <strong className={old[k] === "" ? "" : missing(total[k]) ? k : "up"} key={k}>
        {old[k] === "" ? "—" : Math.min(75,total[k]) + " %"}
      </strong>)}
    </div>
    <p className="small muted">En «Quitas», cuenta también el implícito. Escribe 0 donde no aporte nada. «Buscas» cambia los filtros de las tres monedas.</p>
    <div className="setting">
      <label htmlFor="runes">Runas glaciales nuevas en armadura</label>
      <select className="select" id="runes" value={count} onChange={e => setCount(Number(e.target.value))}>
        {[0,1,2,3,4].map(n => <option key={n} value={n}>{n} · +{18*n} % frío</option>)}
      </select>
    </div>
    <div className="fit-ring">
      <button className="btn ghost" type="button" disabled={!known || elements.some(k => target[k] > 200)}
        onClick={() => setRolls(target)}>Ajustar al 75 % elemental</button>
      <span className="small muted">{known
        ? "Cuenta las runas elegidas y mantiene el mínimo de caos. Si no hay ofertas, reparte los mínimos entre varias piezas."
        : "Completa las cuatro casillas de «Quitas» para calcular los mínimos."}</span>
    </div>
    {known && <p className="small" role="status">Estimación sin protección temporal. {elements.some(k => missing(total[k]))
      ? "Falta " + elements.filter(k => missing(total[k])).map(k => elementName[k].toLowerCase() + " +" + missing(total[k]) + " %").join(", ") + "."
      : "Llegas al 75 % en las cuatro resistencias."} Solo cuenta huecos vacíos.</p>}
    {empty && <p className="notice">Añade al menos una resistencia para buscar.</p>}
  </div>;
}

function Filters({ buy, ...props }: PlayerPage & { buy: MapBuy }) {
  const { data, profile, state, done, setDone } = props;
  const [wide, setWide] = useState(props.hash === "ring-flex");
  const [custom, changeRolls] = useState<Resists | undefined>();
  const [fee, setFee] = useState("");
  const [limit, setLimit] = useState("");
  const isRing = buy.slot === "ring";
  const prices = !custom && !fee && !limit ? observedPrices(data,buy.slot,wide,state.level) : undefined;
  const sameLeague = isCurrent(data.market);
  const best = sameLeague ? cheapest(prices,data.market.rates) : undefined;
  const ceiling = Number(limit.replace(",", "."));
  const capped = sameLeague && limit.length > 0;
  const caps = capped ? currencies.map(unit => {
    const cap = convert(ceiling,data.market.rates,"divine",unit);
    return cap !== null && cap > 0 ? Math.floor(cap * 100 + 1e-8)/100 : 0;
  }) : undefined;
  const checked = done.includes(buy.slot);
  const simpleName = buy.title.split(" (")[0];
  const roll = custom ?? (isRing ? ringRolls(wide ? buy.wide : buy.query) : undefined);
  return <div className="filter-body">
    <div className="filter-heading">
      <div className="gem"><GameIcon slug={buy.icon} size={42}/><h3><Bilingual text={buy.title}/></h3></div>
      <div className="segmented" aria-label="Exigencia de la búsqueda" role="group">
        {["Objetivo","Flexible"].map((label,i)=><button type="button" key={label} aria-pressed={!custom && wide === !!i}
          onClick={() => {setWide(!!i);changeRolls(undefined);}}>{label}</button>)}
      </div>
    </div>
    {roll ? <div className="rolls">{elements.filter(k=>roll[k]).map(k=>
      <span key={k} className={k}>+{roll[k]} % {elementName[k].toLowerCase()}</span>)}</div>
    : <ul className="list asks">{(wide ? buy.wideAsks : buy.asks).map(ask => <li key={ask}>{ask}</li>)}</ul>}
    <BuyLinks {...{ buy, state, prices, caps }} league={data.market.targetLaunchLeague} options={{wide,ring:custom,fee:Number(fee)}}/>
    {prices && <p className="quote-note">
      <b>Visto el {fmtDate(data.ladder.prices[buy.slot].observedAt)}.</b> {best && <>Desde {fmt(best.div,2)} div al cambio actual. </>}
      El Oro corresponde a un anuncio a ese precio. Comprueba que siga disponible.
    </p>}
    <div className="filters-assist">
      <span>Nivel ≤ {state.level}</span><span>Compra instantánea</span><span>Menor precio primero</span>
    </div>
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
    {capped && ceiling > profile.budget && <p className="warn small">El tope supera tu presupuesto de {fmt(profile.budget,2)} divinos.</p>}
    <p className="muted"><Bilingual text={buy.why}/></p>
    {roll && <RingCalculator profile={profile} rolls={roll} setRolls={changeRolls} />}
    <p className="small muted">{prices && state.lang === "en" ? "Filtros vistos en trade2." : "Comprueba los filtros al abrir trade2."} Si te pide iniciar sesión, vuelve a pulsar la moneda después.</p>
    {["ring","jewel"].includes(buy.slot) && <div className="purchased">
      <CheckStep {...{done,setDone}} id={buy.slot} title={simpleName + " conseguido"} />
      <span>{checked ? "Hecho en Mi Liche" : "Marcar como hecho en Mi Liche"}</span>
      {checked && <button className="link" onClick={props.edit}>Actualizar ficha <ChevronRight size={14}/></button>}
    </div>}
  </div>;
}

export default function Shop(props: PlayerPage) {
  const {data, state, hash} = props;
  const {mapBuys,uniques} = data.route!;
  const buy = mapBuys.find(b => b.slot === (hash === "ring-flex" ? "ring" : hash)) ?? mapBuys[0];
  return <div className="columns shop">
    <section className="plate">
      <div className="plate-head">
        <h2><SlidersHorizontal />Buscar en trade2</h2>
        <button className="link" onClick={props.edit}>Nivel {state.level} <ChevronRight size={14}/></button>
      </div>
      <nav className="buy-slots" aria-label="Pieza a buscar">
        {mapBuys.map(item => <a key={item.slot} href={"#" + item.slot} aria-current={buy.slot === item.slot ? "true" : undefined}>
          <GameIcon slug={item.icon} size={32}/>{item.title.split(" (")[0]}
        </a>)}
      </nav>
      <Filters {...props} key={hash === "ring-flex" ? hash : buy.slot} buy={buy}/>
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
