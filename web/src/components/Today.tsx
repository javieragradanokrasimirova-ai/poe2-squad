import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ArrowRight, Check, ChevronDown, ChevronRight, ClipboardList, ExternalLink, Scale, UsersRound } from "lucide-react";
import type { Dashboard, Guide, Ladder, Profile, Route } from "../types";
import type { RouteState } from "../route";
import { change, cheapest, findItem, isCurrent, mapGem, observedPrices, runesNeeded, stale, units } from "../market";
import { Budget, metricHint, metricName, metrics } from "./Character";
import { BuyLinks, Coin, Delta, MarketIcon, RingSummary, Spark } from "./MarketUI";
import { Bilingual, fmt, fmtDate, GameIcon } from "./ui";

export type Progress = { done: string[]; setDone: Dispatch<SetStateAction<string[]>> };
export type PlayerPage = Progress & {
  data: Dashboard; state: RouteState; profile: Profile; tab: string; hash: string; edit: () => void;
};
type TodayProps = PlayerPage & { guide: Guide; route: Route };

export function CheckStep({ id, title, done, setDone }: Progress & { id: string; title: string }) {
  const checked = done.includes(id);
  return <button type="button" className="task-check" role="checkbox" aria-checked={checked} title={checked ? "Volver a pendientes" : "Marcar como hecho"}
    aria-label={title} onClick={() => setDone(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id])}>
    <span>{checked && <Check size={16} strokeWidth={3} />}</span>
  </button>;
}

