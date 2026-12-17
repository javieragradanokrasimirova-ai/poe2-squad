import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronRight, ExternalLink, Minus, Network, Play, Plus, ShoppingBag } from "lucide-react";
import type { Dashboard, LocalState } from "../../types";
import type { MonkProgress } from "../../route";
import { findItem, isCurrent, stale, tradeUrl } from "../../market";
import {
  MAX_LEVEL, MONK_GEAR, MONK_GEMS, MONK_LINKS, MONK_SKILLS, MONK_STAGES, MONK_SUPPLIES, gearPlan, icon, kindLabel,
  monkQuery, nextChange, stageIndex, type GearStatus, type MonkGear, type MonkSkill,
} from "../../monk";
import { CampaignXp } from "./CampaignXp";
import { Coin } from "../shared/MarketUI";
import { Hover } from "../shared/ItemTooltip";
import { onArrows } from "../shared/ui";
import MonkEndgameView, { MapBrief, PalmHome, PalmShopping, usePalm } from "./MonkEndgame";
import "./monk.css";
import { Armory } from "./Armory";

const external = { target: "_blank", rel: "noreferrer" };
type Props = { data: Dashboard; monk: MonkProgress };

export function MonkBanner({ level, tab }: { level: number; tab: string }) {
  const palm = usePalm(level);
  const maps = tab === "monje-mapas" || (tab === "monje" && palm);
  const stage = MONK_STAGES[stageIndex(level)];
  return <section className="monk-banner" aria-label="Ficha del monje" data-maps={maps}>
    <div className="monk-art" aria-hidden="true"><img src={icon(maps ? "Shattering Palm" : "Rampart Raptor")} alt=""/></div>
    <div><small>Artista marcial · Nivel {level}</small>
      <h1>{maps ? "Palma fragmentadora" : "Ballesta de hielo"}</h1>
      <p>{maps ? "Salta entre grupos y prepara el combate contra jefes." : stage.title}</p>
    </div>
    <nav aria-label="Recursos del monje">
      <a href={maps ? "#monje-mapas-arbol" : MONK_LINKS.tree} {...(maps ? {} : external)}><Network size={17}/>Árbol</a>
      {maps ? <a href="#monje-mapas-compras"><ShoppingBag size={17}/>Equipo</a> : <a {...external} href={MONK_LINKS.video}><Play size={16}/>Ver vídeo</a>}
    </nav>
  </section>;
}

export function MonkCampaign({ tab, hash, data, monk, area }: Props & { tab: string; hash: string; area?: LocalState["detector"]["area"] }) {
  const palm = usePalm(monk.level);
  if (tab === "monje-equipo") return <div className="desk-stack">
    <nav className="guide-links" aria-label="Campaña"><a href="#monje-equipo">Equipo</a><a href="#monje-gemas">Gemas y pasivas</a></nav>
    <GearTab data={data} monk={monk}/>
    <div id="monje-gemas"><SkillsTab level={monk.level}/></div>
  </div>;
  if (tab === "monje-mapas") return <MonkEndgameView hash={hash} data={data} monk={monk}/>;
  return <div className="desk-stack">
    <MapBrief level={monk.level} />
    <Armory monk={monk} palm={palm} league={data.market.targetLaunchLeague}/>
    <details className="quick-help">
      <summary>¿Qué reviso si me falta daño?</summary>
      {palm ? <p>Separa el tiempo por grupo del tiempo contra un jefe. Comprueba las <a href="#monje-mapas-gemas">asistencias de cada configuración</a> y mide los intervalos entre tandas de cristales en la <a href="#monje-mapas-jefes">prueba de combate</a> antes de cambiar equipo.</p>
        : <p>Compara la ballesta con la de <a href="#monje-equipo">tu etapa</a>. Revisa el nivel de las saetas, sus <a href="#monje-gemas">asistencias y pasivas</a> y prueba un grupo normal antes de gastar más. Si también subes despacio, introduce el nivel de zona en el panel inferior.</p>}
    </details>
    {palm ? <PalmHome monk={monk}/> : <NowTab data={data} monk={monk} area={area}/>}
  </div>;
}

