/** Monk after the campaign: reversible switch test, tree by stages, gear, purchases,
 * gems and fights. Loaded on demand from the monk view; nothing here reads the game. */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, ExternalLink, Minus, Plus, RotateCcw } from "lucide-react";
import type { Dashboard } from "../../types";
import type { MonkProgress } from "../../route";
import { findItem, isCurrent, stale, tradeUrl } from "../../market";
import type { Sheet } from "../../monkProfile";
import { useStored } from "../../store";
import {
  ASCENDANCY, ASCENDANCY_NOTE, BUDGETS, CI_CRITERIA, CI_NOTE, ENDGAME_LINKS, ENDGAME_STAGES, GEAR_SLOTS, LINEAGE_ADVICE, MAX_BUTTONS,
  OBSERVED, ROTATIONS, SECTIONS, SKILL_SETUPS, SPIRIT_NOTE, SUPPORTS, TRANSITION_NOTE, TRANSITION_STEPS,
  fieldVerdict, activeSupports, gemIssues, limitQuery, nextPurchase, normalizeProgress, pointsAtLevel, proofLabel, purchasesFor, routeOrder, routeProgress,
  stageForLevel, toggle, transitionVerdict, voranaVerdict,
  type EndgameProgress, type MonkTreeData, type Proof, type Purchase, type StageId, type Verdict,
} from "../../monkEndgame";
import { Hover, useTooltipCards } from "../shared/ItemTooltip";
import { Coin } from "../shared/MarketUI";
import { ago, fmtDate, onArrows } from "../shared/ui";
import "./monkEndgame.css";

import MonkTreeCanvas, { MonkAscendancyCanvas } from "./MonkTree";

const external = { target: "_blank", rel: "noreferrer" };
const LOCAL_ICONS = new Set(["Eventide Petals", "Shattering Palm", "Tempest Bell", "Herald of Ice", "Rapid Attacks II", "Magnified Area II",
  "Elemental Armament II", "Close Combat II", "Elemental Focus", "Freeze", "Ice Bite II", "Uncut Skill Gem"]);
const localIcon = (en: string) => "./monk/" + en.replaceAll("'", "").replaceAll(" ", "_") + ".webp";

/* ------------------------------------------------------------ data access */

let treeCache: MonkTreeData | null = null;
let treeRequest: Promise<MonkTreeData> | null = null;
function loadMonkTree() {
  treeRequest ??= fetch("./data/monk-tree-1.0.json", { cache: "no-cache" })
    .then(r => r.ok ? r.json() as Promise<MonkTreeData> : Promise.reject(new Error("HTTP " + r.status)))
    .then(data => (treeCache = data))
    .catch(e => { treeRequest = null; throw e; });
  return treeRequest;
}
function useMonkTree() {
  const [tree, setTree] = useState<MonkTreeData | null>(treeCache);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    loadMonkTree().then(t => { if (alive) setTree(t); }).catch(e => { if (alive) setError(e instanceof Error ? e.message : "Error"); });
    return () => { alive = false; };
  }, []);
  return { tree, error };
}

/** Manual progress, kept only in this browser (the local panel does not accept this key yet). */
export function useEndgameProgress() {
  const [raw, setRaw] = useStored<unknown>("monk-endgame", null);
  const progress = useMemo(() => normalizeProgress(raw), [raw]);
  const update = useCallback((change: (p: EndgameProgress) => EndgameProgress) =>
    setRaw((previous: unknown) => change(normalizeProgress(previous))), [setRaw]);
  return [progress, update] as const;
}
type Update = ReturnType<typeof useEndgameProgress>[1];

/** Spanish name from the PoE2DB cards when the build has it, the official English one otherwise. */
function useNames() {
  const cards = useTooltipCards();
  return useCallback((en: string, es?: string) => es ?? cards[en.toLowerCase()]?.nameEs ?? null, [cards]);
}

/* --------------------------------------------------------------- pieces */

function Tag({ proof }: { proof: Proof }) {
  return <span className="eg-proof" data-proof={proof}>{proofLabel[proof]}</span>;
}

function Name({ en, es }: { en: string; es?: string | null }) {
  return <Hover en={en}>{es ? <><b>{es}</b> <span className="en">({en})</span></> : <b>{en}</b>}</Hover>;
}

function GemIcon({ en }: { en: string }) {
  const cards = useTooltipCards();
  const src = LOCAL_ICONS.has(en) ? localIcon(en) : cards[en.toLowerCase()]?.iconUrl;
  return <span className="eg-icon" aria-hidden="true">{src ? <img src={src} alt="" loading="lazy" decoding="async"/> : en.slice(0, 1)}</span>;
}

