import { useId, useState } from "react";
import type { Currency, Dashboard } from "../../types";
import { change, units } from "../../market";
import { fmt, fmtDate } from "../shared/ui";

const clock = new Intl.DateTimeFormat("es-ES", { hour:"2-digit", minute:"2-digit" });
const time = (at?: string) => at && Number.isFinite(Date.parse(at)) ? clock.format(new Date(at)) : "—";

type Props = { market: Dashboard["market"]; values: (number | null)[]; unit: Currency };
export function PriceChart({ market, values, unit }: Props) {
  const gradient = useId();
  const [picked, pick] = useState<number | null>(null);
  const known = values.filter((x): x is number => x !== null && Number.isFinite(x));
  const history = market.history.slice(-values.length);
  if (known.length < 2) return <p className="empty-chart">Aún no hay dos lecturas para comparar.</p>;
  const first = Math.min(...known), last = Math.max(...known);
  const count = values.length - 1;
  const x = (n: number) => 4 + 492 * n / count;
  const y = (v: number) => last === first ? 84 : 153 - 138 * (v-first)/(last-first);
  const groups: {i:number; value:number}[][] = [];
  values.forEach((v,i) => {
    if (v == null || !Number.isFinite(v)) return;
    if (!groups.length || values[i-1] == null) groups.push([]);
    groups.at(-1)!.push({ i, value:v });
  });
  const point = Math.min(count,picked ?? count);
  const at = history[point]?.at;
  const value = values[point];
  const delta = change(values);
  const focus = (at ? fmtDate(at) + " · " : "") + (value == null ? "Sin dato" : fmt(value,2) + " " + units[unit]);
  const intervals = Array.from({ length: 5 }, (_,i) => Math.round(i * count / 4));
  return <div className="hourly-line" data-dir={delta == null || Math.abs(delta)<.05 ? "equal" : delta>0 ? "up" : "down"}>
    <div className="chart-caption"><span>{picked==null ? "Última lectura" : "Lectura seleccionada"}</span><b>{focus}</b></div>
    <div className="chart-area">
      <svg viewBox="0 0 500 168" aria-hidden="true" preserveAspectRatio="none">
        <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".23"/><stop offset="1" stopColor="currentColor" stopOpacity=".018"/>
        </linearGradient></defs>
        {[15,49.5,84,118.5,153].map(h => <line key={h} x1={0} x2={500} y1={h} y2={h} stroke="#b3bfca" opacity=".17" strokeDasharray="3 5"/>)}
        {groups.map(g => {
          const start = g[0], end = g[g.length-1];
          const line = g.map(({i,value}) => x(i) + "," + y(value)).join(" ");
          return g.length===1 ? <circle key={start.i} cx={x(start.i)} cy={y(start.value)} r={2.2} fill="currentColor"/> :
            <g key={start.i}>
              <polygon points={x(start.i)+",166 "+line+" "+x(end.i)+",166"} fill={"url(#"+gradient+")"}/>
              <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round"/>
            </g>;
        })}
        {picked != null && <line x1={x(point)} x2={x(point)} y1={3} y2={166} stroke="#f6e1ba" opacity=".7" strokeDasharray="3 4"/>}
        {value != null && <g><circle cx={x(point)} cy={y(value)} r={9} fill="currentColor" opacity=".19"/>
          <circle cx={x(point)} cy={y(value)} r={4.5} fill="currentColor" stroke="#10151b" strokeWidth={2}/></g>}
      </svg>
      <input type="range" min={0} max={count} value={point} aria-label="Explorar lecturas por hora" aria-valuetext={focus}
        onChange={e => pick(Number(e.target.value))} onBlur={() => pick(null)}
        onKeyDown={e => { if (e.key==="Escape") pick(null); }}
        onPointerMove={e => {
          const bounds = e.currentTarget.getBoundingClientRect();
          pick(Math.min(count,Math.max(0,Math.round((e.clientX - bounds.left) / bounds.width * count))));
        }}
        onPointerLeave={e => { if (e.pointerType === "mouse" && document.activeElement !== e.currentTarget) pick(null); }}/>
    </div>
    <div className="time-stamps" aria-hidden="true">{intervals.map((i,n) => <span key={n}>{time(history[i]?.at)}</span>)}</div>
    <dl className="chart-extremes">
      <div><dt>Mínimo</dt><dd>{fmt(first,2)} {units[unit]}</dd></div>
      <div><dt>Máximo</dt><dd>{fmt(last,2)} {units[unit]}</dd></div>
      <div><dt>Lecturas</dt><dd>{known.length} / {values.length}</dd></div>
    </dl>
  </div>;
}