function LevelStepper({ level, set }: { level: number; set: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null); // lets the field be emptied while typing
  return <div className="stepper mk-stepper">
    <button type="button" className="icon-btn" aria-label="Bajar un nivel" disabled={level <= 1}
      onClick={() => { setDraft(null); set(level - 1); }}><Minus size={15}/></button>
    <input type="number" inputMode="numeric" min={1} max={MAX_LEVEL} aria-label="Nivel del monje" value={draft ?? level}
      onFocus={e => e.target.select()} onBlur={() => setDraft(null)}
      onChange={e => {
        setDraft(e.target.value);
        const n = Number(e.target.value);
        if (Number.isInteger(n) && n >= 1 && n <= MAX_LEVEL) set(n);
      }}/>
    <button type="button" className="icon-btn" aria-label="Subir un nivel" disabled={level >= MAX_LEVEL}
      onClick={() => { setDraft(null); set(level + 1); }}><Plus size={15}/></button>
  </div>;
}

const statusText: Record<GearStatus, string> = {
  owned: "En el alijo", now: "Para tu nivel", next: "Próximo cambio", later: "Más adelante", past: "Ya sustituida",
};

function buyLink(item: MonkGear, league: string) {
  return tradeUrl(league, "en", monkQuery(item), item.level);
}

/** One piece: what it is, whether it is a priority, buy it, mark it. */
function GearRow({ item, league, monk, note = false }: { item: MonkGear; league: string; monk: MonkProgress; note?: boolean }) {
  const done = monk.owned.includes(item.key);
  return <li className="mk-row" data-kind={item.kind} data-owned={done}>
    <span className="mk-thumb"><img src={icon(item.en)} alt="" loading="lazy" decoding="async"/></span>
    <div className="mk-row-text">
      <Hover en={item.en}><b>{item.es}</b></Hover> <span className="en">({item.en}{item.base && item.variant ? " · " + item.base : ""})</span>
      <small>Nv. {item.level}{item.variant ? " · " + item.variant : ""} · <span className={"mk-kind " + item.kind}>{kindLabel(item.kind)}</span>
        {item.until ? " · hasta nv. " + item.until : ""}</small>
      {note && <p>{item.note}</p>}
    </div>
    <div className="mk-row-actions">
      <a {...external} href={buyLink(item, league)} aria-label={"Comprar " + item.es + " nivel " + item.level + " en trade2"}>Comprar <ExternalLink size={13}/></a>
      <button type="button" aria-pressed={done} onClick={() => monk.toggle(item.key)}
        aria-label={(done ? "Quitar la marca de " : "Marcar como conseguido: ") + item.es + " nivel " + item.level}>
        <i>{done && <Check size={13}/>}</i>{done ? "En el alijo" : "Lo tengo"}</button>
    </div>
  </li>;
}

function SkillRow({ skill }: { skill: MonkSkill }) {
  return <li className="mk-row" data-kind={skill.kind}>
    <span className="mk-thumb"><img src={icon(skill.en)} alt="" loading="lazy" decoding="async"/></span>
    <div className="mk-row-text">
      <Hover en={skill.en}><b>{skill.es}</b></Hover> <span className="en">({skill.en})</span>
      <small>Gema · nv. {skill.level} · <span className={"mk-kind " + skill.kind}>{kindLabel(skill.kind)}</span></small>
      <p>{skill.note}</p>
    </div>
  </li>;
}

