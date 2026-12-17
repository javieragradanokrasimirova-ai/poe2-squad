import { useState } from "react";
import { ArrowRight, Check, ChevronDown, ClipboardList, ExternalLink, Scale, UsersRound } from "lucide-react";
import type { Dashboard, Guide, Route, Step } from "../../types";
import { local, tradeUrl, type RouteState } from "../../route";
import { bestObserved, bestVariant, change, findItem, isCurrent, liveQuote, recentSearches, stale, suggest, summaryGains } from "../../market";
import { metricHint, metricName, metrics } from "./Character";
import { Coin, Delta, MarketIcon, QuoteNote, Spark } from "../shared/MarketUI";
import { Bilingual, fmt, fmtDate, GameIcon } from "../shared/ui";

export type PlayerPage = { data: Dashboard; state: RouteState; tab: string; hash: string };
type TodayProps = PlayerPage & { guide: Guide; route: Route };

function Comparison({ data, state }: PlayerPage) {
  const { ladder } = data, live = state.snapshot?.ladder, profile = state.snapshot?.profile;
  const [picked, choose] = useState<number | null>(null);
  const reference = ladder.groups.find(g => g.min === picked)
    ?? ladder.groups.find(g => state.level >= g.min && state.level <= g.max) ?? ladder.groups[0];
  const group = live ?? reference;
  const at = live?.observedAt ?? ladder.observedAt;
  const url = live?.source ?? ladder.source + "&min-level=" + reference.min + "&max-level=" + reference.max;
  return <section className="plate comparison">
    <div className="plate-head">
      <h2><UsersRound />Otros Liches</h2>
      {live ? <span className="level">Nivel {live.level}</span> :
        <select className="select" aria-label="Nivel de la muestra histórica" value={reference.min} onChange={e => choose(+e.target.value)}>
          {ladder.groups.map(g => <option key={g.min} value={g.min}>Niv. {g.min}–{g.max}</option>)}
        </select>}
    </div>
    <div className="comparison-body">
      {(!live || stale(at,90)) && <p className="small warn">{live ? "Lectura antigua" : "Referencia histórica"} · {fmtDate(at)}</p>}
      <div className="compare-legend">
        {profile && <span><i/>Tú</span>}<span><i/>Mediana</span>
        <span>{group.count}{live && live.count < live.total ? " de " + fmt(live.total,0) : ""} Liches · Drenar esencia</span>
      </div>
      {!group.count ? <p className="muted subtext">Sin personajes del mismo nivel en la muestra.</p> : metrics.map(key => {
        const mine = profile?.metrics[key], other = group[key].median;
        const max = Math.max(1, mine ?? 0, other ?? 0);
        const diff = mine != null && other ? (mine/other - 1)*100 : null;
        return <div key={key} className="comparison-row" title={metricHint[key]}>
          <div className="compare-line">
            <strong>{metricName[key]}</strong><span className="num">{profile && <><b>{fmt(mine,0)}</b> <span>/</span> </>}{fmt(other,0)}</span>
            {profile && <span className="ranking">{diff == null ? "—" : (diff >= 0 ? "+" : "") + fmt(diff,0) + " % vs. mediana"}</span>}
          </div>
          <div className="bar-pair"><i style={{width:(mine ?? 0)/max*100+"%"}}/><i style={{width:(other ?? 0)/max*100+"%"}}/></div>
        </div>;
      })}
      <div className="source-line"><span>Valores redondeados · {fmtDate(at)}</span><a href={url} target="_blank" rel="noreferrer">poe.ninja <ExternalLink size={12}/></a></div>
      {live && profile && (profile.level !== live.level || live.count < live.total) && <p className="small muted">
        {profile.level !== live.level && "La foto de tu equipo es de nivel " + profile.level + ". "}
        {live.count < live.total && "Mediana de las filas visibles, con un máximo de 100."}
      </p>}
    </div>
  </section>;
}

