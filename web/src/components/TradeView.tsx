import { useState } from "react";
import { ArrowDownUp, ArrowRight, Bell, Calculator, ChevronDown, CircleAlert, Coins, ExternalLink, Search, TrendingDown, TrendingUp, X } from "lucide-react";
import type { Alert, Currency, Dashboard, MarketItem } from "../types";
import { change, coinNames, convert, currencies, goldReturns, isCurrent, opportunities, rate, stale, comparable, trend, units } from "../market";
import { Bilingual, fmt, fmtDate, GameIcon } from "./ui";
import { tradeUrl } from "../route";
import { Coin, Delta, MarketIcon, QuoteNote, Spark } from "./MarketUI";
import type { PlayerPage } from "./Today";
import { ItemName } from "./Loadout";
import Shop from "./Shop";
import { PriceTracker } from "./PriceTracker";

type AlertsProps = { alerts: Alert[]; seen: string[]; setSeen: (ids: string[]) => void };
type TradeProps = PlayerPage & AlertsProps;

export function TradeBanner({ data, state }: Pick<PlayerPage, 'data' | 'state'>) {
  const { market } = data;
  const [unit, setUnit] = useState<"exalted" | "chaos">("exalted");
  const values = market.history.map(row => rate(row,unit));
  const live = isCurrent(market);
  return <section className="banner trade-banner" aria-label="Resumen de comercio">
    <img className="banner-art" src="./comercio.webp" width="1200" height="480" alt="" fetchPriority="high"/>
    <div className="banner-info">
      <h1>Comercio</h1>
      <div className="purse"><span>{state.snapshot?.plan ? "Búsquedas según tu equipo" : "Precios y búsquedas de liga"}</span></div>
      <div className="equiv muted small">{state.automatic && <span className="level">Nivel {state.level}</span>} Compra instantánea · trade2</div>
      <a className="link" href="#tasas">Convertir divisas <ArrowRight size={14} /></a>
    </div>
    <div className="rate-graph">
      <div className="res-head"><h2>Orbe divino</h2>
        <div className="segmented" role="group" aria-label="Moneda del gráfico">
          {(["exalted","chaos"] as const).map(key => <button key={key} type="button" aria-pressed={unit === key} onClick={() => setUnit(key)}>{units[key]}</button>)}
        </div>
      </div>
      {live ? <>
        <div className="chart-value"><Coin unit={unit} value={rate(market.rates,unit)} size={28}/><Delta value={change(values)}/><small>24 h</small></div>
        {values.filter(Boolean).length > 1 ? <Spark values={values} large/> : <span className="muted small">Aún no hay historial suficiente.</span>}
        <div className="chart-time"><span>Hace 24 h · {fmt(values[0])} {units[unit]}</span><span>{fmtDate(market.generatedAt)}</span></div>
      </> : <p className="muted">Sin datos de la liga actual</p>}
    </div>
  </section>;
}

export function TradeView(props: TradeProps) {
  const { tab, data, hash } = props;
  if (tab === "avisos") return <Alerts {...props} />;
  if (tab === "comprar") return <Shop {...props}/>;
  if (tab === "seguimiento") return <PriceTracker data={data}/>;
  if (!isCurrent(data.market)) return <div className="plate panel-body">Precios pendientes de {data.market.targetLaunchLeague}. Puedes seguir consultando los filtros de compra.</div>;
  if (tab === "tasas") return <Converter data={data}/>;
  if (tab === "precios") return <Prices data={data} pinned={hash.replace(/^precio-/, "")} key={hash}/>;
  return <Sell {...props}/>;
}