function NumberField({ label, value, set, max = 3600, unit = "s" }: { label: string; value: number | null; set: (n: number | null) => void; max?: number; unit?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <label className="eg-field"><span>{label}</span>
    <span className="eg-input"><input type="number" inputMode="decimal" min={0} max={max} step="0.1" value={draft ?? value ?? ""} placeholder="—"
      onFocus={e => e.target.select()} onBlur={() => setDraft(null)}
      onChange={e => {
        setDraft(e.target.value);
        const n = Number(e.target.value.replace(",", "."));
        set(e.target.value === "" || !Number.isFinite(n) || n <= 0 ? null : Math.min(max, n));
      }}/>{unit && <i>{unit}</i>}</span>
  </label>;
}

function VerdictBox({ verdict, children }: { verdict: Verdict; children?: ReactNode }) {
  return <div className="eg-verdict" data-state={verdict.state} role="status" aria-live="polite">
    <strong>{verdict.title}</strong><p>{verdict.text}</p>{children}
  </div>;
}

function Section({ id, title, kicker, children, aside }: { id: string; title: string; kicker?: string; children: ReactNode; aside?: ReactNode }) {
  return <section id={id} className="mk-card eg-section" aria-labelledby={id + "-t"}>
    <div className="mk-bar"><div>{kicker && <small>{kicker}</small>}<h2 id={id + "-t"}>{title}</h2></div>{aside}</div>
    {children}
  </section>;
}

/** Mounts its children only once the box is near the screen (or the player asks). */
function WhenVisible({ children, label, height }: { children: ReactNode; label: string; height: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (show || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) setShow(true); }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [show]);
  return <div ref={box} className="eg-lazy" style={{ minHeight: height }}>
    {show ? <Suspense fallback={<p className="eg-tree-msg" role="status">Cargando…</p>}>{children}</Suspense>
      : <button type="button" className="btn ghost" onClick={() => setShow(true)}>{label}</button>}
  </div>;
}

/* ------------------------------------------------------------------ view */

type Props = { data: Dashboard; monk: MonkProgress };

export function usePalm(level: number) {
  const [progress] = useEndgameProgress();
  return level >= 41 && progress.decision === "palma";
}

export function PalmShopping({ monk, data }: Props) {
  const [progress, update] = useEndgameProgress();
  return <div className="mk eg">
    <Purchases data={data} level={monk.level} progress={progress} update={update}/>
    <a href="?vista=monje#monje-equipo">Consultar el equipo de campaña</a>
  </div>;
}

export function PalmHome({ monk }: Pick<Props, "monk">) {
  const [progress, update] = useEndgameProgress();
  const { tree } = useMonkTree();
  return <div className="mk eg">
    <Summary level={monk.level} setLevel={monk.setLevel} progress={progress} tree={tree}/>
    <nav className="guide-links" aria-label="Ajustar la palma">
      <a href="#monje-mapas-gemas">Gemas</a><a href="#monje-mapas-equipo">Equipo</a>
      <a href="#monje-mapas-transicion">Revisar transición</a>
    </nav>
    <Fights progress={progress} update={update}/>
  </div>;
}

export function MapBrief({ level }: { level: number }) {
  const [progress] = useEndgameProgress();
  const maps = progress.decision === "palma" && level >= 41;
  const budget = BUDGETS.find(b => b.id === progress.budget) ?? BUDGETS[1];
  const buy = nextPurchase(budget.div, level, progress.buys);
  const title = maps ? stageForLevel(level).title : level < 41 ? "Prepara el cambio de arma" : level < 55 ? "Prueba la palma sin perder tu ballesta" : "Compara la palma con tu ballesta";
  return <section className="next-action">
    <div><small>{maps ? "Ruta de mapas" : "Siguiente objetivo"}</small><h2>{title}</h2>
      <p>{maps ? stageForLevel(level).goal : level < 41 ? "Mantén la ballesta hasta el nivel 41. Revisa las mejoras de tu etapa." : level < 55
        ? "Usa un bastón en el segundo juego de armas. Al nivel 55 prueba Pétalos del anochecer (Eventide Petals) antes de reasignar puntos."
        : "Mide el mismo grupo y el mismo jefe con ambas armas. Conserva el equipo de campaña hasta decidir."}</p>
    </div>
    <a href={maps ? "#monje-mapas-arbol" : level < 41 ? "#monje-gemas" : "#monje-mapas-transicion"}>
      <small>{maps ? progress.points + " puntos marcados" : "Guía práctica"}</small>
      <strong>{maps ? "Continuar el árbol" : level < 41 ? "Revisar gemas" : "Probar la transición"} <ArrowRight size={16}/></strong></a>
    <a href={level < 41 ? "?vista=comercio#comprar" : "#monje-mapas-compras"}>
      <small>{level < 41 ? "Equipo de campaña" : "Próxima compra · " + budget.label}</small>
      <strong>{level < 41 ? "Ver las compras" : buy?.es ?? "Revisar equipo"} <ArrowRight size={16}/></strong></a>
  </section>;
}