function MarketGlance({ data }: { data: Dashboard }) {
  const items = ["omen-of-light", "omen-of-abyssal-echoes", "greater-glacial-rune"].map(id => findItem(data,id));
  return <section className="plate market-glance">
    <div className="plate-head"><h2><Scale />Mercado</h2><a className="link" href="?vista=comercio#vender">Qué vender <ArrowRight size={15}/></a></div>
    {items.some(Boolean) ? <div className="glance-body">
      <p className="glance-caption">Precio y variación en divinos · 24 h</p>
      {items.map(item => item && <a key={item.id} className="glance" href={"?vista=comercio#precio-" + item.id} title={item.name}>
        <MarketIcon item={item} size={34} />
        <span>{item.nameEs}</span><b className="num">{fmt(item.valueDivine,2)}</b>
        <Spark values={item.history} /><Delta value={change(item.history)} />
      </a>)}
    </div> : <p className="panel-body muted">Sin cotizaciones de la liga.</p>}
  </section>;
}

function Reference({ state, guide, route }: TodayProps) {
  const next = route.stages[route.stages.findIndex(s => s.id === state.viewed.id) + 1];
  return <section className="plate">
    <div className="plate-head"><h2><ClipboardList/>{local ? "Mientras llega la ficha" : "Ruta del Liche"}</h2></div>
    <div className="panel-body intro-body">
      <h3>{state.viewed.label}</h3>
      <p><Bilingual text={state.viewed.goal}/></p>
      <ul className="list">{state.viewed.steps.map(step => <li key={step}><Bilingual text={step}/></li>)}</ul>
      {next && <p className="next-stage">Siguiente etapa: <strong>{next.label}</strong> · {next.area === "Map" ? "nivel " + next.levels[0] + "+" : "nivel " + next.levels[0] + "–" + next.levels[1]}</p>}
      {state.viewed.area === "Map" && <a className="link" href="#ascendencia">Cuarta prueba con vida baja (Low Life) <ArrowRight size={14}/></a>}
      {state.viewed.area === "Map" && state.level >= 72 && <a className="btn primary" href="?vista=comercio#comprar">Ver compras para T12 <ArrowRight size={14}/></a>}
      <a className="link" href="#etapa">Ver las etapas de la guía <ArrowRight size={15}/></a>
      <p className="muted small"><Bilingual text={guide.summary}/></p>
    </div>
  </section>;
}