function Alerts({alerts, seen, setSeen}: AlertsProps) {
  const visible = alerts.filter(a => !seen.includes(a.id));
  const hidden = alerts.length-visible.length;
  return <section className="plate">
    <div className="plate-head"><h2><Bell />Avisos de liga</h2>
      {hidden > 0 && <button className="link" onClick={()=>setSeen([])}>Recuperar {hidden} ocultos</button>}
    </div>
    {!visible.length && <p className="panel-body muted">No hay avisos pendientes.</p>}
    {visible.map(a => <article key={a.id} className={"alert " + a.urgency}>
      <span className="bar" aria-hidden/>
      <div>
        <div className="meta"><span className={"tag " + a.urgency}>Prioridad {a.urgency}</span>
          <span>{a.category === "crafting" ? "Fabricación" : a.category === "build" ? "Liche" : a.category}</span>
          {a.expiresAt && <span>Hasta {fmtDate(a.expiresAt)}</span>}
        </div>
        <h3><Bilingual text={a.title}/></h3>
        <p className="action"><Bilingual text={a.action}/></p>
        <p className="why"><Bilingual text={a.why}/></p>
        {a.tradeUrl && /^https:\/\/(www|es)\.pathofexile\.com\/trade2\//.test(a.tradeUrl) &&
          <a className="link" href={a.tradeUrl} target="_blank" rel="noreferrer">Comprobar en trade2 <ExternalLink size={13}/></a>}
      </div>
      <button className="icon-btn" type="button" aria-label={"Ocultar " + a.title} onClick={()=>setSeen([...seen,a.id])}><X size={15}/></button>
    </article>)}
  </section>;
}

