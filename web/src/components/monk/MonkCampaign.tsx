import { lazy, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronRight, Crosshair, Gem, HelpCircle, MapPin, Network, Shield, ShoppingBag, Swords } from "lucide-react";
import {
  MONK_GEAR, MONK_LINKS, MONK_SKILLS, MONK_STAGES, changeAt, nextChange, stageIndex,
} from "../../monk";
import { ENDGAME_STAGES, fieldVerdict, stageForLevel, transitionVerdict } from "../../monkEndgame";
import { Hover } from "../shared/ItemTooltip";
import { onArrows } from "../shared/ui";
import { CampaignXp } from "./CampaignXp";
import { external, itemLink, modeFor, sectionLink, type Journey, type WithBuild } from "./journey";
import { CombatSwitch, Picture, TextLink } from "./Common";
import { outfit, setups } from "./loadout";
import { PaperDoll } from "./PaperDoll";
import { TreePreview } from "./TreePreview";
import { MonkEndgameView } from "./MonkEndgameLazy";
import "./monk.css";

const Armory = lazy(() => import("./Armory"));
const Tree = lazy(() => import("./MonkTree"));
const GemRoom = lazy(() => import("./GemRoom"));
const Purchases = lazy(() => import("./Purchases"));

export function MonkCampaign({ tab, hash, build }: WithBuild & { tab: string; hash: string }) {
  const palm = modeFor(hash, build.palm);
  const props = { build, hash, palm };
  switch (tab) {
    case "monje-arbol": return <Tree build={build} hash={hash}/>;
    case "monje-habilidades": return <GemRoom key={hash} {...props}/>;
    case "monje-armamento": return <Armory key={hash} {...props}/>;
    case "monje-compras": return <Purchases key={hash} {...props}/>;
    case "monje-guia": return <MonkEndgameView build={build} hash={hash}/>;
    default: return <Home build={build}/>;
  }
}

const milestones = [...MONK_STAGES.filter(s => s.level !== 55), { level: 41, short: "Prueba" }, ...ENDGAME_STAGES];
type Tip = { title: string; body: string; url: string; action: string };

function recommendation(build: Journey): Tip {
  const { level, palm, progress, sheet, missing, nextBuy, plan } = build;
  const stage = MONK_STAGES[stageIndex(level)];
  const compare = transitionVerdict(progress.transition, level);
  const field = fieldVerdict(progress.field);
  if (!palm && level >= 41 && progress.decision !== "ballesta") {
    return { title: level < 55 ? "Prueba la palma" : compare.state === "missing" ? "Compara las dos armas" : compare.title,
      body: level < 55 ? "Pon el bastón en el segundo juego de armas. Prueba Palma fragmentadora (Shattering Palm) sin cambiar las pasivas."
        : compare.state === "missing" ? "Equipa Pétalos del anochecer (Eventide Petals). Mide tres grupos y el mismo jefe con cada arma antes de devolver puntos." : compare.text,
      url: "#monje-mapas-transicion", action: "Comparar armas" };
  }
  if (!palm) {
    const weapon = plan.now.find(g => g.base);
    if (level >= 55 && progress.decision === "ballesta") return { title: "Termina con ballesta",
      body: "Conserva el equipo de campaña. Cuando tengas el amuleto y el bastón, repite la prueba contra el mismo jefe.",
      url: "#monje-mapas-transicion", action: "Repetir la prueba" };
    return { title: stage.title, body: stage.text, url: weapon ? "#monje-equipo-weapon-1" : "#monje-gemas",
      action: weapon ? "Revisar ballesta" : "Ver las gemas" };
  }
  if (level < 55) return { title: "Prueba sin reasignar", body: compare.text, action: "Revisar transición", url: "#monje-mapas-transicion" };
  if (missing.length && sheet?.level === level) return { title: "Revisa las resistencias",
    body: "Según PoB2, para llegar al 75 % te falta " + missing.map(g => g.label.toLowerCase() + " +" + g.missing + " %").join(" y ") + ". Compara los dos anillos antes de cambiar una pieza.",
    url: "#monje-mapas-equipo-ring-1", action: "Comparar equipo" };
  if (field.advice.length) return { title: progress.field.manaEmpty ? "Ajusta el maná" : "Repite la prueba de campo",
    body: field.advice[0], url: "#monje-mapas-jefes", action: "Ver tus mediciones" };
  const milestone = stageForLevel(level);
  if (nextBuy && level >= 55 && !progress.points && !sheet?.nodes.length) return { title: "Revisa tu siguiente mejora",
    body: nextBuy.es + " (" + nextBuy.en + "). " + nextBuy.why, url: itemLink(nextBuy.id), action: "Ver alternativas" };
  return { title: milestone.title, body: milestone.goal, url: "#monje-arbol", action: "Continuar el árbol" };
}
function previewTip(level: number): Tip {
  if (level === 41) return { title: "Prueba la palma", body: MONK_SKILLS[2].note, url: "#monje-mapas-transicion", action: "Ver la transición" };
  if (level >= 55) {
    const stage = stageForLevel(level);
    return { title: stage.title, body: stage.goal, url: "#monje-mapas-arbol-" + stage.level, action: "Ver etapa del árbol" };
  }
  const stage = MONK_STAGES[stageIndex(level)];
  return { title: stage.title, body: stage.text, url: "#monje-guia-campana-" + level, action: "Ver etapa de campaña" };
}

