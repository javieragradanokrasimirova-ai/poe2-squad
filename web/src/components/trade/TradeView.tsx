import { useState } from "react";
import { ArrowDownUp, ArrowRight, Bell, Calculator, ChevronDown, CircleAlert, Coins, ExternalLink, Search, TrendingDown, TrendingUp, X } from "lucide-react";
import type { Alert, Currency, Dashboard, MarketItem } from "../../types";
import {
  autoUnit, change, coinNames, convert, currencies, exchangeTime, goldReturns, isCurrent, opportunities, rate, stale, trend, units,
  volumeDivine,
} from "../../market";
import { useNow } from "../../clock";
import { Bilingual, fmt, fmtDate, GameIcon, onArrows, until } from "../shared/ui";
import { type MonkProgress } from "../../route";
import { Coin, Delta, MarketIcon, Spark } from "../shared/MarketUI";
import { Hover } from "../shared/ItemTooltip";
import { MonkShopping } from "../monk/MonkCampaign";
import { MarketSignals } from "./MarketSignals";
import { CraftCalc } from "./CraftCalc";

type AlertsProps = { alerts: Alert[]; seen: string[]; hide: (id: string) => void; restore: () => void };
type TradeProps = AlertsProps & { data: Dashboard; monk: MonkProgress; tab: string; hash: string };

export function TradeBanner({ data, monkLevel: level }: { data: Dashboard; monkLevel: number }) {
  const { market } = data;
  const [unit, setUnit] = useState<"exalted" | "chaos">("exalted");
  const values = market.history.map(row => rate(row,unit));
  const live = isCurrent(market);
  return <section className="banner trade-banner" aria-label="Resumen de comercio">
    <img className="banner-art" src="./comercio.webp" width="1200" height="480" alt="" fetchPriority="high"/>
    <div className="banner-info">
      <h1>Comercio</h1>
      <div className="purse"><span>Precios de liga · Monje de nivel {level}</span></div>
      <a className="link" href="?vista=comercio#vender">Qué vender <ArrowRight size={14} /></a>
      <a className="link" href="#tasas">Convertir divisas <ArrowRight size={14} /></a>
    </div>
    <div className="rate-graph">
      <div className="res-head"><h2>Orbe divino</h2>
        <div className="segmented" role="group" aria-label="Moneda del gráfico" data-arrows onKeyDown={onArrows}>
          {(["exalted","chaos"] as const).map(key => <button key={key} type="button" aria-pressed={unit === key} onClick={() => setUnit(key)}>{units[key]}</button>)}
        </div>
      </div>
      {live ? <>
        <div className="chart-value"><Coin unit={unit} value={rate(market.rates,unit)} size={28}/><Delta value={change(values)}/><small>24 h</small></div>
        {values.filter(Boolean).length > 1 ? <Spark values={values} large/> : <span className="muted small">Aún no hay historial suficiente.</span>}
        <div className="chart-time"><span>Hace 24 h · {fmt(values[0])} {units[unit]}</span><span title="Hora de la foto del intercambio">{fmtDate(exchangeTime(market))}</span></div>
      </> : <p className="muted">Sin datos de la liga actual</p>}
    </div>
  </section>;
}

export function TradeView(props: TradeProps) {
  const { tab, data, hash } = props;
  if (tab === "avisos") return <Alerts {...props} />;
  if (tab === "comprar") return <MonkShopping data={data} monk={props.monk}/>;
  if (!isCurrent(data.market)) return <div className="plate panel-body">Precios pendientes de {data.market.targetLaunchLeague}. Puedes seguir consultando los filtros de compra.</div>;
  if (tab === "tasas") return <><Converter data={data}/><CraftCalc data={data}/></>;
  return <div className="desk-stack">
    <MarketSignals data={data}/>
    <div id="vender"><Sell data={data}/></div>
    <Prices data={data} pinned={hash.replace(/^precio-/, "")} key={hash}/>
  </div>;
}

const categories: Record<string, string> = { crafting: "Fabricación", build: "Personaje", mercado: "Mercado", liga: "Liga" };
const trade2 = /^https:\/\/(www|es)\.pathofexile\.com\/trade2\//;