function PlanView({ state, data }: TodayProps) {
  const [open, setOpen] = useState<string | null>(null);
  const s = state.snapshot!, plan = s.plan!, profile = s.profile!;
  const lead = suggest(plan, data.market);
  const actionable = !state.lost && !s.stale;
  const tasks: Step[] = [...plan.steps];
  const needsGear = Object.entries(plan.gaps).some(([k, n]) => n > 0 && (!plan.mapping || k !== "chaos"));
  if (!plan.mapping?.after && lead && needsGear && lead.variant.gain > 0) {
    const { buy, variant } = lead;
    const gain = summaryGains(variant,profile.metrics).join(" · ");
    const review = { title: "Mejora tus resistencias", note: buy.title + " · " + gain,
      icon: buy.icon, slot: buy.slot, link: "?vista=comercio#" + buy.slot };
    if (plan.mapping) tasks.push(review);
    else tasks.unshift(review);
  }
  const expanded = open === "" || tasks.some(t => t.title === open) ? open : tasks[0]?.title;
  return <section className="plate checklist">
    <div className="plate-head"><h2><ClipboardList/>Próximos pasos</h2>
      <span className="muted small">{tasks.length} por revisar</span>
    </div>
    {plan.mapping && <div className="subtext task-links">
      <a className="link" href="#ascendencia">Cuarta prueba con vida baja (Low Life) <ArrowRight size={14}/></a>
      <a className="link" href="?vista=comercio#comprar">Compras para T12 · orden, límites y búsquedas <ArrowRight size={14}/></a>
    </div>}
    {!actionable && <p className="subtext warn">Último plan guardado. Confirma la ficha antes de comprar.</p>}
    {state.level > profile.level && <p className="subtext warn">Subiste de nivel. El equipo de la foto aún es de nivel {profile.level}.</p>}
    {!tasks.length && <div className="all-done"><Check/>Sin mejoras pendientes que podamos confirmar con esta foto.</div>}
    {tasks.map(task => {
      const active = expanded === task.title;
      const buy = plan.buys.find(b => b.slot === task.slot);
      const variant = buy && bestVariant(buy);
      const quote = actionable ? liveQuote(variant?.quote ?? null) : null;
      const best = actionable && isCurrent(data.market) && !stale(data.market.generatedAt) ? bestObserved(recentSearches(variant), data.market.rates) : undefined;
      const supply = task.supply && actionable && !stale(data.market.generatedAt) ? findItem(data,task.supply) : undefined;
      const total = supply ? plan.supplies[supply.id] * supply.valueExalted : null;
      const text = buy ? task.slot === "jewel" ? (buy.mapping ? "Velocidad de lanzamiento y dos mejoras útiles" : "Escudo máximo y daño de caos o hechizos") : task.note
        : task.supply?.startsWith("uncut-skill") ? "Nivel base de las gemas según tu equipo" : task.note.split(". ")[0];
      return <article className={"task" + (active ? " expanded" : "")} key={task.title}>
        <div className="task-title">
          <button type="button" className="task-toggle" aria-expanded={active} onClick={() => setOpen(active ? "" : task.title)}>
            <span className="thumb"><GameIcon slug={task.icon} size={44} /></span>
            <span className="task-info"><strong>{task.title}</strong><span>{text}</span></span>
            <span className="task-cost">{best ? <Coin value={best.price} unit={best.unit}/> :
              total != null ? <Coin value={total} unit="exalted"/> : null}</span>
            <ChevronDown size={16} className="chevron" />
          </button>
        </div>
        {active && <div className="task-content">
          {(!buy || task.slot === "jewel") && <p><Bilingual text={task.note}/></p>}
          {!!task.refund?.length && <div className="task-links">
            <span>Rama que puedes revisar, desde la punta</span>
            {task.refund.map((id,i) => <a key={id} className="link" href={"#pasiva-" + id}>{i+1}. Inteligencia (+5)</a>)}
          </div>}
          {buy && variant && <>
            <p>{variant.asks.join(" · ")}.</p>
            {task.slot !== "jewel" && <p className="muted small">Estimación tras retirar tu pieza. {best && "Prioridad por coste en divinos por punto útil de resistencia entre las ofertas consultadas."}</p>}
            {actionable && !buy.mapping && <div className="offer-action">
              <a className="btn primary" href={tradeUrl(data.market.targetLaunchLeague,state.lang,variant.query)} target="_blank" rel="noreferrer">Buscar en trade2 <ExternalLink size={14}/></a>
              <span>{best && best.gold != null && <strong>+ {fmt(best.gold,0)} Oro</strong>}<QuoteNote quote={quote}/></span>
            </div>}
          </>}
          <div className="task-links">
            <a className="link" href={task.link}>{task.link === "?vista=comercio#comprar" ? "Ver topes y búsquedas" : buy ? "Ver el cambio y las alternativas" : task.link === "#gemas" ? "Ver mis gemas" :
              task.link === "#ascendencia" ? "Ver ascendencia" : task.link === "#susurros" || task.path ? "Ver el árbol" : "Ver equipo"} <ArrowRight size={14}/></a>
            {supply && <a className="link" href={"?vista=comercio#precio-" + supply.id}>Precio de {plan.supplies[supply.id]} ud.</a>}
          </div>
        </div>}
      </article>;
    })}
    <details className="completed-auto">
      <summary><Check size={17}/> {plan.done.length} comprobaciones cumplidas <ChevronDown size={15}/></summary>
      <ul className="list">{plan.done.map(label => <li key={label}><Bilingual text={label}/></li>)}</ul>
    </details>
  </section>;
}

export default function Today(props: TodayProps) {
  const { data, state } = props;
  return <div className="columns today">
    {state.snapshot?.profile && state.snapshot.plan ? <PlanView {...props}/> : <Reference {...props}/>}
    <aside className="side">
      <Comparison {...props}/>
      <MarketGlance data={data} />
    </aside>
  </div>;
}