export function Milestones({ level, value, set, campaign = false }: {
  level: number; value: number; set: (level: number) => void; campaign?: boolean;
}) {
  const items = campaign ? milestones.filter(m => m.level <= 55) : milestones;
  const here = items.filter(s => s.level <= level).at(-1)?.level ?? 1;
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const rail = track.current, active = rail?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!rail || !active) return;
    if (active.offsetLeft < rail.scrollLeft + 12 || active.offsetLeft + active.offsetWidth > rail.scrollLeft + rail.clientWidth - 12)
      rail.scrollLeft = active.offsetLeft - (rail.clientWidth-active.offsetWidth)/2;
  }, [value]);
  return <div className="milestones" ref={track} role="group" aria-label="Vista previa de etapas" data-arrows onKeyDown={onArrows}>
    {items.map(s => <button key={s.level} type="button" data-past={s.level < here} aria-current={here === s.level ? "step" : undefined}
      aria-label={"Nivel " + s.level + " · " + s.short} aria-pressed={s.level === value} onClick={() => set(s.level)}>
      <b>{s.level}</b><span>{s.short}</span>
    </button>)}
  </div>;
}

function Hero({ build }: WithBuild) {
  const { level, palm } = build;
  const [preview, setPreview] = useState<number | null>(null);
  const here = milestones.filter(s => s.level <= level).at(-1)!.level;
  const tip = preview ? previewTip(preview) : recommendation(build);
  const maps = preview ? preview >= 41 : palm || (level >= 41 && build.progress.decision !== "ballesta");
  return <section className="journey-hero" data-palm={maps} aria-label="Tu siguiente paso">
    <div className="hero-scene">
      <div className="scene-art" aria-hidden="true"/>
      <div className="hero-copy" aria-live="polite">
        <p className="overline"><span>{preview ? "Vista previa" : "Siguiente paso"}</span><i/>
          {maps ? (preview || palm ? "Palma" : "Transición") : "Campaña"} · Nivel {preview ?? level}</p>
        <h1>{tip.title}</h1><p className="hero-line">{tip.body}</p>
        <div className="controls">
          <a className="action" href={tip.url}>{tip.action}<ArrowRight size={17}/></a>
          {preview ? <button className="quiet" type="button" onClick={() => setPreview(null)}>Volver al nivel {level}</button> :
            <TextLink href="#monje-guia-consejo">Necesito consejo</TextLink>}
        </div>
      </div>
    </div>
    <Milestones level={level} value={preview ?? here} set={n => setPreview(n === here || n === preview ? null : n)}/>
  </section>;
}
function GemsPreview({ build }: WithBuild) {
  const { level, palm, boss, sheet } = build;
  const available = setups(palm, boss, level);
  const chosen = palm ? ["palm", "bell", boss ? "thunder" : "staff", "zenith"]
    : ["freeze", "rounds", "ice", "mark"];
  const rows = chosen.map(id => available.find(g => g.id === id)!);
  return <section className="folio build-card gem-glance">
    <div className="row-head"><h2><Gem/>Gemas</h2><CombatSwitch build={build}/></div>
    <div className="small-skills">
      {rows.map(g => <a href={sectionLink(palm, "gemas", g.id)} key={g.id} data-early={g.level > level}>
        <Hover en={g.en} childFocusable><Picture name={g.en} size={42}/></Hover>
        <span><b>{g.es}</b><small>{g.level > level ? "Desde el nivel " + g.level : g.role}
          {sheet?.skills.includes(g.en) && " · En PoB2"}</small></span>
        <span className="small-links">{g.links.map(s => <Hover key={s.en} en={s.en} childFocusable>
          <Picture name={s.en} size={29}/></Hover>)}</span>
      </a>)}
    </div>
    <div className="glance-foot"><TextLink href={sectionLink(palm, "gemas")}>Ver gemas y asistencias</TextLink></div>
  </section>;
}

