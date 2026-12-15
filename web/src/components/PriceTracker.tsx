import { useState, type PointerEvent } from "react";
import { BellRing, Smartphone } from "lucide-react";
import type { Dashboard, PriceReading } from "../types";
import { Delta } from "./MarketUI";
import { Bilingual, fmt, fmtDate } from "./ui";

const ranges = [[24, "24 h"], [72, "3 días"], [168, "7 días"]] as const;
const HOUR = 3600_000;
const W = 640, H = 230, L = 46, R = 12, T = 12, B = 26;

const when = (iso: string) => new Date(iso).toLocaleString("es-ES", { weekday: "short", hour: "2-digit", minute: "2-digit" });

function priced(series: PriceReading[]) {
  return series.filter((p): p is PriceReading & { div: number } => p.div != null);
}

/** Variación frente a la lectura de hace `hours` horas; null si no hay una lectura comparable. */
function changeOver(series: PriceReading[], hours: number) {
  const rows = priced(series), last = rows.at(-1);
  if (!last) return null;
  const target = new Date(last.t).getTime() - hours * HOUR;
  const before = rows.find(p => Math.abs(new Date(p.t).getTime() - target) <= 35 * 60000);
  return before ? (last.div / before.div - 1) * 100 : null;
}

function Chart({ rows }: { rows: (PriceReading & { div: number })[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (rows.length < 2) return <p className="muted small">Aún no hay lecturas suficientes.</p>;
  const values = rows.map(p => p.div);
  const lo = Math.min(...values), hi = Math.max(...values);
  const pad = (hi - lo || hi * .1) * .12, min = Math.max(0, lo - pad), max = hi + pad;
  const x = (i: number) => L + i * (W - L - R) / (rows.length - 1);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const line = rows.map((p, i) => `${x(i).toFixed(1)},${y(p.div).toFixed(1)}`).join(" ");
  const ticks = [0, 1, 2, 3].map(i => min + (max - min) * i / 3);
  const point = hover != null ? rows[hover] : null;

  function move(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - box.left) / box.width * W;
    setHover(Math.min(rows.length - 1, Math.max(0, Math.round((position - L) / ((W - L - R) / (rows.length - 1))))));
  }
  return <div className="tracker-chart">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Precio por hora en divinos"
      onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}>
      {ticks.map(v => <g key={v}>
        <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" opacity=".16" strokeDasharray="3 4" />
        <text x={L - 7} y={y(v) + 4} textAnchor="end">{fmt(v, v < 10 ? 1 : 0)}</text>
      </g>)}
      <polygon points={`${x(0)},${H - B} ${line} ${x(rows.length - 1)},${H - B}`} className="area" />
      <polyline points={line} className="line" fill="none" vectorEffect="non-scaling-stroke" />
      <text x={L} y={H - 7}>{when(rows[0].t)}</text>
      <text x={W - R} y={H - 7} textAnchor="end">{when(rows.at(-1)!.t)}</text>
      {point && <g>
        <line x1={x(hover!)} x2={x(hover!)} y1={T} y2={H - B} stroke="currentColor" opacity=".4" />
        <circle cx={x(hover!)} cy={y(point.div)} r="4.5" className="dot" />
      </g>}
      {!point && <circle cx={x(rows.length - 1)} cy={y(rows.at(-1)!.div)} r="4" className="dot" />}
    </svg>
    <div className="tracker-read" aria-live="polite">
      {point ? <><strong className="num">{fmt(point.div, 2)} div</strong><span>{when(point.t)} · {fmt(point.ex, 0)} ex · {fmt(point.qty, 0)} ud.</span></>
        : <span className="muted small">Toca o pasa el ratón por la gráfica para ver cada hora.</span>}
    </div>
  </div>;
}

export function PriceTracker({ data }: { data: Dashboard }) {
  const watch = data.priceWatch;
  const [range, setRange] = useState<number>(72);
  const rules = watch?.rules ?? [];
  if (!watch?.items.length) return <section className="plate"><p className="panel-body muted">Todavía no hay objetos en seguimiento.</p></section>;

  return <div className="tracker">
    {watch.items.map(item => {
      const all = priced(item.series), last = all.at(-1);
      const rows = last ? all.filter(p => new Date(p.t).getTime() >= new Date(last.t).getTime() - range * HOUR) : [];
      const day = all.filter(p => last && new Date(p.t).getTime() >= new Date(last.t).getTime() - 24 * HOUR).map(p => p.div);
      const old = last && Date.now() - new Date(last.t).getTime() > 3 * HOUR;
      return <section className="plate" key={item.id}>
        <div className="plate-head">
          <h2><BellRing /><Bilingual text={`${item.es} (${item.en})`} /></h2>
          <div className="segmented" role="group" aria-label="Periodo">
            {ranges.map(([hours, label]) => <button key={hours} type="button" aria-pressed={range === hours} onClick={() => setRange(hours)}>{label}</button>)}
          </div>
        </div>
        <div className="panel-body">
          {last ? <>
            <div className="tracker-now">
              <strong className="num">{fmt(last.div, 2)}<small> div</small></strong>
              <span className="muted">{fmt(last.ex, 0)} ex</span>
              <div className="tracker-deltas">
                {[1, 2, 6, 24].map(h => <span key={h}><small>{h} h</small><Delta value={changeOver(item.series, h)} /></span>)}
              </div>
            </div>
            <p className={"small " + (old ? "warn" : "muted")}>
              Lectura de las {new Date(last.t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })} ({fmtDate(last.t)}).
              {old ? " Lleva más de 3 h sin renovarse: confirma el precio en el juego." : " Se renueva cada hora y llega con 1 o 1,5 h de retraso: el precio en el juego puede ir por delante."}
            </p>
            <Chart rows={rows} />
            <dl className="tracker-stats">
              <div><dt>Máximo 24 h</dt><dd>{fmt(Math.max(...day), 2)} div</dd></div>
              <div><dt>Mínimo 24 h</dt><dd>{fmt(Math.min(...day), 2)} div</dd></div>
              <div><dt>Unidades en la última hora</dt><dd>{fmt(last.qty, 0)}</dd></div>
            </dl>
            <details className="tracker-table">
              <summary>Últimas lecturas</summary>
              <table><thead><tr><th>Hora</th><th>Divinos</th><th>Exaltados</th><th>Unidades</th></tr></thead>
                <tbody>{[...all].reverse().slice(0, 12).map(p => <tr key={p.t}>
                  <td>{when(p.t)}</td><td className="num">{fmt(p.div, 2)}</td><td className="num">{fmt(p.ex, 0)}</td><td className="num">{fmt(p.qty, 0)}</td></tr>)}</tbody>
              </table>
            </details>
          </> : <p className="muted">Sin lecturas todavía.</p>}
        </div>
      </section>;
    })}
    <section className="plate">
      <div className="plate-head"><h2><Smartphone />Aviso en el móvil</h2></div>
      <div className="panel-body tracker-help">
        <p>Te llega una notificación cuando el precio sube {rules.map(r => `un ${r.rise} % en ${r.hours} h`).join(" o ")}. Se comprueba cada 20 minutos con la lectura más reciente.</p>
        <ol>
          <li>Instala la aplicación <strong>ntfy</strong> (Android o iPhone).</li>
          <li>Pulsa <strong>+</strong> y escribe el tema privado que tienes anotado. El servidor es ntfy.sh.</li>
          <li>Permite las notificaciones y desactiva el ahorro de batería para la aplicación.</li>
        </ol>
        <p className="small muted">El aviso solo dice el objeto y el precio. Funciona aunque el PC esté apagado.</p>
      </div>
    </section>
  </div>;
}