export default function MonkEndgame({ data, monk, hash }: Props & {hash: string}) {
  const [progress, update] = useEndgameProgress();
  const { tree, error } = useMonkTree();
  const level = monk.level;
  const section = hash.startsWith("monje-mapas-compra-") ? "monje-mapas-compras"
    : SECTIONS.find(s=>s.id===hash)?.id ?? (progress.decision==="palma" ? "monje-mapas-arbol" : "monje-mapas-transicion");
  return <div className="mk eg">
    <Summary level={level} setLevel={monk.setLevel} progress={progress} tree={tree}/>
    <div className="arm-pages">
      <nav className="eg-jump" aria-label="Secciones de palma y mapas">
        {SECTIONS.map((s,i) => <a key={s.id} aria-current={section===s.id?"location":undefined} href={"?vista=monje#" + s.id}><b>0{i+1}</b>{s.label}</a>)}
      </nav>
      <div className="arm-page">
        {section==="monje-mapas-transicion" && <Transition progress={progress} update={update} level={level}/>}
        {section==="monje-mapas-arbol" && <TreeSection live={monk.live} tree={tree} error={error} level={level} progress={progress} update={update}/>}
        {section==="monje-mapas-equipo" && <GearSection level={level} progress={progress} update={update}/>}
        {section==="monje-mapas-compras" && <Purchases data={data} level={level} progress={progress} update={update}/>}
        {section==="monje-mapas-gemas" && <Gems level={level}/>}
        {section==="monje-mapas-jefes" && <Fights progress={progress} update={update}/>}
      </div>
    </div>
    <footer className="eg-sources">
      Fuentes · <a {...external} href={ENDGAME_LINKS.notes}>Notas oficiales 1.0</a>, <a {...external} href={ENDGAME_LINKS.tree}>árbol oficial de GGG (1.0.0)</a>, PoE2DB y la clasificación pública del 17 dic (agregados anónimos).
      Sin cifras de DPS: el Path of Building disponible usa datos de gemas anteriores a 1.0. El progreso se marca a mano y se guarda solo en este navegador.
    </footer>
  </div>;
}

/* --------------------------------------------------------------- summary */

function Summary({ level, setLevel, progress, tree }: { level: number; setLevel: (n: number) => void; progress: EndgameProgress; tree: MonkTreeData | null }) {
  const stage = stageForLevel(level);
  const budget = BUDGETS.find(b => b.id === progress.budget) ?? BUDGETS[1];
  const buy = nextPurchase(budget.div, level, progress.buys);
  const route = tree ? routeProgress(tree, progress.points, 3) : null;
  const points = pointsAtLevel(level);
  const decided = progress.decision;
  const transition = transitionVerdict(progress.transition, level);
  return <section className="mk-card eg-now" aria-label="Resumen de palma y mapas">
    <div className="mk-bar">
      <div><small>Artista marcial · Palma fragmentadora y Pétalos del anochecer</small><h2>Palma y mapas</h2></div>
      <div className="stepper mk-stepper eg-level">
        <button type="button" className="icon-btn" aria-label="Bajar un nivel" disabled={level <= 1} onClick={() => setLevel(level - 1)}><Minus size={15}/></button>
        <span aria-live="polite">Nivel <b>{level}</b></span>
        <button type="button" className="icon-btn" aria-label="Subir un nivel" disabled={level >= 100} onClick={() => setLevel(level + 1)}><Plus size={15}/></button>
      </div>
    </div>
    <div className="eg-tiles">
      <a className="eg-tile" href="?vista=monje#monje-mapas-transicion">
        <small>Decisión</small>
        <b>{decided === "palma" ? "Juegas con palma" : decided === "ballesta" ? "Sigues con ballesta" : level < 41 ? "Palma desde nivel 41" : "Prueba pendiente"}</b>
        <span>{decided ? "Puedes repetir la prueba cuando quieras." : transition.state === "missing" ? "Prueba reversible en el segundo juego de armas." : transition.title}</span>
      </a>
      <a className="eg-tile" href="?vista=monje#monje-mapas-arbol">
        <small>Árbol · etapa {stage.level}</small>
        <b>{route ? route.done + " de " + route.total + " puntos" : stage.title}</b>
        <span>{route && route.next.length ? "Siguiente: " + route.next.map(id => tree!.info[id]?.[1] ?? id).join(" · ")
          : points ? "A tu nivel: unos " + points + " puntos." : stage.goal}</span>
      </a>
      <a className="eg-tile" href={"?vista=monje#" + (buy ? "monje-mapas-compra-" + buy.id : "monje-mapas-compras")}>
        <small>Próxima compra · {budget.label}</small>
        <b>{buy ? buy.es : "Nada pendiente"}</b>
        <span>{buy ? buy.slot + (buy.where === "exchange" ? " · Mercado de divisas" : " · trade2") : "Sube el presupuesto o revisa lo marcado."}</span>
      </a>
    </div>
  </section>;
}

/* ------------------------------------------------------------ transition */