function Alerts({alerts, seen, hide, restore}: AlertsProps) {
  const now = useNow();
  const visible = alerts.filter(a => !seen.includes(a.id));
  const hidden = alerts.length-visible.length;
  return <section className="plate">
    <div className="plate-head"><h2><Bell />Avisos de liga</h2>
      {hidden > 0 && <button type="button" className="link" onClick={restore}>Recuperar {hidden} {hidden === 1 ? "oculto" : "ocultos"}</button>}
    </div>
    {!visible.length && <p className="panel-body muted">No hay avisos pendientes.</p>}
    {visible.map(a => <article key={a.id} className={"alert " + a.urgency}>
      <span className="bar" aria-hidden/>
      <div>
        <div className="meta"><span className={"tag " + a.urgency}>Prioridad {a.urgency}</span>
          <span>{categories[a.category] ?? a.category}</span>
          {a.expiresAt && <span title={fmtDate(a.expiresAt)}>Caduca {until(a.expiresAt, now)}</span>}
        </div>
        <h3><Bilingual text={a.title}/></h3>
        <p className="action"><Bilingual text={a.action}/></p>
        <p className="why"><Bilingual text={a.why}/></p>
        {!!a.items?.length && <ul className="alert-items" aria-label="Objetos del aviso">
          {a.items.map(item => <li key={item.en}><Hover en={item.en}>{item.es}</Hover> <span className="en">({item.en})</span></li>)}
        </ul>}
        {a.tradeUrl && trade2.test(a.tradeUrl) &&
          <a className="link" href={a.tradeUrl} target="_blank" rel="noreferrer">Comprobar en trade2 <ExternalLink size={13}/></a>}
      </div>
      <button className="icon-btn" type="button" aria-label={"Ocultar " + a.title} title="Ocultar este aviso" onClick={()=>hide(a.id)}><X size={15}/></button>
    </article>)}
  </section>;
}

type Unit = Currency | "auto";

function CurrencySwitch({ unit, setUnit, auto = false }: { unit: Unit; setUnit: (u: Currency) => void; auto?: boolean } |
  { unit: Unit; setUnit: (u: Unit) => void; auto: true }) {
  const set = setUnit as (u: Unit) => void;
  return <div className="segmented" role="group" aria-label="Moneda" data-arrows onKeyDown={onArrows}>
    {auto && <button type="button" title="Divinos desde 1 div; exaltados por debajo" aria-pressed={unit === "auto"} onClick={() => set("auto")}>Auto</button>}
    {currencies.map(k => <button type="button" key={k} title={coinNames[k]} aria-pressed={unit === k} onClick={()=>set(k)}>
      <GameIcon slug={k} size={19}/>{units[k]}
    </button>)}
  </div>;
}

function Numbers({ title, value, set, placeholder }: { title: string; value: string; set: (s: string) => void; placeholder?: string }) {
  return <label>{title}<input type="text" inputMode="decimal" maxLength={14} placeholder={placeholder ?? "0"} value={value}
    onChange={e => { if (/^\d*([.,]\d*)?$/.test(e.target.value)) set(e.target.value); }} /></label>;
}
const number = (raw: string) => Number(raw.replace(",", ".")) || 0;