function NowTab({ data, monk, area }: Props & { area?: LocalState["detector"]["area"] }) {
  const { level, setLevel, owned } = monk;
  const league = data.market.targetLaunchLeague;
  const here = stageIndex(level);
  const [preview, setPreview] = useState<number | null>(null);
  useEffect(() => setPreview(null), [here]);
  const shown = preview ?? here;
  const stage = MONK_STAGES[shown];
  const next = nextChange(level);
  const plan = gearPlan(level, owned);
  const left = next ? next.level - level : 0;

  return <div className="mk mk-now">
    <section className="mk-card mk-level">
      <div className="mk-bar">
        <h2>Tu nivel</h2>
        <LevelStepper level={level} set={setLevel}/>
      </div>
      <CampaignXp level={level} area={area}/>
      <div className="mk-steps" role="group" aria-label="Etapas de la campaña" data-arrows onKeyDown={onArrows}>
        {MONK_STAGES.map((s, i) => <button key={s.level} type="button" aria-pressed={shown === i} data-past={here > i} data-here={here === i}
          onClick={() => setPreview(i === here ? null : i)} title={s.title}>
          <b>{s.level}</b><span>{s.short}</span></button>)}
      </div>
      <div className="mk-stage" aria-live="polite">
        <small>{shown === here ? "Tu etapa · desde nivel " + stage.level : "Vista previa · nivel " + stage.level}</small>
        <h3>{stage.title}</h3>
        <p>{stage.text}</p>
        {shown !== here && <button type="button" className="link" onClick={() => setPreview(null)}>Volver a tu etapa</button>}
      </div>
    </section>

    <section className="mk-card mk-next-change">
      <div className="mk-bar"><h2>Próximo cambio</h2>
        {next && <span className="mk-when"><b>Nivel {next.level}</b> · {left === 1 ? "falta 1 nivel" : "faltan " + left + " niveles"}</span>}
      </div>
      {next ? <>
        {next.stage && <p className="mk-lead">{next.stage.title}</p>}
        <ul className="mk-list">
          {next.gear.map(item => <GearRow key={item.key} item={item} league={league} monk={monk}/>)}
          {next.skills.map(skill => <SkillRow key={skill.en} skill={skill}/>)}
        </ul>
        {next.replaces.length > 0 && <p className="mk-replaces">Deja de usar: {next.replaces.map(g => g.es + (g.variant ? " (" + g.variant.toLowerCase() + ")" : "")).join(", ")}.</p>}
        {!next.gear.length && !next.skills.length && <p>Sin compras nuevas: cambia la forma de jugar.</p>}
      </> : <p>Has llegado al final de la ruta de campaña.</p>}
    </section>

    <section className="mk-card mk-gear-now">
      <div className="mk-bar"><h2>Equipo para tu nivel</h2>
        <a className="link" href="#monje-equipo">Todo el equipo <ArrowRight size={14}/></a></div>
      {plan.now.length > 0
        ? <ul className="mk-list">{plan.now.map(item => <GearRow key={item.key} item={item} league={league} monk={monk}/>)}</ul>
        : <p className="mk-done"><Check size={16}/>Tienes en el alijo todo lo de tu nivel.</p>}
      {plan.owned.length > 0 && <p className="mk-owned">En el alijo: {plan.owned.map((item, i) => <span key={item.key}>{i > 0 && " · "}
        <button type="button" className="link" onClick={() => monk.toggle(item.key)} title="Quitar la marca">{item.es}</button></span>)}</p>}
      <p className="small">Enlaces de compra instantánea en trade2 (inglés), con el nivel de requisito de cada pieza. Las marcas se guardan en este navegador{" "}
        y, con el panel local, en tu otro PC.</p>
    </section>

    <Rotation level={level}/>
  </div>;
}

function Rotation({level}: {level: number}) {
  const [boss, setBoss] = useState(false);
  const combo = [
    ...(boss && level >= 22 ? [["Freezing Mark", "Señal", "Marca al jefe"]] : []),
    ["Permafrost Bolts", "Escarcha", boss ? "Hasta congelar" : "Dispara al grupo"],
    ...(boss ? [["Fragmentation Rounds", "Fragmentación", "Hasta 3 consumos"]] :
      level >= 10 ? [["Herald of Ice", "Heraldo", "Explosión pasiva"]] :
      [["Fragmentation Rounds", "Fragmentación", "Si sobreviven"]]),
  ];
  return <section className="mk-card mk-rotation">
    <div className="mk-bar"><h2>Rotación</h2><div className="mk-toggle" role="group" aria-label="Tipo de combate" data-arrows onKeyDown={onArrows}>
      <button type="button" aria-pressed={!boss} onClick={() => setBoss(false)}>Grupos</button>
      <button type="button" aria-pressed={boss} onClick={() => setBoss(true)}>Jefes</button>
    </div></div>
    <div className="mk-combo">{combo.map(([en, name, hint], i) =>
      <div key={en}>{i > 0 && <ChevronRight className="mk-arrow" size={18}/>}
        <img src={icon(en)} alt={en}/><b>{name}</b><span>{hint}</span>
      </div>)}</div>
    <p>{boss ? "Acércate cuando sea seguro. Consume el congelamiento hasta tres veces en únicos o dos en raros. Vuelve a escarcha al descongelarse." :
      level >= 10 ? "Con 30 de espíritu, activa Heraldo de hielo una vez. Haz añicos a los congelados y sigue avanzando." :
      "Dispara hacia la salida mientras avanzas. Cambia de munición para rematar a los congelados resistentes."}</p>
  </section>;
}