function Transition({ progress, update, level }: { progress: EndgameProgress; update: Update; level: number }) {
  const t = progress.transition;
  const verdict = transitionVerdict(t, level);
  const set = (key: keyof EndgameProgress["transition"]) => (n: number | null) => update(p => ({ ...p, transition: { ...p.transition, [key]: n } }));
  return <Section id="monje-mapas-transicion" kicker="Prueba reversible" title="De ballesta a palma">
    <p>{TRANSITION_NOTE}</p>
    {level < 41 && <p className="notice">Palma fragmentadora pide nivel 41 y bastón. Hasta entonces, sigue la campaña.</p>}
    <ol className="eg-checks">
      {TRANSITION_STEPS.map((step, i) => {
        const done = progress.steps.includes(step.id);
        return <li key={step.id}><button type="button" aria-pressed={done} onClick={() => update(p => ({ ...p, steps: toggle(p.steps, step.id) }))}>
          <i>{done ? <Check size={13}/> : i + 1}</i><span>{step.text}</span></button></li>;
      })}
    </ol>
    <div className="eg-compare">
      <fieldset><legend>Tres grupos</legend>
        <NumberField label="Ballesta" value={t.crossGroups} set={set("crossGroups")}/>
        <NumberField label="Palma" value={t.palmGroups} set={set("palmGroups")}/>
      </fieldset>
      <fieldset><legend>Mismo jefe</legend>
        <NumberField label="Ballesta" value={t.crossBoss} set={set("crossBoss")}/>
        <NumberField label="Palma" value={t.palmBoss} set={set("palmBoss")}/>
      </fieldset>
    </div>
    <VerdictBox verdict={verdict}>
      <div className="eg-decide" role="group" aria-label="Tu decisión" data-arrows onKeyDown={onArrows}>
        <button type="button" className="btn" aria-pressed={progress.decision === "palma"} onClick={() => update(p => ({ ...p, decision: "palma" }))}>Paso a palma</button>
        <button type="button" className="btn ghost" aria-pressed={progress.decision === "ballesta"} onClick={() => update(p => ({ ...p, decision: "ballesta" }))}>Sigo con ballesta</button>
        {(progress.decision || progress.steps.length > 0 || verdict.state !== "missing") && <button type="button" className="link" onClick={() =>
          update(p => ({ ...p, decision: null, steps: [], transition: { crossGroups: null, palmGroups: null, crossBoss: null, palmBoss: null } }))}>
          <RotateCcw size={14}/>Empezar de nuevo</button>}
      </div>
    </VerdictBox>
    <p className="small">El crítico de la palma en 1.0 ronda el 42–51 % con equipo bueno (estimado). La sensación de antes de 1.0, con 100 % de crítico, no vuelve entera.</p>
  </Section>;
}

/* ------------------------------------------------------------------- tree */