function CurrencySwitch({ unit, setUnit }: { unit: Currency; setUnit: (u: Currency) => void }) {
  return <div className="segmented" role="group" aria-label="Moneda">
    {currencies.map(k => <button type="button" key={k} title={coinNames[k]} aria-pressed={unit === k} onClick={()=>setUnit(k)}>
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
        <p className="muted small">1 caos ≈ {fmt(rates.chaosToExalted,2)} exaltados. Referencia del {fmtDate(data.market.generatedAt)}. Confirma la orden y el Oro en el juego.</p>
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
        <div><dt>Divinos por 10.000 de Oro</dt><dd>{revenue ? fmt(perGold,2) : "—"}</dd></div>
        <div><dt>Divinos por hora</dt><dd>{revenue ? fmt(perHour,2) : "—"}</dd></div>
      </dl>
      <p className="small muted">Suma el Oro que muestra el juego para todas las órdenes. El precio de mercado no incluye esas comisiones.</p>
    </div>
  </section>;
}

function Resale({ data, state }: Pick<PlayerPage, "data" | "state">) {
  const sales = state.snapshot?.plan?.sales;
  if (!sales?.length || state.lost || state.snapshot?.stale) return null;
  return <section className="plate">
    <div className="plate-head"><h2><Coins/>Equipo para tasar</h2></div>
    {sales.map((sale,i) => {
      const sample = comparable(sale.quote);
      return <div key={i} className="sale-row">
        <p className="kicker">{sale.replaced ? "Ya no aparece equipado" : "Solo si lo sustituyes"}</p>
        <h3>{sale.title} · <ItemName en={sale.base}/></h3>
        <p className="small muted">{sale.asks.join(" · ")}</p>
        {sample.length > 0 && <div className="equiv"><span>Del 3.º al 5.º</span>{sample.map((l,i) => <Coin key={i} value={l.price} unit={l.unit}/>)}</div>}
        <div className="task-links"><QuoteNote quote={sale.quote}/>
          <a className="link" target="_blank" rel="noreferrer" href={tradeUrl(data.market.targetLaunchLeague,state.lang,sale.query)}>Ver similares <ExternalLink size={13}/></a></div>
      </div>;
    })}
    <p className="subtext">Son precios pedidos por piezas con mínimos parecidos. Comprueba todos los modificadores. El panel no puede ver el alijo ni confirmar ventas.</p>
  </section>;
}

function Sell({ data, state }: PlayerPage) {
  const reserve = new Set(state.snapshot?.plan?.reserve ?? []);
  const items = opportunities(data).filter(i => !reserve.has(i.id));
  const delta = (item: MarketItem) => change(item.history)!;
  const pools = [
    { title:"Si te sobran", Icon:TrendingDown, why:"Han perdido valor en divinos. Aparta primero lo que necesitas para tu equipo.",
      rows:items.filter(i => delta(i) <= -10).sort((a,b) => delta(a)-delta(b)).slice(0,5) },
    { title:"Para tasar", Icon:TrendingUp, why:"Han ganado valor en divinos. Comprueba las órdenes de compra antes de poner precio.",
      rows:items.filter(i=>delta(i) >= 10).sort((a,b)=>(b.valueDivine ?? 0)-(a.valueDivine ?? 0)).slice(0,5) },
  ];
  return <div className="columns sell">
    <div className="side">
      <Resale data={data} state={state}/>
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
          <li>{state.snapshot?.plan ? <>Se apartan los materiales de <a href="?vista=liche#hoy">Mi Liche</a>. </> : "Aparta primero lo que necesites. "} Comprueba cuántas unidades acepta el Mercado de Divisas (Currency Exchange) y cuánto Oro cobra.</li>
          <li>Para equipo, compara los anuncios del tercero al quinto con afijos y requisitos parecidos. Revisa el precio al volver a jugar.</li>
        </ul>
      </section>
    </aside>
  </div>;
}

function QuoteRow({ item, unit, data, link }: { item: MarketItem; unit: Currency; data: Dashboard; link?: boolean }) {
  const values = trend(item,data.market,unit);
  const value = convert(item.valueDivine,data.market.rates,"divine",unit);
  const content = <>
    <MarketIcon item={item}/>
    <span className="price-name"><strong>{item.nameEs ?? item.name}</strong><span className="en">({item.name})</span></span>
    <Coin value={value} unit={unit} size={20}/>
    <span className="spark-cell"><Spark values={values}/></span>
    <Delta value={change(values)}/>
  </>;
  if (link) return <a className="quote-row" href={"#precio-" + item.id}>{content}</a>;
  return <details className="price-detail">
    <summary className="quote-row">{content}<ChevronDown size={16}/></summary>
    <div className="quote-extra">
      {currencies.map(u => <Coin key={u} unit={u} value={convert(item.valueDivine,data.market.rates,"divine",u)} />)}
      <span>Hace 24 h · {fmt(values[0],2)} {units[unit]}</span>
      <span>Fuente · {item.source}</span>
    </div>
  </details>;
}
const simplify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function Prices({ data, pinned }: { data: Dashboard; pinned: string }) {
  const pin = data.watch.find(i => i.id === pinned);
  const [query, setQuery] = useState(pin?.nameEs ?? "");
  const [unit, setUnit] = useState<Currency>("divine");
  const [sort,setSort] = useState("watch");
  const rows = data.watch.filter(item => simplify(item.nameEs + " " + item.name).includes(simplify(query)));
  if (sort === "high") rows.sort((a,b)=>b.valueExalted-a.valueExalted);
  if (sort === "up" || sort === "down") {
    const dir = sort === "up" ? -1 : 1;
    rows.sort((a,b) => {
      const va = change(trend(a,data.market,unit)), vb = change(trend(b,data.market,unit));
      return va == null ? vb == null ? 0 : 1 : vb == null ? -1 : dir * (va-vb);
    });
  }
  return <section className="plate prices">
    <div className="plate-head"><h2><Coins/>Precios</h2><CurrencySwitch unit={unit} setUnit={setUnit}/></div>
    <div className="price-search">
      <label className="query"><Search size={16}/><input aria-label="Buscar por nombre" placeholder="Busca en español o inglés" type="search" value={query} onChange={e=>setQuery(e.target.value)} /></label>
      {query && <button className="link" onClick={()=>setQuery("")}>Ver todos</button>}
      <select className="select" aria-label="Ordenar precios" value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="watch">Orden de la lista</option><option value="up">Mayores subidas</option><option value="down">Mayores caídas</option><option value="high">Mayor precio</option>
      </select>
    </div>
    <div className="table-label"><span>{rows.length} objetos · precio por unidad</span><span>Variación en {units[unit]} · 24 h</span></div>
    {rows.map(item=><QuoteRow key={item.id} data={data} item={item} unit={unit} />)}
    {!rows.length && <p className="panel-body muted">Sin coincidencias en los objetos vigilados.</p>}
    <p className="subtext">Pulsa un objeto para comparar las tres divisas. La variación usa la misma moneda en ambas fechas. Un guion indica que falta una lectura.</p>
  </section>;
}
