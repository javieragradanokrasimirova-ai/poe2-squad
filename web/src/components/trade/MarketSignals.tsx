import { Activity, TrendingDown, TrendingUp } from "lucide-react";
import type { Dashboard } from "../../types";
import { useNow } from "../../clock";
import { discardText, madridTime, riskText, signalView, type SignalRow } from "../../signals";
import { Coin, Delta } from "../shared/MarketUI";
import { fmt } from "../shared/ui";
import "./marketIntel.css";

/** Where each number comes from. Listings and sales are named so nobody mixes them up. */
const kinds: [string, string][] = [
  ["Intercambio real", "unidades cambiadas en el Mercado de Divisas (Currency Exchange), según poe2scout."],
  ["Índice", "precio de referencia de poe.ninja o poe2scout; va con retraso en objetos que se mueven rápido."],
  ["Anuncios", "precios pedidos en trade2. Están en Comprar y aquí no se usan."],
  ["Ventas", "Esta vista no confirma ventas individuales de objetos."],
];

function Name({ row }: { row: SignalRow }) {
  return row.nameEs
    ? <strong>{row.nameEs} <span className="en">({row.name})</span></strong>
    : <strong>{row.name} <span className="en" title="Falta el nombre oficial en español en los datos del proyecto">(nombre ES pendiente)</span></strong>;
}

function Row({ row }: { row: SignalRow }) {
  const x = row.exchange;
  return <li className="signal-row">
    <div className="signal-main">
      <Name row={row}/>
      <span className="signal-price"><Coin unit="divine" value={row.priceDivine} size={18}/>
        <small>desde {fmt(row.startDivine, 2)}</small><Delta value={row.movePct}/></span>
    </div>
    <p className="signal-facts">
      <span title="Volumen de referencia del índice; no dice cuántas unidades hay a ese precio">Vol. índice ≈ {fmt(row.volumeDivine, 0)} div</span>
      <span title="Lecturas horarias con precio de las últimas 24 h">{row.readings}/25 lecturas</span>
      {x ? <span title="Precio medio de las unidades cambiadas contra divinos, exaltados o caos">
        Intercambio real {fmt(x.priceDivine, 2)} div · {fmt(x.units, 0)} uds · {x.gapPct > 0 ? "+" : ""}{fmt(x.gapPct, 1)} % frente al índice</span>
        : <span>Sin intercambio real registrado</span>}
    </p>
    <div className="signal-tags">
      <span className={"tag " + (row.confidence === "media" ? "media" : "baja")}>Confianza {row.confidence}</span>
      {row.risks.map(r => <span key={r} className="tag alta">{riskText[r] ?? r}</span>)}
    </div>
  </li>;
}

export function MarketSignals({ data }: { data: Dashboard }) {
  const now = useNow();
  const view = signalView(data, now);
  const s = view.signals;
  const discarded = Object.entries(s?.discarded ?? {}).filter(([, n]) => n > 0);
  return <section className="plate market-signals" aria-label="Señales de mercado">
    <div className="plate-head"><h2><Activity/>Señales de 24 h</h2>
      <span className="small muted">En divinos · foto del intercambio {madridTime(s?.exchangeAt)} (hora de Madrid)</span>
    </div>
    {view.state === "off" ? <p className="panel-body muted">{view.reason}</p> : <div className="signal-cols">
      {([["Suben", TrendingUp, view.rising], ["Bajan", TrendingDown, view.falling]] as const).map(([title, Icon, rows]) =>
        <div key={title}>
          <h3 className="signal-title"><Icon size={17}/>{title}</h3>
          {rows.length ? <ul className="signal-list">{rows.map(r => <Row key={r.id} row={r}/>)}</ul>
            : <p className="muted small">Nada pasa los filtros ahora.</p>}
        </div>)}
    </div>}
    <details className="signal-notes">
      <summary>Cómo se calcula y qué no dice</summary>
      <ul className="list small">
        {kinds.map(([k, v]) => <li key={k}><b>{k}:</b> {v}</li>)}
        {s && <li>Solo entra lo que tiene al menos {s.rules.minReadings} de 25 lecturas horarias, {s.rules.minVolumeDivine} div de volumen,
          un cambio mínimo del {s.rules.minMovePct} % que conserva al menos la mitad en las tres últimas lecturas y una foto del intercambio de menos de {s.rules.maxExchangeAgeHours} h.
          Inicio y final son medianas de dos o tres lecturas para que un pico suelto no cuente.</li>}
        {s && <li>Intercambio real: {s.exchangeWindow}</li>}
        {s && <li>{s.hourPattern.reason}</li>}
        {discarded.length > 0 && <li>Descartados en esta lectura: {discarded.map(([k, n]) => `${n} por ${discardText[k] ?? k}`).join(", ")}.</li>}
        <li>Los umbrales son orientativos. Antes de dar por hecho un beneficio, compara la orden real del juego y el Oro antes de comprar o vender.</li>
      </ul>
    </details>
  </section>;
}