function TreeSection({ live, tree, error, level, progress, update }: { live?: Sheet; tree: MonkTreeData | null; error: string; level: number; progress: EndgameProgress; update: Update }) {
  const name = useNames();
  const [picked, setPicked] = useState<StageId | null>(null);
  const [manual] = useStored<Sheet|null>("monk-sheet-v1",null);
  const sheet = live ?? manual;
  const [mode, setMode] = useState<"stage" | "mine" | "pob">("stage");
  const stageId = picked ?? stageForLevel(level).id;
  const index = ENDGAME_STAGES.findIndex(s => s.id === stageId);
  const guide = ENDGAME_STAGES[index];
  const why = useMemo(() => Object.fromEntries(ENDGAME_STAGES.flatMap(s => s.notables.map(([id, , text]) => [id, text]))), []);
  const labels = useMemo(() => Object.fromEntries(ENDGAME_STAGES.flatMap(s => s.notables.map(([id, en]) => [id, name(en) ?? en]))), [name]);

  const view = useMemo(() => {
    if (!tree) return null;
    const stage = tree.stages[index];
    const before = tree.stages.slice(0, index).flatMap(s => s.nodes);
    const after = tree.stages.slice(index + 1).flatMap(s => s.nodes);
    if (mode === "pob" && sheet?.nodes?.length) {
      const owned = new Set(sheet.nodes);
      const target = [...before,...stage.nodes];
      return {allocated:target, fresh:target.filter(id=>!owned.has(id)), planned:after,
        legend:["Falta en PoB2","Coincide","Más adelante"] as [string,string,string]};
    }
    if (mode === "stage") return { allocated: [...before, ...stage.nodes], fresh: stage.nodes, planned: after,
      legend: ["Esta etapa", "Etapas anteriores", "Más adelante"] as [string, string, string] };
    const route = routeProgress(tree, progress.points);
    return { allocated: [...route.order.slice(0, route.done), ...route.next], fresh: route.next, planned: route.order.slice(route.done + route.next.length),
      legend: ["Siguientes 5", "Asignado", "Pendiente"] as [string, string, string] };
  }, [tree, index, mode, progress.points, sheet]);

  const stage = tree?.stages[index];
  const start = stage ? stage.points - stage.nodes.length : 0;
  const setPoints = (n: number) => update(p => ({ ...p, points: n }));
  // Keep the next point in sight inside the list, without moving the page.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const box = list.current, row = box?.querySelector<HTMLElement>("[data-next=true]");
    if (!box || !row) return;
    const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top > box.clientHeight - 40) box.scrollTop += top - 48;
  }, [stageId, progress.points, tree]);

  return <Section id="monje-mapas-arbol" kicker="Árbol de pasivas 1.0" title="Árbol por etapas" aside={<Tag proof="confirmado"/>}>
    <p>Ruta validada punto a punto contra la exportación oficial de GGG: cada punto conecta con uno ya asignado desde el inicio del Monje.
      Presupuesto con 24 puntos de misión tras la campaña; los 16 del nivel 55 son una estimación.</p>
    <div className="mk-steps eg-stages" role="group" aria-label="Etapa del árbol" data-arrows onKeyDown={onArrows}>
      {ENDGAME_STAGES.map(s => <button key={s.id} type="button" aria-pressed={s.id === stageId} data-here={s.id === stageForLevel(level).id}
        data-past={s.level <= level} onClick={() => setPicked(s.id === stageForLevel(level).id ? null : s.id)}>
        <b>{s.level}</b><span>{s.short}</span></button>)}
    </div>
    <div className="eg-stage-head">
      <div><h3>{guide.title}</h3><p>{guide.goal}</p></div>
      {stage && <p className="eg-points"><b>{stage.points}</b> de {stage.budget} puntos<br/><span>+{stage.nodes.length} en esta etapa · {stage.budget - stage.points} libres para atributos</span></p>}
    </div>

    <div className="eg-tree">
      <div className="eg-tree-main">
        <div className="mk-toggle" role="group" aria-label="Qué mostrar en el árbol" data-arrows onKeyDown={onArrows}>
          <button type="button" aria-pressed={mode === "stage"} onClick={() => setMode("stage")}>Etapa</button>
          <button type="button" aria-pressed={mode === "mine"} onClick={() => setMode("mine")}>Mi progreso</button>
          {!!sheet?.nodes?.length && <button type="button" aria-pressed={mode==="pob"} onClick={()=>setMode("pob")}>Comparar PoB2</button>}
        </div>
        {mode==="pob" && view && tree && <p className="notice">Coinciden {view.allocated.length-view.fresh.length} de {view.allocated.length} puntos de la ruta. {view.fresh.length
          ? "Primeras diferencias en orden de guía · "+view.fresh.slice(0,5).map(id=>labels[id]??tree.info[id]?.[1]??id).join(" · ")
          : "Tienes toda la ruta de esta etapa."} Las marcas manuales se mantienen aparte.</p>}
        {error ? <p className="eg-tree-msg" role="alert">No se pudo cargar la ruta del Monje ({error}).</p>
          : tree && view ? <WhenVisible label="Mostrar el árbol" height={420}>
            <MonkTreeCanvas key={mode + stageId} monk={tree} {...view} labels={labels} why={why}
              ariaLabel={"Árbol de pasivas 1.0 con la ruta del Monje hasta la etapa " + guide.level + ". La lista describe cada punto."}/>
          </WhenVisible> : <p className="eg-tree-msg" role="status">Cargando la ruta…</p>}
      </div>
      <aside className="eg-order" aria-label={"Orden de los puntos de la etapa " + guide.level}>
        <div className="eg-order-head">
          <p><b>{progress.points}</b> de {tree ? routeOrder(tree).length : "…"} puntos marcados</p>
          <div className="eg-order-tools">
            <button type="button" className="icon-btn" aria-label="Desmarcar el último punto" disabled={progress.points <= 0} onClick={() => setPoints(progress.points - 1)}><Minus size={14}/></button>
            <button type="button" className="icon-btn" aria-label="Marcar el siguiente punto" disabled={!tree || progress.points >= routeOrder(tree).length} onClick={() => setPoints(progress.points + 1)}><Plus size={14}/></button>
            {stage && <button type="button" className="link" onClick={() => setPoints(stage.points)}>Etapa completa</button>}
          </div>
        </div>
        <p className="small">Pulsa un punto para marcar todo hasta él. No se lee tu personaje.</p>
        <ol ref={list} className="eg-order-list" start={start + 1}>
          {stage?.nodes.map((id, i) => {
            const n = start + i + 1;
            const [kind, en, stats] = tree!.info[id] ?? [0, id, []];
            const notable = kind === 1 || kind === 2;
            const es = notable ? name(en) : null;
            return <li key={id} data-done={n <= progress.points} data-next={n === progress.points + 1} data-notable={notable}>
              <button type="button" onClick={() => setPoints(n === progress.points ? n - 1 : n)} aria-label={"Marcar hasta el punto " + n + ": " + en}>
                <i>{n}</i>
                <span>{notable ? <Name en={en} es={es}/> : en}
                  {notable && why[id] ? <small>{why[id]}</small> : <small className="en">{stats.join(" · ")}</small>}</span>
              </button>
            </li>;
          })}
        </ol>
      </aside>
    </div>

    <div className="eg-subgrid">
      <div className="eg-asc">
        <h3>Ascendencia · Artista marcial (Martial Artist)</h3>
        <p>{ASCENDANCY_NOTE}</p>
        <ol className="eg-asc-list">
          {ASCENDANCY.map((a, i) => {
            const taken = progress.ascendancy >= (i + 1) * 2;
            return <li key={a.id} data-done={taken}>
              <button type="button" aria-pressed={taken} onClick={() => update(p => ({ ...p, ascendancy: taken && p.ascendancy === (i + 1) * 2 ? i * 2 : (i + 1) * 2 }))}
                aria-label={(taken ? "Quitar la marca de " : "Marcar ") + a.es}>
                <i>{taken ? <Check size={13}/> : (i + 1) * 2}</i>
                <span><Name en={a.en} es={a.es}/><small>{a.what}</small><small className="en">Nodos {a.via} → {a.id}</small></span>
              </button>
            </li>;
          })}
        </ol>
        {tree && <WhenVisible label="Mostrar la ascendencia" height={220}>
          <MonkAscendancyCanvas monk={tree} taken={progress.ascendancy} labels={Object.fromEntries(ASCENDANCY.map(a => [a.id, a.es]))}/>
        </WhenVisible>}
      </div>
      <div className="eg-ci">
        <h3>Inoculación al caos (Chaos Inoculation) <Tag proof="estimado"/></h3>
        <p>{CI_NOTE}</p>
        <ul className="eg-checks plain">
          {CI_CRITERIA.map((c, i) => <li key={i}><button type="button" aria-pressed={progress.ci[i]}
            onClick={() => update(p => ({ ...p, ci: p.ci.map((v, j) => j === i ? !v : v) }))}>
            <i>{progress.ci[i] && <Check size={13}/>}</i><span>{c}</span></button></li>)}
        </ul>
        <p className={progress.ci.every(Boolean) ? "eg-ok" : "small"}>
          {progress.ci.every(Boolean)
            ? "Cumples las tres: añade " + (tree ? tree.chaosInoculation.nodes.join(" → ") : "61403 → 56349") + " desde la etapa 80."
            : "Sigue en híbrido de vida, escudo y evasión."}</p>
        <h3>Atributos</h3>
        <p>Bastón siniestro: 104 Des (ficha anterior a 1.0, sin verificar). Gemas al nivel 20: 86 Des y 86 Int. Los puntos libres de cada etapa van a atributos si faltan.</p>
      </div>
    </div>
  </Section>;
}