type Filter = "pending" | "level" | "all";
const filters: [Filter, string][] = [["pending", "Pendiente"], ["level", "Mi nivel"], ["all", "Todo"]];

function GearTab({ data, monk }: Props) {
  const { level, owned } = monk;
  const league = data.market.targetLaunchLeague;
  const [filter, setFilter] = useState<Filter>("pending");
  const plan = gearPlan(level, owned);
  const status = new Map(Object.entries(plan).flatMap(([key, list]) => list.map(item => [item, key as GearStatus])));
  const visible = filter === "pending" ? [...plan.now, ...plan.next, ...plan.later]
    : filter === "level" ? [...plan.now, ...plan.owned] : MONK_GEAR;
  const have = MONK_GEAR.filter(g => owned.includes(g.key)).length;
  return <div className="mk">
    <div className="mk-tools">
      <h2>Equipo del monje <span className="mk-count">{have}/{MONK_GEAR.length}</span></h2>
      <div className="mk-toggle" role="group" aria-label="Qué piezas mostrar" data-arrows onKeyDown={onArrows}>
        {filters.map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}
      </div>
    </div>
    <progress aria-label="Piezas en el alijo" max={MONK_GEAR.length} value={have}/>
    <div className="mk-grid">
      {visible.map(item => {
        const done = owned.includes(item.key), state = status.get(item) ?? "later";
        return <article key={item.key} data-owned={done} data-weapon={!!item.base} data-kind={item.kind} data-status={state}>
          <div className="mk-portrait"><img src={icon(item.en)} alt="" loading="lazy" decoding="async"/></div>
          <div className="mk-copy"><small>Nv. {item.level} · {item.variant ?? kindLabel(item.kind)} · {statusText[state]}</small>
            <h3><Hover en={item.en}>{item.es}</Hover></h3><span>{item.en}{item.base && item.variant ? " · " + item.base : ""}</span></div>
          <p>{item.note}{state === "past" && item.replacedBy ? " Sustituida desde el nivel " + item.until + "." : ""}</p>
          <div className="mk-actions">
            <button type="button" aria-pressed={done} aria-label={"Marcar " + item.es + " nivel " + item.level} onClick={() => monk.toggle(item.key)}>
              <i>{done && <Check size={14}/>}</i>{done ? "En el alijo" : "Lo tengo"}</button>
            <a {...external} aria-label={"Comprar " + item.es + " nivel " + item.level} href={buyLink(item, league)}>Comprar <ExternalLink size={14}/></a>
          </div>
        </article>;
      })}
    </div>
    {!visible.length && <p className="mk-empty">Nada pendiente. <button type="button" onClick={() => setFilter("all")}>Ver todo el equipo</button></p>}
    <p>Prioritario: lo que la ruta necesita. Opcional: solo si te faltan atributos o daño. Transición: para el cambio a palma. Comprueba los requisitos tras añadir runas.</p>
    <Supplies data={data}/>
  </div>;
}

/** Materials for the stash, with the league price when it is current. */
function Supplies({ data }: { data: Dashboard }) {
  const fresh = isCurrent(data.market) && !stale(data.market.generatedAt);
  return <section className="mk-card mk-stock"><h2>Materiales para el alijo</h2>
    <div>{MONK_SUPPLIES.map(s => {
      const item = s.id && fresh ? findItem(data, s.id) : undefined;
      const total = item && s.count ? s.count * item.valueExalted : null;
      return <div key={s.en}>
        <img src={icon(s.en)} alt=""/>
        <div><Hover en={s.en}><b>{item?.nameEs ?? s.es}</b></Hover><span className="en">{s.en}</span><span>{s.amount}</span>
          {s.id ? <a href={"?vista=comercio#precio-" + s.id}>{total != null ? <>≈ <Coin unit="exalted" value={total} size={16}/> en total</> : "Ver precio"}</a>
            : <span>Mercado de Divisas (Currency Exchange)</span>}</div>
      </div>;
    })}</div>
  </section>;
}