function Comparison({ ladder, profile }: { ladder: Ladder; profile: Profile }) {
  const [picked, choose] = useState<number | null>(null);
  const local = ladder.groups.find(g => profile.level >= g.min && profile.level <= g.max);
  const group = ladder.groups.find(g => g.min === picked) ?? local ?? ladder.groups[1];
  const url = ladder.source + "&min-level=" + group.min + (group.max === 100 ? "" : "&max-level=" + group.max);
  return <section className="plate comparison">
    <div className="plate-head">
      <h2><UsersRound />Otros Liches</h2>
      <select className="select" aria-label="Nivel de los Liches con Drenar esencia" value={group.min} onChange={e => choose(Number(e.target.value))}>
        {ladder.groups.map(g => <option key={g.min} value={g.min}>Niv. {g.min}{g.max < 100 ? "–" + g.max : "+"}</option>)}
      </select>
    </div>
    <div className="comparison-body">
      <div className="compare-legend"><span><i/>Tú</span><span><i/>Mediana</span><span>{group.count} Liches · Drenar esencia</span></div>
      {metrics.map(key => {
        const mine = profile[key], other = group[key].median;
        const max = Math.max(1, mine, other);
        const same = mine === ladder.profile[key];
        const diff = other ? (mine/other - 1)*100 : null;
        return <div key={key} className="comparison-row" title={metricHint[key]}>
          <div className="compare-line">
            <strong>{metricName[key]}</strong><span className="num"><b>{fmt(mine,0)}</b> <span>/</span> {fmt(other,0)}</span>
            {same ? <span className="ranking" title={`${group[key].below} de ${group.count} registros inferiores`}>Superas al {fmt(100 * group[key].below / group.count, 0)} %</span>
             : <span className="ranking">{diff == null ? "—" : (diff >= 0 ? "+" : "") + fmt(diff,0) + " % vs. mediana"}</span>}
          </div>
          <div className="bar-pair"><i style={{width:mine/max*100+"%"}}/><i style={{width:other/max*100+"%"}}/></div>
        </div>;
      })}
      <div className="source-line"><span>Estimaciones · {fmtDate(ladder.observedAt)}</span><a href={url} target="_blank" rel="noreferrer">poe.ninja <ExternalLink size={12}/></a></div>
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

type Task = {
  id: string; name: string; icon: string; text: ReactNode; note: ReactNode; cost?: ReactNode; more?: ReactNode;
};
function BuyTask({ slot, data, state, route }: TodayProps & { slot: string }) {
  const buy = route.mapBuys.find(x => x.slot === slot)!;
  const prices = observedPrices(data,slot,false,state.level);
  return <>
    <BuyLinks {...{ buy, state, prices }} league={data.market.targetLaunchLeague} options={{wide:false}} />
    <div className="task-links">
      <small>{prices ? "Visto en trade2 · " + fmtDate(data.ladder.prices[slot].observedAt) : "Comprueba los filtros y el Oro en trade2"}</small>
      <a className="link" href={"?vista=comercio#" + slot}>Ajustar filtros <ChevronRight size={14}/></a>
    </div>
  </>;
}

function steps(props: TodayProps): Task[] {
  const { data, route, state, profile } = props;
  const need = runesNeeded(profile.cold);
  const ring = route.mapBuys.find(x => x.slot === "ring")!;
  const [gemLevel, required, intelligence] = mapGem(route,state.level);
  const cost = (id: string, count=1) => {
    const item = findItem(data,id);
    if (!item) return;
    const div = (item.valueDivine ?? 0) * count;
    return div >= 1 ? <Coin value={div} unit="divine" /> : <Coin value={item.valueExalted * count} unit="exalted" />;
  };
  const quote = (slot: string) => {
    if (!isCurrent(data.market)) return null;
    const found = cheapest(observedPrices(data,slot,false,state.level),data.market.rates);
    return found && <Coin unit={found.unit} value={found.price}/>;
  };
  const needRing = [profile.fire,profile.cold,profile.chaos].some(v => v < 75);
  const flexible = isCurrent(data.market) ? cheapest(observedPrices(data,"ring",true,state.level), data.market.rates) : undefined;
  const list: Task[] = [
    {id:"ring", name:"Cambiar el anillo de zafiro", icon:"ring",
      text:<RingSummary buy={ring} wide={false} />, cost:quote("ring"),
      note:<>Resta lo que aporta tu anillo (Sapphire Ring). <a href="?vista=comercio#ring-flex">Ver opción flexible{flexible && " desde " + fmt(flexible.price,2) + " " + units[flexible.unit]}</a></>,
      more:<BuyTask {...props} slot="ring"/>},
    {id:"jewel", name:"Llenar el hueco de joya", icon:"sapphire", cost:quote("jewel"),
      text:"Escudo máximo +12 % y daño de caos o hechizos +8 %.",
      note:"Para el engarce libre del árbol. Compara los precios en cada moneda y suma la comisión en Oro.",
      more:<BuyTask {...props} slot="jewel"/>},
    {id:"runes", name:"Ajustar el frío con runas", icon:"greater-glacial-rune",
      text:need ? `${need} × Runa glacial mayor con tu ficha actual. Revisa tras el anillo.` : "El frío ya llega al objetivo sin protección.",
      note:<Bilingual text="La Runa glacial mayor (Greater Glacial Rune) da +18 % al frío en armadura según PoE2DB. Usa solo huecos disponibles. Si sustituyes otra runa, pierdes su efecto."/>,
      cost:need ? cost("greater-glacial-rune",need) : undefined,
      more:<a className="link" href="?vista=comercio#ring">Calcular el cambio de anillo <ArrowRight size={14}/></a>},
    {id:"gems-"+gemLevel, name:`Subir las dos gemas a nivel ${gemLevel}`, icon:"uncut-skill-gem-17",
      text:`Drenar esencia y Efigie oscura · Nivel ${required} y ${intelligence} de Inteligencia.`,
      note:<Bilingual text={`Según PoE2DB, ${state.level < required ? "espera al nivel " + required + " para tallar" : "si cumples los requisitos, usa"} dos Gemas de habilidad sin tallar (Uncut Skill Gem) de nivel ${gemLevel}. Confirma los requisitos en el juego. El precio es por las dos en el Mercado de Divisas (Currency Exchange).`} />,
      cost:cost("uncut-skill-gem-"+gemLevel,2), more:<a className="link" href="#gemas">Ver asistencias <ArrowRight size={14}/></a>},
    {id:"curse", name:"Comprobar la segunda maldición", icon:"whispers-of-doom",
      text:"Susurros de condenación solo compensa si aplicas dos.",
      cost:<span className="cost-note">1 punto</span>,
      note:<Bilingual text="Susurros de condenación (Whispers of Doom) permite otra maldición y duplica la demora de activación. Si solo usas Desesperación (Despair), ahorra el punto. Con Cadenas temporales (Temporal Chains) además, comprueba el maná o el Espíritu. El nodo está a un punto desde la ruta de la tercera etapa."/>,
      more:<a className="link" href="#susurros">Localizar en el árbol <ArrowRight size={14}/></a>},
    {id:"souls", name:"Probar Extracción de almas", icon:"soul-extraction", cost:<span className="cost-note">4.º botón</span>,
      text:"Canaliza contra un jefe cuando puedas pararte.",
      note:<Bilingual text="Extracción de almas (Soul Extraction) consume Decaimiento (Decay). Vuelve a aplicarlo y mide cuánto tardas en matar al mismo jefe con y sin la canalización."/>,
      more:<a className="link" href="#combate">Rotación de jefe <ArrowRight size={14}/></a>},
    {id:"perfect", name:"Abrir la quinta asistencia", icon:"perfect-jewellers-orb",
      text:"Más adelante · Orbe de joyero perfecto y Maestría de caos.",
      note:<Bilingual text="El precio mostrado es solo el del Orbe de joyero perfecto (Perfect Jeweller's Orb). Si ya tienes un hueco libre, prueba primero Maestría de caos (Chaos Mastery). Da +1 nivel a la habilidad de caos asistida."/>,
      cost:cost("perfect-jewellers-orb"),more:<a className="link" href="?vista=comercio#precio-perfect-jewellers-orb">Ver cotización <ArrowRight size={14}/></a>},
  ];
  return list.filter(task => props.done.includes(task.id) || ((task.id !== "ring" || needRing) && (task.id !== "runes" || need > 0)));
}

function Checklist(props: TodayProps) {
  const { done, setDone, profile, edit } = props;
  const [open, setOpen] = useState<string | null>(null);
  const [showDone, toggleDone] = useState(false);
  const tasks = steps(props);
  const remaining = tasks.filter(task => !done.includes(task.id));
  const finished = tasks.filter(task => done.includes(task.id));
  const expanded = open ?? remaining[0]?.id;
  return <section className="plate checklist">
    <div className="plate-head">
      <h2><ClipboardList/>Próximos pasos</h2>
      <Budget budget={profile.budget} edit={edit} />
    </div>
    <div className="track progress-track" role="progressbar" aria-label="Mejoras completadas" aria-valuenow={finished.length} aria-valuemax={tasks.length}>
      <i style={{width:100*finished.length/tasks.length+"%"}}/>
    </div>
    {remaining.length === 0 && <div className="all-done"><Check/> Plan completado. Actualiza la ficha para revisar tus resistencias. <button className="link" onClick={edit}>Editar ficha</button></div>}
    {remaining.map(task => {
      const active = expanded === task.id;
      return <article className={"task" + (active ? " expanded" : "")} key={task.id}>
        <div className="task-title">
          <CheckStep {...{done}} id={task.id} title={task.name} setDone={v => {setDone(v);setOpen(null);}} />
          <button type="button" className="task-toggle" aria-expanded={active} onClick={() => setOpen(active ? "" : task.id)}>
            <span className="thumb"><GameIcon slug={task.icon} size={44} /></span>
            <span className="task-info"><strong>{task.name}</strong><span>{task.text}</span></span>
            <span className="task-cost">{task.cost}</span>
            <ChevronDown size={16} className="chevron" />
          </button>
        </div>
        {active && <div className="task-content"><p>{task.note}</p>{task.more}</div>}
      </article>;
    })}
    <div className="check-footer">
      <button className="link" type="button" onClick={() => toggleDone(!showDone)} aria-expanded={showDone} disabled={!finished.length}>
        <Check size={16}/> {finished.length} de {tasks.length} hechos {finished.length > 0 && <ChevronDown size={14}/>}
      </button>
      <span>Guardado en este navegador</span>
    </div>
    {showDone && finished.map(task => <div className="completed" key={task.id}>
      <CheckStep {...{done,setDone}} id={task.id} title={task.name} /><span>{task.name}</span>
    </div>)}
  </section>;
}

export default function Today(props: TodayProps) {
  const { data, profile } = props;
  return <>
    {profile.level < 65 && <p className="notice">Este plan es para mapas. <a href="#etapa">Ver tu ruta de campaña</a></p>}
    <div className="columns today">
      <Checklist {...props} />
      <aside className="side">
        <Comparison key={profile.level} ladder={data.ladder} profile={profile} />
        <MarketGlance data={data} />
        {stale(data.ladder.observedAt, 24 * 60) && <p className="small muted">La comparación es histórica. Consulta la muestra actual en poe.ninja.</p>}
      </aside>
    </div>
  </>;
}