/* ------------------------------------------------------------------- gear */

function GearSection({ level, progress, update }: { level: number; progress: EndgameProgress; update: Update }) {
  const current = stageForLevel(level);
  const reached = (id: StageId) => (ENDGAME_STAGES.find(s => s.id === id)?.level ?? 0) <= Math.max(level, 55);
  return <Section id="monje-mapas-equipo" kicker="Por etapa" title="Equipo progresivo">
    <div className="eg-gear">
      {GEAR_SLOTS.map(slot => {
        const done = progress.gear.includes(slot.id);
        return <article key={slot.id} data-done={done}>
          <h3>{slot.es}</h3>
          <ol>{slot.steps.map(([id, text]) => <li key={id} data-now={id === current.id} data-reached={reached(id)}>
            <b>{ENDGAME_STAGES.find(s => s.id === id)?.level}</b><span>{text}</span></li>)}</ol>
          <div className="mk-actions">
            <button type="button" aria-pressed={done} onClick={() => update(p => ({ ...p, gear: toggle(p.gear, slot.id) }))}>
              <i>{done && <Check size={14}/>}</i>{done ? "Cubierto" : "Por cubrir"}</button>
            {slot.buy && <a href={"?vista=monje#monje-mapas-compra-" + slot.buy}>Ver compra <ArrowRight size={14}/></a>}
          </div>
        </article>;
      })}
    </div>
    <p className="small">Calidad: palma al 20 % (hasta un 20 % más de crítico) y Báculo cargado al 20 %. Sin calidad en Regulación de cargas si te faltan cargas.</p>
  </Section>;
}

/* -------------------------------------------------------------- purchases */

function Purchases({ data, level, progress, update }: { data: Dashboard; level: number; progress: EndgameProgress; update: Update }) {
  const league = data.market.targetLaunchLeague;
  const fresh = isCurrent(data.market) && !stale(data.market.generatedAt);
  const rate = fresh ? data.market.rates.divineToExalted : null;
  const budget = BUDGETS.find(b => b.id === progress.budget) ?? BUDGETS[1];
  const [byLevel, setByLevel] = useState(true);
  const [maxDiv, setMaxDiv] = useState<number | null>(null);
  const [maxGold, setMaxGold] = useState<number | null>(null);
  const list = purchasesFor(budget.div, level, progress.buys);
  const now = Date.now();
  return <Section id="monje-mapas-compras" kicker="trade2 · compra instantánea" title="Compras por presupuesto"
    aside={<span className="eg-when">Anuncios del {OBSERVED.tradeText}</span>}>
    <div className="eg-controls">
      <div className="mk-toggle eg-budget" role="group" aria-label="Presupuesto" data-arrows onKeyDown={onArrows}>
        {BUDGETS.map(b => <button key={b.id} type="button" aria-pressed={b.id === budget.id} onClick={() => update(p => ({ ...p, budget: b.id }))}>{b.label}</button>)}
      </div>
      <p className="small">{budget.note}</p>
      <div className="eg-limits">
        <label className="eg-check"><input type="checkbox" checked={byLevel} onChange={e => setByLevel(e.target.checked)}/>Solo lo que puedo equipar (nivel {level})</label>
        <NumberField label="Tope por pieza" value={maxDiv} set={setMaxDiv} max={1000} unit="div"/>
        <NumberField label="Oro máximo" value={maxGold} set={setMaxGold} max={10_000_000} unit="oro"/>
      </div>
      {maxDiv && !rate && <p className="notice">Sin tasa actual del Divino: el tope de precio no se aplica a los enlaces.</p>}
    </div>
    <ul className="eg-buys">
      {list.map(p => <PurchaseCard key={p.id} p={p} done={progress.buys.includes(p.id)} level={level} byLevel={byLevel}
        link={q => tradeUrl(league, "en", limitQuery(q, { maxDiv, divineToExalted: rate, maxGold }), byLevel ? level : undefined)}
        live={p.watchId && fresh ? findItem(data, p.watchId) : undefined} now={now}
        toggle={() => update(x => ({ ...x, buys: toggle(x.buys, p.id) }))}/>)}
    </ul>
    <p className="small">Los precios son de anuncios en un momento concreto, no ventas ni precios actuales. Comprueba nivel, atributos y velocidad del arma antes de pagar.
      Las gemas de linaje no se anuncian en trade2: van al Mercado de divisas (Currency Exchange), con 4.000 de Oro por orden.</p>
  </Section>;
}

