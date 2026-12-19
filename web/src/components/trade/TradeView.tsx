import { useState } from "react";
import { ArrowDownUp, Bell, Calculator, CircleAlert, ExternalLink, TrendingDown, TrendingUp, X } from "lucide-react";
import type { Alert, Currency, Dashboard, MarketItem } from "../../types";
import {
  change, coinNames, convert, currencies, exchangeTime, goldReturns, isCurrent, opportunities, stale, trend, units,
  volumeDivine,
} from "../../market";
import { useNow } from "../../clock";
import { Bilingual, fmt, fmtDate, GameIcon, onArrows, until } from "../shared/ui";
import type { Journey } from "../monk/journey";
import { Coin, Delta, MarketIcon, Spark } from "../shared/MarketUI";
import { Hover } from "../shared/ItemTooltip";
import Purchases from "../monk/Purchases";
import { PageHead, TextLink } from "../monk/Common";
import { PriceBook } from "./PriceBook";
import "./market.css";
import { MarketSignals } from "./MarketSignals";
import { CraftCalc } from "./CraftCalc";
import { Tablets } from "./Tablets";

type AlertsProps = { alerts: Alert[]; seen: string[]; hide: (id: string) => void; restore: () => void };
type TradeProps = AlertsProps & { data: Dashboard; build: Journey; tab: string; hash: string };

export function TradeView(props: TradeProps) {
  const { tab, data, hash, build } = props;
  if (tab === "tablillas") return <Tablets market={data.market}/>;
  if (tab === "comprar") return <Purchases key={hash} build={build} palm={build.palm} hash={hash}/>;
  if (tab === "avisos") return <div className="market-room">
    <PageHead title="Avisos" eyebrow="Mercado y liga"><TextLink href="#seguimiento">Mi seguimiento</TextLink></PageHead>
    <Alerts {...props}/>
  </div>;
  if (!isCurrent(data.market)) return <div className="folio folio-pad">
    <h1>Precios pendientes</h1><p>Esperando datos de {data.market.targetLaunchLeague}.</p>
    <TextLink href="#comprar">Ver filtros de compra</TextLink>
  </div>;
  if (tab === "tasas") return <div className="market-room">
    <PageHead title="Calculadora" eyebrow="Tasas y eficiencia de Oro"><TextLink href="#precios">Consultar precios</TextLink></PageHead>
    <div className="desk-stack"><Converter data={data}/><CraftCalc data={data}/></div>
  </div>;
  if (tab === "senales") return <div className="market-room">
    <PageHead title="Señales" eyebrow="Movimientos y volumen"><TextLink href="#vender">Qué vender</TextLink></PageHead>
    <div className="desk-stack"><MarketSignals data={data}/><div id="vender"><Sell data={data}/></div></div>
  </div>;
  return <PriceBook key={tab} data={data} watchOnly={tab==="seguimiento"} hash={hash}/>;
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
        <p className="alert-action"><Bilingual text={a.action}/></p>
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

function CurrencySwitch({ unit, setUnit }: { unit: Currency; setUnit: (u: Currency) => void }) {
  return <div className="segmented" role="group" aria-label="Moneda" data-arrows onKeyDown={onArrows}>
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
        <p className="muted small">1 caos ≈ {fmt(rates.chaosToExalted,2)} exaltados. Tasas indicativas del intercambio del {fmtDate(exchangeTime(data.market))} · La orden real puede salir a otro precio. Confirma la orden y el Oro en el juego.</p>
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
        {rows.map(item=><QuoteRow key={item.id} data={data} item={item} unit="divine" />)}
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
          <li>El precio de la lista es indicativo. El que puedes ejecutar es el de la orden en el juego. Compáralo antes de vender.</li>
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

function QuoteRow({ item, unit, data }: { item: MarketItem; unit: Currency; data: Dashboard }) {
  const values = trend(item,data.market,unit);
  return <a className="quote-row" href={"#precio-" + item.id}>
    <MarketIcon item={item}/>
    <span className="price-name"><strong>{item.nameEs ?? item.name}</strong>{item.nameEs && <span className="en">({item.name})</span>}<Volume item={item} data={data}/></span>
    <Coin value={convert(item.valueDivine,data.market.rates,"divine",unit)} unit={unit} size={20}/>
    <span className="spark-cell"><Spark values={values}/></span>
    <Delta value={change(values)}/>
  </a>;
}