function Converter({ data }: { data: Dashboard }) {
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<Currency>("divine");
  const { rates } = data.market;
  return <div className="columns">
    <section className="plate">
      <div className="plate-head"><h2><ArrowDownUp/>Conversor</h2><CurrencySwitch unit={unit} setUnit={setUnit}/></div>
      <div className="panel-body converter">
        <Numbers title={"Cantidad en " + units[unit]} value={amount} set={setAmount}/>
        <div className="conversions" aria-live="polite">
          {currencies.filter(k=>k!==unit).map(k=><div key={k}>
            <Coin unit={k} value={convert(number(amount),rates,unit,k)} size={34} />
            <span className="muted">{coinNames[k]}</span>
          </div>)}
        </div>
        <p className="muted small">1 caos ≈ {fmt(rates.chaosToExalted,2)} exaltados. Tasas indicativas del intercambio del {fmtDate(exchangeTime(data.market))}: la orden real puede salir a otro precio. Confirma la orden y el Oro en el juego.</p>
      </div>
    </section>
    <Gold />
  </div>;
}
function Gold() {
  const [revenue, setRevenue] = useState("");
  const [cost, setCost] = useState("");
  const [gold, setGold] = useState("");
  const [mins, setMins] = useState("");
  const net = number(revenue)-number(cost);
  const {perHour,perGold} = goldReturns(net,number(gold),number(mins));
  return <section className="plate gold-calc">
    <div className="plate-head"><h2><Calculator/>Rentabilidad</h2></div>
    <div className="panel-body">
      <div className="fields">
        <Numbers title="Venta total (div)" value={revenue} set={setRevenue}/>
        <Numbers title="Coste total (div)" value={cost} set={setCost}/>
        <Numbers title="Oro gastado" value={gold} set={setGold}/>
        <Numbers title="Minutos" value={mins} set={setMins}/>
      </div>
      <dl className="net" aria-live="polite">
        <div><dt>Beneficio en divinos</dt><dd>{revenue ? fmt(net,2) : "—"}</dd></div>
        <div><dt>Divinos por 10.000 de Oro</dt><dd>{revenue && perGold != null ? fmt(perGold,2) : "—"}</dd></div>
        <div><dt>Divinos por hora</dt><dd>{revenue && perHour != null ? fmt(perHour,2) : "—"}</dd></div>
      </dl>
      <p className="small muted">Suma el Oro que muestra el juego para todas las órdenes. El precio de mercado no incluye esas comisiones. Sin Oro indicado no se calcula la eficiencia.</p>
    </div>
  </section>;
}

function Sell({ data }: { data: Dashboard }) {
  const items = opportunities(data);
  const delta = (item: MarketItem) => change(item.history)!;
  const pools = [
    { title:"Si te sobran", Icon:TrendingDown, why:"Han perdido valor en divinos. Aparta primero lo que necesitas para tu equipo.",
      rows:items.filter(i => delta(i) <= -10).sort((a,b) => delta(a)-delta(b)).slice(0,5) },
    { title:"Para tasar", Icon:TrendingUp, why:"Han ganado valor en divinos. Comprueba las órdenes de compra antes de poner precio.",
      rows:items.filter(i=>delta(i) >= 10).sort((a,b)=>(b.valueDivine ?? 0)-(a.valueDivine ?? 0)).slice(0,5) },
  ];
  return <div className="columns sell">
    <div className="side">

      {pools.map(({title, Icon, why, rows}) => <section key={title} className="plate">
        <div className="plate-head"><h2><Icon/>{title}</h2><span className="small muted">En divinos · 24 h</span></div>
        <p className="subtext">{why}</p>
        {rows.map(item=><QuoteRow key={item.id} data={data} item={item} unit="divine" link />)}
        {!rows.length && <p className="panel-body muted">{stale(data.market.generatedAt) ? "Lectura antigua. Esperando nuevos precios." : "Sin cambios relevantes con volumen suficiente."}</p>}
      </section>)}
    </div>
    <aside className="side">
      <Gold/>
      <section className="plate">
        <div className="plate-head"><h2><CircleAlert/>Antes de vender</h2></div>
        <ul className="panel-body list">
          <li>Se muestran cambios de al menos el 10 % en 24 h, con precio a partir de 0,01 div y volumen de referencia desde 10 div. Es una selección de los objetos vigilados.</li>
          <li>Aparta primero lo que necesites. Comprueba cuántas unidades acepta el Mercado de Divisas (Currency Exchange) y cuánto Oro cobra.</li>
          <li>El precio de la lista es indicativo. El que puedes ejecutar es el de la orden en el juego: compáralo antes de vender.</li>
        </ul>
      </section>
    </aside>
  </div>;
}