function PurchaseCard({ p, done, level, byLevel, link, live, now, toggle }: {
  p: Purchase; done: boolean; level: number; byLevel: boolean; now: number;
  link: (q: Purchase["variants"][number]["query"]) => string; live?: ReturnType<typeof findItem>; toggle: () => void;
}) {
  const early = p.level > level;
  return <li id={"monje-mapas-compra-" + p.id} className="eg-buy" data-done={done} data-avoid={!!p.avoid} data-early={early}>
    <div className="eg-buy-head">
      <GemIcon en={p.en}/>
      <div>
        <small>{p.slot} · presupuesto {(BUDGETS.find(b => b.div >= p.tier)?.label ?? p.tier + " div").toLowerCase()}{p.level > 1 ? " · nivel " + p.level : ""}</small>
        <h3><Name en={p.en} es={p.es}/></h3>
      </div>
      <Tag proof={p.proof}/>
    </div>
    <p>{p.avoid && <b className="eg-avoid">No por ahora. </b>}{p.why}</p>
    {early && <p className="small">Requiere nivel {p.level}{byLevel ? ": el enlace ya filtra por tu nivel." : "."}</p>}
    {p.where === "trade" && <div className="eg-variants">
      {p.variants.map(v => <div key={v.id} className="eg-variant">
        <a {...external} href={link(v.query)} aria-label={"Buscar en trade2: " + p.es + ", " + v.label}>{v.label} <ExternalLink size={13}/></a>
        {v.observed ? <Seen o={v.observed} now={now}/> : <span className="eg-seen">Sin cotizar</span>}
      </div>)}
    </div>}
    {p.where === "exchange" && <div className="eg-variants"><div className="eg-variant">
      <span className="eg-place">Mercado de divisas (Currency Exchange)</span>
      {live ? <a href={"?vista=comercio#precio-" + live.id}>Ahora ≈ <Coin unit="exalted" value={live.valueExalted} size={16}/></a>
        : p.observed ? <Seen o={p.observed} now={now}/> : null}
    </div></div>}
    {p.where === "advice" && <p className="eg-seen">Sin filtro verificado: búscalo a mano en la web del mercado.</p>}
    <div className="mk-actions">
      <button type="button" aria-pressed={done} onClick={toggle} aria-label={(done ? "Quitar la marca de " : "Marcar como comprado: ") + p.es}>
        <i>{done && <Check size={14}/>}</i>{done ? "Comprado" : "Pendiente"}</button>
    </div>
  </li>;
}