function SkillsTab({ level }: { level: number }) {
  return <div className="mk">
    <div className="mk-skills">
      <p>Coloca las asistencias de izquierda a derecha por prioridad. Empieza con dos, usa versiones I si te faltan grados y deja la quinta para cuando tengas hueco.</p>
      {MONK_GEMS.map(gem => <section key={gem.en}>
        <div className="mk-skill"><img src={icon(gem.en)} alt=""/><div><small>{gem.role} · Nv. {gem.level}</small>
          <h3><Hover en={gem.en}>{gem.es}</Hover></h3><span>{gem.en}</span></div></div>
        <ol>{gem.links.map((link, i) => {
          const [name, english] = link.slice(0, -1).split(" (");
          return <li key={link}><Hover en={english} as="div" className="mk-support" childFocusable><a {...external} href={"https://poe2db.tw/sp/" + english.replaceAll(" ", "_")}>
            <img src={icon(english)} alt=""/><small>{i + 1}{i === 4 ? " · Opcional" : ""}</small>
            <b>{name}</b><span>{english}</span></a></Hover></li>;
        })}</ol>
      </section>)}
      <section className="mk-extra">
        {MONK_SKILLS.filter(s => s.en !== "Herald of Ice").map(s =>
          <div key={s.en}><img src={icon(s.en)} alt=""/><small>{level >= s.level ? "Disponible" : "Próximo"} · Ruta nv. {s.level}</small>
            <h3><Hover en={s.en}>{s.es}</Hover></h3><span>{s.en}</span><p>{s.note}</p></div>)}
      </section>
      <p>Concentración elemental impide congelar con la habilidad asistida. Déjala en fragmentación. Si peleas a distancia, sustituye Combate cercano por Ataques rápidos.</p>
    </div>
    <details><summary>Pasivas, ascensión y cambio a bastón</summary>
      <p>Sigue el <a href={MONK_LINKS.tree} {...external}>árbol del monje</a>. Asegura los atributos de la próxima ballesta y después prioriza velocidad de ataque, daño elemental de ataques y proyectiles. Mejora el frasco de maná en cada acto y revisa los anillos por daño añadido a ataques.</p>
      <p>Elige Artista marcial (Martial Artist) para terminar con palma. Reserva oro para sustituir los nodos exclusivos de ballesta. Mantén el heraldo, prueba primero el bastón contra un jefe y cambia a crítico cuando tengas equipo.</p>
    </details>
    <footer>Ruta adaptada de <a href={MONK_LINKS.guide} {...external}>Redviles</a> · <a href={MONK_LINKS.items} {...external}>Objetos e iconos de PoE2DB</a> · <a href={MONK_LINKS.freeze} {...external}>Congelamiento en 1.0</a></footer>
  </div>;
}

/** Monk purchases inside Comercio: what to buy now and for the next change. */
export function MonkShopping({ data, monk }: Props) {
  const palm = usePalm(monk.level);
  if (palm) return <PalmShopping data={data} monk={monk}/>;
  const league = data.market.targetLaunchLeague;
  const plan = gearPlan(monk.level, monk.owned);
  const next = nextChange(monk.level);
  return <div className="columns shop">
    <section className="plate mk-shop">
      <div className="plate-head"><h2><ShoppingBag/>Compras del monje</h2>
        <a className="link" href="?vista=monje#monje">Nivel {monk.level} <ArrowRight size={14}/></a></div>
      <p className="subtext">Compra instantánea en trade2, en inglés, con el nivel de requisito de cada pieza. Prioritario primero.</p>
      <div className="panel-body">
        {plan.now.length > 0
          ? <ul className="mk-list">{plan.now.map(item => <GearRow key={item.key} item={item} league={league} monk={monk} note/>)}</ul>
          : <p className="mk-done"><Check size={16}/>Nada pendiente para tu nivel.</p>}
        {next && plan.next.length > 0 && <>
          <p className="kicker mk-sub">Para el nivel {next.level}</p>
          <ul className="mk-list">{plan.next.map(item => <GearRow key={item.key} item={item} league={league} monk={monk} note/>)}</ul>
        </>}
        {plan.later.length > 0 && <details className="faq"><summary>Más adelante ({plan.later.length})</summary>
          <ul className="mk-list">{plan.later.map(item => <GearRow key={item.key} item={item} league={league} monk={monk}/>)}</ul>
        </details>}
      </div>
    </section>
    <aside className="side">
      <div className="mk"><Supplies data={data}/></div>
      <p className="small muted">Compara el Oro de cada anuncio y la moneda antes de pagar. Las marcas «Lo tengo» son las mismas que en <a href="?vista=monje#monje-equipo">Mi Monje</a>.</p>
      <p className="small"><a className="link" href="?vista=monje#monje-mapas-compras">Compras de palma y mapas <ArrowRight size={14}/></a></p>
    </aside>
  </div>;
}
