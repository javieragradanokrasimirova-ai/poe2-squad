import { useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronRight, CircleHelp, Compass, Gauge, Milestone, RotateCcw, Swords, Timer } from "lucide-react";
import { MONK_GEMS, MONK_LINKS, MONK_SKILLS, MONK_STAGES, changeAt, kindLabel, stageIndex } from "../../monk";
import {
  ENDGAME_LINKS, ENDGAME_STAGES, ROTATIONS, SKILL_SETUPS, TRANSITION_STEPS, TRANSITION_NOTE,
  fieldVerdict, stageForLevel, transitionVerdict, voranaVerdict, type EndgameProgress, type Verdict,
} from "../../monkEndgame";
import { fmt } from "../shared/ui";
import { CampaignXp } from "./CampaignXp";
import { Choice, CombatSwitch, Entity, Mark, Measure, PageHead, Picture, SheetStats, TextLink } from "./Common";
import { Milestones } from "./MonkCampaign";
import { Supplies } from "./Purchases";
import { external, itemLink, sectionLink, type Journey, type WithBuild } from "./journey";
import { setups } from "./loadout";
import "./monkEndgame.css";

function Rotation({ build, palm, level = build.level }: WithBuild & { palm: boolean; level?: number }) {
  const boss = build.boss;
  const gems = setups(palm, boss, level);
  const steps: [string,string][] = palm ?
    ROTATIONS[boss ? 1 : 0].steps.map((s, i) => [(boss ? ["staff","bell","palm","thunder","bell"] : ["palm","bell","staff","zenith"])[i], s])
    : boss ? [...(level >= 22 ? [["mark","Marca antes de congelar."] as [string,string]] : []),
      ["freeze","Dispara hasta congelar."],["rounds","Detona mientras siga congelado."]]
    : [["freeze","Dispara al grupo sin dejar de moverte."], level >= 10 ? ["ice","Actívalo con 30 de espíritu. La explosión es pasiva."]
      : ["rounds","Detona si quedan enemigos congelados."]];
  return <section className="folio folio-pad guide-card fight-panel">
    <div className="row-head"><h2><Swords/>Rotación</h2><CombatSwitch build={build}/></div>
    <ol className="rotation-list">
      {steps.map(([id,text], i) => {
        const gem = gems.find(g => g.id === id)!;
        const desc = palm && !boss && id === "bell" ? "Con 4 de combo, úsala en un raro. La carga requiere Campanas de Ailith (Ailith's Chimes)." :
          palm && boss && id === "staff" && level < 65 ? "Activa el báculo si tienes cargas antes de entrar." : text;
        return <li key={i}><a href={sectionLink(palm,"gemas",id)}><i>{i+1}</i><Picture name={gem.en} size={44}/>
          <span><b>{gem.es}</b> <span className="en">({gem.en})</span><small>{desc}</small></span><ChevronRight size={17}/></a></li>;
      })}
    </ol>
    {palm ? <>
      {level < 65 && <p className="warning-note">Plan para nivel 65. Hasta entonces, comprueba de dónde obtienes las cargas. Campanas de Ailith (Ailith's Chimes) se incorpora a los 65.</p>}
      <p className="small-note">Gasta cada tanda de cargas una sola vez. Usa Báculo cargado (Charged Staff) en grupos o Rayo atronador (Falling Thunder) en la fase de daño del jefe.</p>
    </> : <p className="small-note">La guía de 1.0 separa la congelación de la detonación. Consulta el <a href={MONK_LINKS.freeze} {...external}>cambio oficial de congelamiento</a>.</p>}
    <TextLink href={sectionLink(palm,"gemas")}>Abrir gemas y asistencias</TextLink>
  </section>;
}
function Campaign({ build, hash }: WithBuild & { hash: string }) {
  const { level, area, monk } = build;
  const path = [...MONK_STAGES.map(s => s.level), 41].sort((a,b) => a-b);
  const here = path.filter(l => l <= level).at(-1)!;
  const deep = Number(hash.split("-").pop());
  const [picked,set] = useState(path.includes(deep) ? deep : here);
  const change = changeAt(picked);
  const stage = picked === 41 ? { title: "Ensaya el salto", text: TRANSITION_STEPS[0].text } : MONK_STAGES[stageIndex(picked)];
  const next = path[path.indexOf(picked) + 1];
  const skills = picked === 1 ? MONK_GEMS.slice(0,2).map(g => ({ ...g, note: g.role })) : change.skills;
  return <>
    <div className="guide-timeline folio"><Milestones campaign level={level} value={picked} set={set}/></div>
    <div className="guide-grid">
      <section className="folio folio-pad guide-card campaign-card">
        <div><p className="overline">{picked === here ? "Tu etapa" : "Vista previa"} · Nivel {picked}</p>
          <h2>{stage.title}</h2></div>
        <p>{stage.text}</p>
        <ul className="change-list">{change.gear.map(g => <li key={g.key}>
          <Picture name={g.en} size={44} slot/>
          <div><a href={sectionLink(false,"compras",g.key.replaceAll(" ","-"))}><b>{g.es}</b> <span className="en">({g.en})</span></a>
            <p>{g.variant ?? kindLabel(g.kind)} · {g.note}</p></div>
          <Mark name={g.es} active={monk.owned.includes(g.key)} compact onClick={() => monk.toggle(g.key)}/>
        </li>)}
        {skills.map(g => <li key={g.en}><Picture name={g.en} size={44}/><div>
          <Entity es={g.es} en={g.en}/><p>{g.note}</p></div>
          <a className="square" aria-label={"Ver " + g.es} href={sectionLink(picked>=41,"gemas",setups(picked>=41,false,picked).find(s=>s.en===g.en)?.id)}><ChevronRight size={16}/></a>
        </li>)}</ul>
        {change.replaces.length > 0 && <p className="small-note">Se sustituye {change.replaces.map(g => g.es + " (" + (g.base ?? g.en) + ")").join(" · ")}.</p>}
        <div className="controls">
          {next ? <button className="quiet" type="button" onClick={() => set(next)}>Siguiente · Nivel {next}<ArrowRight size={16}/></button>
            : <a className="action" href="#monje-mapas-transicion">Probar la palma <ArrowRight size={16}/></a>}
          {picked !== here && <button className="link" onClick={() => set(here)}>Volver a mi etapa</button>}
        </div>
      </section>
      <div className="guide-stack">
        <Rotation build={build} palm={false} level={picked}/>
        <section className="folio folio-pad guide-card"><h2>Pasivas y atributos</h2>
          <p>Reserva los atributos de la siguiente ballesta. Después prioriza velocidad de ataque, daño elemental de ataques y proyectiles. Mejora el frasco de maná en cada acto.</p>
          <p>La ruta de Artista marcial (Martial Artist) reserva Oro para devolver puntos exclusivos de ballesta. Conserva el heraldo y prueba el bastón antes de cambiar.</p>
          <div className="controls"><a className="quiet" href={MONK_LINKS.tree} {...external}>Árbol de campaña · PoB2</a>
            <TextLink href="#monje-mapas-ascendencia">Ascendencia</TextLink></div>
        </section>
        {level <= 65 && <div className="xp-panel"><CampaignXp level={level} area={area}/></div>}
      </div>
    </div>
    <Supplies build={build}/>
  </>;
}

function Result({ verdict }: { verdict: Verdict }) {
  return <div className="test-result" role="status" data-state={verdict.state}>
    <h3>{verdict.title}</h3><p>{verdict.text}</p>
  </div>;
}
function Difference({ before, after }: { before: number | null; after: number | null }) {
  if (!before || !after) return <span className="small-note">—</span>;
  const v = after - before;
  return <span className={v < 0 ? "frost" : v > 0 ? "slower" : "small-note"}>{v > 0 ? "+" : ""}{fmt(v,1)} s</span>;
}
function Transition({ build }: WithBuild) {
  const { level, progress, mark, update } = build;
  const t = progress.transition;
  const verdict = transitionVerdict(t, level);
  const set = (key: keyof typeof t) => (n: number | null) => update(p => ({ ...p, transition: { ...p.transition, [key]: n } }));
  const decide = (decision: EndgameProgress["decision"]) => update(p => ({...p, decision}));
  return <div className="guide-grid">
    <section className="folio folio-pad guide-card">
      <div className="row-head"><h2><Milestone/>De ballesta a palma</h2><small className="glance-meta">{progress.steps.length} / {TRANSITION_STEPS.length}</small></div>
      <p>Prueba el bastón desde nivel 41. Repite con el amuleto al 55. Puedes marcar los pasos a medida que juegas.</p>
      <ol className="trial-steps">{TRANSITION_STEPS.map((step,i) => {
        const done = progress.steps.includes(step.id);
        return <li key={step.id}><button type="button" aria-pressed={done} onClick={() => mark("steps",step.id)}>
          <i>{done ? <Check size={16}/> : i+1}</i><span>{step.text}</span></button></li>;
      })}</ol>
      <div className="controls"><TextLink href={itemLink("staff")}>Buscar bastón</TextLink><TextLink href={itemLink("petals")}>Ver amuleto</TextLink>
        <TextLink href="#monje-mapas-gemas-palm">Preparar gemas</TextLink></div>
      <p className="small-note">{TRANSITION_NOTE}</p>
    </section>
    <section className="folio folio-pad guide-card">
      <h2><Timer/>Tus tiempos</h2>
      <p className="small-note">Introduce segundos en las mismas condiciones. La diferencia indica cuánto tarda de más o de menos la palma.</p>
      <div className="time-grid">
        <span/><b>Tres grupos</b><b>Mismo jefe</b>
        <span><Picture name="Rampart Raptor" size={35} slot/>Ballesta</span>
        <Measure label="Grupos con ballesta" value={t.crossGroups} set={set("crossGroups")}/>
        <Measure label="Jefe con ballesta" value={t.crossBoss} set={set("crossBoss")}/>
        <span><Picture name="Shattering Palm" size={35}/>Palma</span>
        <Measure label="Grupos con palma" value={t.palmGroups} set={set("palmGroups")}/>
        <Measure label="Jefe con palma" value={t.palmBoss} set={set("palmBoss")}/>
        <b>Diferencia</b><Difference before={t.crossGroups} after={t.palmGroups}/><Difference before={t.crossBoss} after={t.palmBoss}/>
      </div>
      <Result verdict={verdict}/>
      <div className="guide-decision">
        <p className="overline">Montaje de Mi build</p>
        <div className="controls">
          <button type="button" className="quiet" aria-pressed={progress.decision==="ballesta"} onClick={() => decide("ballesta")}>Sigo con ballesta</button>
          <button type="button" className="quiet" disabled={level < 41} aria-pressed={build.palm} onClick={() => decide("palma")}>Paso a palma</button>
          {progress.decision && <button className="link" onClick={() => decide(null)}><RotateCcw size={14}/> Quitar elección</button>}
        </div>
        <p className="small-note">La elección cambia la guía y conserva tus marcas. Puedes volver atrás cuando quieras.</p>
      </div>
      {progress.decision && <TextLink href={build.palm ? "#monje-mapas-arbol" : "#monje-guia-campana"}>{build.palm ? "Ver ruta de pasivas" : "Continuar la campaña"}</TextLink>}
    </section>
  </div>;
}

function Fights({ build }: WithBuild) {
  const { level, progress, update } = build;
  const f = progress.field;
  const verdict = fieldVerdict(f);
  const vorana = voranaVerdict(f.magnified, f.vorana);
  const set = <K extends keyof typeof f>(key: K) => (value: typeof f[K]) => update(p => ({ ...p, field: { ...p.field, [key]: value } }));
  const stage = stageForLevel(level);
  return <div className="guide-grid">
    <div className="guide-stack">
      <Rotation build={build} palm/>
      <section className="folio folio-pad guide-card">
        <h2><Compass/>Etapas de mapas</h2>
        <ul className="maps-stages">{ENDGAME_STAGES.map(s => <li key={s.id}><a href={"#monje-mapas-arbol-" + s.level} data-here={s.id===stage.id}>
          <b>{s.level}</b><span>{s.title}<small>{s.goal}</small></span><ChevronRight size={17}/></a></li>)}</ul>
      </section>
    </div>
    <div className="guide-stack">
      <section className="folio folio-pad guide-card">
        <h2><Gauge/>Prueba de campo</h2>
        <p>En un mapa blanco o amarillo, cuenta los saltos en tres grupos. Contra un jefe sin acompañantes, cronometra tres intervalos entre tandas de cristales. Anota la media de cada prueba.</p>
        <div className="field-pair"><Measure label="Saltos por grupo" value={f.jumps} set={set("jumps")} max={50} unit=""/>
          <Measure label="Entre tandas" value={f.waves} set={set("waves")} max={120}/></div>
        <label className="test-check"><input type="checkbox" checked={f.manaEmpty} onChange={e => set("manaEmpty")(e.target.checked)}/>Se vacía el maná</label>
        <Result verdict={verdict}/>
        {verdict.advice.length > 0 && <ul className="test-notes">{verdict.advice.map(a => <li key={a}>{a}</li>)}</ul>}
        <p className="small-note">Orientación estimada de la guía a partir de tus datos. La contribución real de los cristales al daño sigue sin medirse.</p>
        <div className="controls"><TextLink href="#monje-mapas-compras">Ver prioridades</TextLink><TextLink href="#monje-guia-consejo">Revisar mi caso</TextLink></div>
        <details><summary>Cómo se generan los cristales</summary>
          <p>Los críticos de Palma fragmentadora (Shattering Palm) contra raros y únicos acumulan pétalos. Con diez pétalos salen cinco cristales. Los críticos del propio Cénit de medianoche (Midnight Zenith) no generan pétalos.</p>
          <p>Para los cristales cuentan las asistencias del Cénit y los modificadores globales. <a href={ENDGAME_LINKS.zenith} {...external}>Ficha de PoE2DB</a></p>
        </details>
      </section>
      <section className="folio folio-pad guide-card">
        <h2>El mismo jefe hasta el 50 %</h2>
        <p>Desde nivel 65, compara Área magnificada II (Magnified Area II) con Asedio de Vorana (Vorana's Siege). Comprueba si el objetivo sigue aislado cuando salen los cristales.</p>
        <div className="field-pair"><Measure label="Área magnificada II" value={f.magnified} set={set("magnified")}/>
          <Measure label="Asedio de Vorana" value={f.vorana} set={set("vorana")}/></div>
        {vorana && <p className="frost" role="status">{vorana}</p>}
      </section>
    </div>
  </div>;
}

type Symptom = "groups" | "boss" | "move" | "defense";
const symptoms = [["groups","Limpieza"],["boss","Jefes"],["move","Movilidad"],["defense","Defensas"]] as const;
type Hint = { title: string; why: string; check: string; href: string; link: string; icon: string };
function suggest(build: Journey, symptom: Symptom): Hint {
  const { palm, level, progress, missing, sheet } = build;
  const f = progress.field;
  const matching = level === sheet?.level;
  const gear = (slot: string) => sectionLink(palm,"equipo",slot);
  const gems = (skill: string) => sectionLink(palm,"gemas",skill);
  if (symptom === "defense") {
    if (matching && missing.length) return {
      title: "Revisa los anillos",
      why: "En la ficha faltan " + missing.map(g => fmt(g.missing) + " % de " + g.label.toLowerCase()).join(" y ") + " para alcanzar el 75 % elemental.",
      check: "Cambia solo una pieza y vuelve a comprobar las tres resistencias en la misma zona.", href:gear("ring-1"), link:"Comparar anillos", icon:"Ring",
    };
    return { title:"Compara el torso en la ficha", why: matching ? "Revisa la vida, el escudo y las resistencias que figuran en tu exportación. Los datos ausentes no cuentan como cero."
      : "Para detectar huecos de resistencia hace falta una ficha del nivel que estás viendo.",
      check:"Anota vida y escudo sin beneficios temporales. Antes de reemplazar el torso, vuelve a comprobar los atributos que piden las gemas.",
      href:gear("body-armour"), link:"Ver torso", icon:palm ? "Body Armour" : "The Wanderer" };
  }
  if (!palm) {
    if (symptom === "move") return { title:"Comprueba tu velocidad al moverte", why:"La guía prioriza Paso de siete leguas (Seven-League Step) o las botas más rápidas que puedas llevar.",
      check:"Recorre el mismo tramo con las dos piezas y revisa que puedes disparar sin parar entre grupos.", href:gear("boots"), link:"Comparar botas", icon:"Seven-League Step" };
    if (symptom === "boss") return { title:level >= 22 ? "Marca antes de congelar" : "Separa escarcha y detonación",
      why:level>=22 ? "Desde el nivel 22, lanza Señal congelante (Freezing Mark) antes de congelar. Espera al final del beneficio para repetir." :
        "Usa Saetas de escarcha permanente (Permafrost Bolts) hasta congelar. Cambia a Saetas de fragmentación (Fragmentation Rounds) para rematar.",
      check:"Repite el mismo jefe con esa secuencia. Si apenas congelas, revisa el nivel y los enlaces de la munición de escarcha.",
      href:gems(level>=22 ? "mark" : "rounds"), link:"Revisar gemas", icon:level>=22 ? "Freezing Mark" : "Fragmentation Rounds" };
    const bow = build.plan.now.find(g => g.base);
    if (bow) return { title:"Revisa la base de tu ballesta", why:bow.es + " (" + bow.en + "). " + bow.note,
      check:"La pieza está sin marcar. Comprueba el alijo y prueba un grupo normal antes de comprar otra.", href:gear("weapon-1"), link:"Comparar ballesta", icon:bow.en };
    return { title:level >= 10 ? "Comprueba el heraldo" : "Revisa las saetas de escarcha", why:level >= 10 ?
      "Heraldo de hielo (Herald of Ice) necesita 30 de espíritu. Comprueba que se activa y que los enemigos mueren congelados." :
      "Revisa el nivel de Saetas de escarcha permanente (Permafrost Bolts) y sus asistencias antes de gastar más.",
      check:"Prueba tres grupos sin cambiar de arma. Observa si puedes avanzar sin tener que volver a rematar.", href:gems(level>=10 ? "ice" : "freeze"),
      link:"Ver enlaces", icon:level>=10 ? "Herald of Ice" : "Permafrost Bolts" };
  }
  if (f.manaEmpty) return { title:"Repite la prueba sin una asistencia", why:"Marcaste que se vacía el maná. Quita temporalmente Combate cercano II (Close Combat II) de la palma y conserva la velocidad.",
    check:"Mira el coste por uso y repite tres grupos. Vuelve a poner la asistencia si el cambio no resuelve la pausa.", href:gems("palm"), link:"Ver enlaces de la palma", icon:"Close Combat II" };
  if (symptom === "move") return { title:"Separa velocidad de movimiento y salto",
    why:"Compara primero tus botas. Después revisa Ataques rápidos II (Rapid Attacks II) en Palma fragmentadora (Shattering Palm).",
    check:"Usa el mismo tramo entre grupos. Cambia solo una cosa cada vez para distinguir el movimiento de la velocidad de ataque.", href:gear("boots"), link:"Ver alternativas", icon:"Boots" };
  if (level < 55) return { title:"Mantén la prueba reversible", why:transitionVerdict(progress.transition,level).text,
    check:"Guarda tiempos de los mismos tres grupos y del mismo jefe antes de reasignar pasivas.", href:"#monje-mapas-transicion", link:"Comparar tiempos", icon:"Shattering Palm" };
  if (symptom === "groups" && f.jumps && f.jumps >= 3) return { title:"Comprueba el daño por impacto",
    why:"Anotaste " + fmt(f.jumps,1) + " saltos por grupo. A partir de tres, la guía propone revisar primero el bastón.",
    check:"Compara daño físico y crítico mostrados en el arma. Repite la prueba en tres grupos parecidos.", href:gear("weapon-1"), link:"Comparar bastones", icon:"Sinister Quarterstaff" };
  if (symptom === "boss" && f.waves && f.waves > 8) return { title:"Revisa el crítico y el amuleto",
    why:"Anotaste " + fmt(f.waves,1) + " s entre tandas. La guía estima que con más de 8 s conviene revisar bastón, guantes y Pétalos del anochecer (Eventide Petals).",
    check:"Cronometra tres intervalos sin cambiar de jefe. Prueba antes la pieza que ya tengas en el alijo.", href:gear("amulet"), link:"Comparar amuleto", icon:"Eventide Petals" };
  if (symptom === "boss" && level>=65 && !build.detected("ailith") && !progress.buys.includes("ailith")) return {
    title:"Comprueba cómo generas las cargas", why:"Campanas de Ailith (Ailith's Chimes) da una carga al gastar combo. La guía no tiene constancia de que la lleves.",
    check:"Revisa el enlace en Campana de tempestad (Tempest Bell) y mira las cargas al gastar cuatro de combo.", href:gems("bell"), link:"Revisar campana", icon:"Ailith's Chimes" };
  return { title:symptom==="groups" ? "Cuenta los saltos por grupo" : "Cronometra tres tandas de cristales",
    why:symptom==="groups" ? "El criterio orientativo de la guía son dos saltos o menos. La distancia entre grupos también afecta al tiempo total." :
      "El intervalo entre tandas ayuda a comparar dos configuraciones de crítico. El daño de los cristales sigue sin medirse.",
    check:"Anota la media en la prueba de campo y cambia una sola pieza. Vuelve a medir en las mismas condiciones.", href:"#monje-mapas-jefes", link:"Registrar prueba", icon:symptom==="groups" ? "Shattering Palm" : "Midnight Zenith" };
}
function Advice({ build }: WithBuild) {
  const [symptom,set] = useState<Symptom>(build.boss ? "boss" : "groups");
  const hint = suggest(build,symptom);
  const { sheet, level, palm, progress } = build;
  return <div className="guide-grid">
    <section className="folio folio-pad guide-card symptom-panel">
      <h2><CircleHelp/>¿Qué te cuesta?</h2>
      <Choice name="Problema en combate" value={symptom} options={symptoms} onChange={s => { set(s); build.setBoss(s==="boss"); }}/>
      <div className="hint-result" aria-live="polite">
        <Picture name={hint.icon} size={65} slot/>
        <div><p className="overline">Primera comprobación</p><h2>{hint.title}</h2></div>
        <p>{hint.why}</p>
        <div className="hint-check"><h3>Cómo comprobarlo</h3><p>{hint.check}</p></div>
        <a className="action" href={hint.href}>{hint.link}<ArrowRight size={16}/></a>
      </div>
    </section>
    <section className="folio folio-pad guide-card">
      <h2>Qué tiene en cuenta la guía</h2>
      <p>Nivel {level} · {palm ? "Palma fragmentadora (Shattering Palm)" : "Ballesta de campaña"}</p>
      {sheet ? <>
        <SheetStats build={build}/>
        {sheet.level !== level && <p className="warning-note">La ficha es de nivel {sheet.level}. Sus resistencias quedan fuera del consejo para el nivel {level}.</p>}
      </> : <p className="small-note">Puedes importar una ficha de PoB2 para comparar las resistencias y el equipo. Las marcas del alijo solo indican qué has señalado como disponible.</p>}
      <button type="button" className="quiet" onClick={() => build.showProfile(true)}>{sheet ? "Revisar ficha" : "Importar PoB2"}</button>
      {palm && <div className="field-summary"><h3>Tus últimas anotaciones</h3>
        <p>Saltos por grupo · {progress.field.jumps ? fmt(progress.field.jumps,1) : "Sin anotar"}</p>
        <p>Entre tandas · {progress.field.waves ? fmt(progress.field.waves,1) + " s" : "Sin anotar"}</p>
        <TextLink href="#monje-mapas-jefes">Actualizar la prueba</TextLink></div>}
      <p className="small-note">Consejo orientativo de la guía. Solo el juego puede confirmar si el cambio mejora tu resultado.</p>
    </section>
  </div>;
}
const sections = [
  ["monje-guia-campana","Campaña"],["monje-mapas-transicion","Transición"],
  ["monje-mapas-jefes","Mapas y jefes"],["monje-guia-consejo","Consejo"],
] as const;
export default function MonkEndgame({ build, hash }: WithBuild & { hash: string }) {
  const { level, palm, progress } = build;
  const active = sections.findIndex(([id]) => hash === id || hash.startsWith(id + "-"));
  const part = active >= 0 ? active : palm ? 2 : hash === "monje-mapas" || level >= 41 && !progress.decision ? 1 : 0;
  return <div className="guide-room">
    <PageHead title={sections[part][1]} eyebrow={"Guía · Nivel " + level}>
      <nav className="guide-nav" aria-label="Capítulos de la guía">{sections.map(([key,title],i) =>
        <a key={key} href={"#" + key} aria-current={i === part ? "page" : undefined}>{title}</a>)}</nav>
    </PageHead>
    {part===0 ? <Campaign key={hash+level} build={build} hash={hash}/> : part===1 ? <Transition build={build}/> :
      part===2 ? <Fights build={build}/> : <Advice build={build}/>}
    <div className="source-row"><BookOpen size={16}/>Fuentes de la guía
      <a href={ENDGAME_LINKS.notes} {...external}>Notas oficiales 1.0</a><a href={MONK_LINKS.guide} {...external}>Campaña de Redviles</a>
      <a href={MONK_LINKS.video} {...external}>Vídeo de campaña</a><a href={ENDGAME_LINKS.palm} {...external}>Palma en PoE2DB</a>
      <a href={ENDGAME_LINKS.petals} {...external}>Amuleto en PoE2DB</a>
    </div>
  </div>;
}