/** Listing counts with a thousands dot also for four digits (9.386). */
const count = { format: (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") };

function Seen({ o, now }: { o: NonNullable<Purchase["observed"]>; now: number }) {
  return <span className="eg-seen" title={"Observado: " + fmtDate(o.at)}>
    {o.total !== undefined && <>{count.format(o.total)} anuncios · </>}{o.price}{o.gold && <> · Oro {o.gold}</>}
    <em> · {o.text}, {ago(o.at, now)}</em>
  </span>;
}

/* ------------------------------------------------------------------- gems */

function Gems({ level }: { level: number }) {
  const issues = gemIssues();
  const [boss, setBoss] = useState(false);
  const groups: [string, typeof SKILL_SETUPS][] = [
    ["Botones (" + SKILL_SETUPS.filter(s => s.kind === "button").length + " + 1 opcional, máximo " + MAX_BUTTONS + ")", SKILL_SETUPS.filter(s => s.kind === "button" || s.kind === "optional")],
    ["Espíritu y ascendencia", SKILL_SETUPS.filter(s => s.kind === "spirit" || s.kind === "granted")],
  ];
  return <Section id="monje-mapas-gemas" kicker="Sin repetir categoría" title="Gemas y asistencias"
    aside={<div className="mk-toggle" role="group" aria-label="Enlaces de la palma" data-arrows onKeyDown={onArrows}>
      <button type="button" aria-pressed={!boss} onClick={() => setBoss(false)}>Mapas</button>
      <button type="button" aria-pressed={boss} onClick={() => setBoss(true)}>Jefes</button>
    </div>}>
    <p className={issues.length ? "notice" : "eg-ok"} role="status">{issues.length
      ? "Revisa: " + issues.map(i => i.skill + ", " + i.problem).join("; ") + "."
      : "Sin categorías repetidas en los enlaces propuestos. Cada linaje aparece una sola vez. Comprueba los requisitos de cada gema en el juego."}</p>
    {groups.map(([title, setups]) => <div key={title} className="eg-gem-group">
      <h3>{title}</h3>
      <div className="eg-gems">
        {setups.map(s => {
          const supports = activeSupports(s, boss, level);
          return <article key={s.id} data-kind={s.kind}>
            <header><GemIcon en={s.en}/><div><small>{s.role}</small><h4><Name en={s.en} es={s.es}/></h4></div></header>
            {supports.length > 0 && <ol>{supports.map(x => {
              const sup = SUPPORTS[x];
              const late = sup.level && sup.level > level;
              return <li key={x} data-swap={boss && s.swap?.to === x} title={"Categoría: " + sup.categories.join(", ") + (sup.categoryProof !== "confirmado" ? " (sin verificar)" : "")}>
                <Hover en={sup.en}>{sup.es}</Hover> <span className="en">({sup.en})</span>
                {sup.lineage && <em> · linaje</em>}{late && <em> · nivel {sup.level}</em>}
              </li>;
            })}</ol>}
            {boss && s.swap ? <p>{supports.includes(s.swap.to) ? s.swap.note : "Mantén Área magnificada II (Magnified Area II) hasta el nivel 65. Entonces podrás probar Asedio de Vorana (Vorana’s Siege)."}</p> : s.note && <p>{s.note}</p>}
          </article>;
        })}
      </div>
    </div>)}
    <p className="small">{SPIRIT_NOTE}</p>
    <div className="eg-lineage">
      <h3>Gemas de linaje</h3>
      <ul>{LINEAGE_ADVICE.map(l => <li key={l.en}><span><b>{l.es}</b> <span className="en">({l.en})</span> <Tag proof={l.proof}/></span><p>{l.verdict}</p></li>)}</ul>
    </div>
  </Section>;
}

/* ----------------------------------------------------------------- fights */

function Fights({ progress, update }: { progress: EndgameProgress; update: Update }) {
  const [which, setWhich] = useState<"maps" | "boss">("maps");
  const rotation = ROTATIONS.find(r => r.id === which)!;
  const f = progress.field;
  const verdict = fieldVerdict(f);
  const vorana = voranaVerdict(f.magnified, f.vorana);
  const set = <K extends keyof EndgameProgress["field"]>(key: K) => (value: EndgameProgress["field"][K]) =>
    update(p => ({ ...p, field: { ...p.field, [key]: value } }));
  return <Section id="monje-mapas-jefes" kicker="Rotación con 4 botones" title="Mapas y jefes"
    aside={<div className="mk-toggle" role="group" aria-label="Tipo de combate" data-arrows onKeyDown={onArrows}>
      {ROTATIONS.map(r => <button key={r.id} type="button" aria-pressed={r.id === which} onClick={() => setWhich(r.id)}>{r.label}</button>)}
    </div>}>
    <ol className="eg-rotation">{rotation.steps.map((s, i) => <li key={i}><i>{i + 1}</i><span>{s}</span></li>)}</ol>
    <p className="small">Regla de cargas: Báculo cargado en mapas y Rayo atronador en la fase de daño del jefe. No los uses seguidos con la misma tanda de cargas.</p>
    <div className="eg-field-test">
      <h3>Prueba de campo de 10 minutos <Tag proof="estimado"/></h3>
      <p>Mapa blanco o amarillo, palma en el set I con Ataques rápidos II. Cuenta saltos por grupo en tres grupos y cronometra tres tandas de cristales contra un jefe sin enemigos de apoyo.
        Esperable: 2,2–5 s por tanda con equipo medio o alto y 4–8 s con Maligaro (estimado).</p>
      <div className="eg-compare">
        <fieldset><legend>Grupos y jefe</legend>
          <NumberField label="Saltos por grupo" value={f.jumps} set={set("jumps")} max={50} unit=""/>
          <NumberField label="Entre tandas" value={f.waves} set={set("waves")} max={120}/>
          <label className="eg-check"><input type="checkbox" checked={f.manaEmpty} onChange={e => set("manaEmpty")(e.target.checked)}/>Se vacía el maná</label>
        </fieldset>
        <fieldset><legend>Hasta 50 % de vida, mismo jefe</legend>
          <NumberField label="Área magnificada II" value={f.magnified} set={set("magnified")}/>
          <NumberField label="Asedio de Vorana" value={f.vorana} set={set("vorana")}/>
        </fieldset>
      </div>
      <VerdictBox verdict={verdict}>
        {verdict.advice.length > 0 && <ul>{verdict.advice.map(a => <li key={a}>{a}</li>)}</ul>}
        {vorana && <p>{vorana}</p>}
      </VerdictBox>
    </div>
    <details className="eg-more"><summary>Qué hacen los cristales</summary>
      <p>Los críticos de la palma contra raros y únicos dan pétalos; con 10 pétalos salen 5 cristales. Los críticos del propio Cénit no dan pétalos.
        Las asistencias de la palma no suben los cristales: solo las del Cénit y los modificadores globales. Su peso en el daño a jefes está sin medir.</p>
      <p><a {...external} href={ENDGAME_LINKS.zenith}>Cénit de medianoche en PoE2DB</a> · <a {...external} href={ENDGAME_LINKS.petals}>Pétalos del anochecer en PoE2DB</a></p>
    </details>
  </Section>;
}