function EquipmentPreview({ build }: WithBuild) {
  const { palm, nextBuy, level, plan } = build;
  const purchase = palm ? nextBuy : level >= 55 && build.progress.decision !== "ballesta" ?
    MONK_GEAR.find(g => g.key === "Eventide Petals" && !build.monk.owned.includes(g.key) && !build.detected("petals")) : plan.now[0] ?? plan.next[0];
  const target = purchase && "id" in purchase ? itemLink(purchase.id) : sectionLink(palm, "compras",purchase?.key.replaceAll(" ","-"));
  return <section className="folio build-card gear-glance">
    <div className="row-head"><h2><Shield/>Equipo objetivo</h2><TextLink href="#monje-armamento">Ver equipo</TextLink></div>
    <PaperDoll rows={outfit(build, palm)} palm={palm}/>
    <a className="glance-foot purchase-link" href={target}>
      <ShoppingBag size={18}/><span><small>{purchase ? "Próxima compra" : "Compras"}</small>
        <b>{purchase?.es ?? "Revisar la lista"}</b></span><ChevronRight size={18}/>
    </a>
  </section>;
}
function Home({ build }: WithBuild) {
  const { level, palm, area, sheet } = build;
  const next = nextChange(level);
  const changes = next && changeAt(next.level);
  return <div className="journey-home">
    <Hero key={level + String(palm)} build={build}/>
    <div className="glances">
      <section className="folio build-card tree-glance">
        <div className="row-head"><h2><Network/>Pasivas</h2>
          <span className="glance-meta">{palm ? sheet?.nodes.length ? "PoB2" : "Manual" : "Palma · Nv. 55"}</span></div>
        <TreePreview build={build}/>
      </section>
      <GemsPreview build={build}/><EquipmentPreview build={build}/>
    </div>
    <div className="support-row">
      <a href={palm ? "#monje-mapas-jefes" : "#monje-guia-campana"}>
        {palm ? <Swords/> : <MapPin/>}<span><b>{palm ? "Mapas y jefes" : next ? "Próximo cambio · Nivel " + next.level : "Campaña"}</b>
          <small>{palm ? "Rotación y prueba de campo" : changes ? [...changes.gear, ...changes.skills].map(i => i.es).join(" · ") || changes.stage?.title : "Repasar las etapas"}</small></span><ChevronRight/>
      </a>
      <a href="#monje-mapas-transicion"><Crosshair/><span><b>De ballesta a palma</b><small>Comparar grupos y jefe</small></span><ChevronRight/></a>
      <a href="#monje-guia-consejo"><HelpCircle/><span><b>¿Qué te cuesta?</b><small>Limpieza, jefes o movilidad</small></span><ChevronRight/></a>
    </div>
    {level <= 65 && !palm && <div className="xp-panel"><CampaignXp level={level} area={area}/></div>}
    <div className="source-row"><BookOpen size={16}/>Monje (Monk) · Artista marcial (Martial Artist)
      <a href={MONK_LINKS.guide} {...external}>Guía de campaña</a><a href={MONK_LINKS.video} {...external}>Vídeo</a>
      {sheet && <button className="link" onClick={() => build.showProfile(true)}><Check size={14}/>Ficha de nivel {sheet.level}</button>}
    </div>
  </div>;
}