function Volume({ item, data }: { item: MarketItem; data: Dashboard }) {
  const volume = volumeDivine(item, data.market.rates);
  if (volume == null) return null;
  return <small className="volume" title={"Volumen de referencia de " + (item.source ?? "la fuente") + ". No indica cuántas unidades hay a ese precio."}>
    Vol. ≈ {fmt(volume, volume >= 10 ? 0 : 1)} div</small>;
}

function QuoteRow({ item, unit, data, link }: { item: MarketItem; unit: Unit; data: Dashboard; link?: boolean }) {
  const shown = unit === "auto" ? autoUnit(item) : unit;
  const values = trend(item,data.market,shown);
  const value = convert(item.valueDivine,data.market.rates,"divine",shown);
  const content = <>
    <MarketIcon item={item}/>
    <span className="price-name"><strong>{item.nameEs ?? item.name}</strong><span className="en">({item.name})</span><Volume item={item} data={data}/></span>
    <Coin value={value} unit={shown} size={20}/>
    <span className="spark-cell"><Spark values={values}/></span>
    <Delta value={change(values)}/>
  </>;
  if (link) return <a className="quote-row" href={"#precio-" + item.id}>{content}</a>;
  return <details className="price-detail" id={"precio-" + item.id}>
    <summary className="quote-row">{content}<ChevronDown size={16}/></summary>
    <div className="quote-extra">
      {currencies.map(u => <Coin key={u} unit={u} value={convert(item.valueDivine,data.market.rates,"divine",u)} />)}
      <span>Hace 24 h · {fmt(values[0],2)} {units[shown]}</span>
      <span>Precio indicativo de {item.source ?? "la fuente"}</span>
    </div>
  </details>;
}
const simplify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function Prices({ data, pinned }: { data: Dashboard; pinned: string }) {
  const pin = data.watch.find(i => i.id === pinned);
  const [query, setQuery] = useState(pin?.nameEs ?? "");
  const [unit, setUnit] = useState<Unit>("auto");
  const [sort,setSort] = useState("watch");
  const rows = data.watch.filter(item => simplify(item.nameEs + " " + item.name).includes(simplify(query)));
  const shown = (item: MarketItem) => unit === "auto" ? autoUnit(item) : unit;
  if (sort === "high") rows.sort((a,b)=>b.valueExalted-a.valueExalted);
  if (sort === "volume") rows.sort((a,b)=>b.volumeExalted-a.volumeExalted);
  if (sort === "up" || sort === "down") {
    const dir = sort === "up" ? -1 : 1;
    rows.sort((a,b) => {
      const va = change(trend(a,data.market,shown(a))), vb = change(trend(b,data.market,shown(b)));
      return va == null ? vb == null ? 0 : 1 : vb == null ? -1 : dir * (va-vb);
    });
  }
  return <section className="plate prices">
    <div className="plate-head"><h2><Coins/>Precios</h2><CurrencySwitch unit={unit} setUnit={setUnit} auto/></div>
    <div className="price-search">
      <label className="query"><Search size={16}/><input aria-label="Buscar por nombre" placeholder="Busca en español o inglés" type="search" value={query} onChange={e=>setQuery(e.target.value)} /></label>
      {query && <button type="button" className="link" onClick={()=>setQuery("")}>Ver todos</button>}
      <select className="select" aria-label="Ordenar precios" value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="watch">Orden de la lista</option><option value="up">Mayores subidas</option><option value="down">Mayores caídas</option>
        <option value="high">Mayor precio</option><option value="volume">Más volumen</option>
      </select>
    </div>
    <div className="table-label"><span>{rows.length} objetos · precio indicativo por unidad</span>
      <span>{unit === "auto" ? "Variación en la moneda de cada fila" : "Variación en " + units[unit]} · 24 h</span></div>
    {rows.map(item=><QuoteRow key={item.id} data={data} item={item} unit={unit} />)}
    {!rows.length && <p className="panel-body muted">Sin coincidencias en los objetos vigilados.</p>}
    <p className="subtext">Precio indicativo: el valor que publica la fuente, no una oferta. El que puedes ejecutar lo ves en el Mercado de Divisas (Currency Exchange) del juego, con su Oro. La variación usa la misma moneda en ambas fechas; un guion indica que falta una lectura.</p>
  </section>;
}
