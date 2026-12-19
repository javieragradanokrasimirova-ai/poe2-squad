import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronRight, Crosshair, ExternalLink, Minus, Plus, Search, Undo2 } from "lucide-react";
import { MONK_LINKS } from "../../monk";
import { nodeArt } from "../../art";
import {
  ASCENDANCY, ASCENDANCY_NOTE, CI_CRITERIA, CI_NOTE, ENDGAME_LINKS, ENDGAME_STAGES, stageForLevel,
  type MonkTreeData,
} from "../../monkEndgame";
import type { TreeData, TreeNode } from "../../types";
import { notes, useMap } from "./TreePreview";
import { SpriteIcon, type Sprite } from "../shared/TreeCanvas";
import { Choice, Counter, Entity, Mark, PageHead, Picture, TextLink } from "./Common";
import { external, fold, type WithBuild } from "./journey";
import { compareRoute, labels, passiveES, readStats, vicinity, type Paint } from "./passives";
import { RouteCanvas, type Camera } from "./RouteCanvas";

function NodeIcon({ graph, node, size }: { graph: TreeData; node: TreeNode; size: number }) {
  const local = nodeArt(node[2],node[4]);
  if (local) return <img alt="" className="passive-icon" src={local} width={size} height={size}/>;
  return <SpriteIcon sprite={graph.sprite} size={size} frame={node[3]} className="passive-icon"/>;
}

const stages = ENDGAME_STAGES.map(s => [s.id, <span key={s.id}><b>{s.level}</b> {s.short}</span>] as const);

type ActiveMap = { nodes: Record<string, TreeNode>; graph: TreeData; img: Sprite["img"]; tree: MonkTreeData; names: Record<string,string>; keyNames: Record<string,string> };
type Mode = "manual" | "profile";
type Focus = "next" | "stage" | "route" | "full";
type Filter = "points" | "owned" | "refund" | "all";
export default function MonkTree({ build, hash }: WithBuild & { hash: string }) {
  const map = useMap();
  const [reset, setReset] = useState(0);
  const [view, setView] = useState(hash.includes("ascendencia") ? "asc" : "tree");
  useEffect(() => setView(hash.includes("ascendencia") ? "asc" : "tree"), [hash]);
  return <div className="passive-view">
    <PageHead title={view === "asc" ? "Artista marcial" : "Árbol de pasivas"} eyebrow="Monje (Monk) · Palma fragmentadora (Shattering Palm)">
      <Choice name="Tipo de árbol" value={view} onChange={setView} options={[["tree","Pasivas"],["asc","Ascendencia"],["ci","Inoculación al caos"]]}/>
    </PageHead>
    {view === "asc" && <Ascendancy build={build} tree={map.tree}/>}
    {view === "ci" && <OptionalPath build={build} tree={map.tree} map={map}/>}
    {view === "tree" && (map.tree && map.graph && map.nodes
      ? <Interactive key={hash + reset} hash={hash} build={build} graph={map.graph} tree={map.tree} nodes={map.nodes} img={map.img} names={map.names} keyNames={map.keyNames}/>
      : map.error || map.graphError ? <div className="folio folio-pad map-pending" role="alert">
        No se pudo cargar el árbol. <button className="quiet" onClick={() => {
          if (map.graphError) window.location.reload();
          else { setReset(n => n + 1); map.retry(); }
        }}>Reintentar</button>
        {map.tree && <details><summary>Orden de la ruta</summary><ol>{map.tree.stages.flatMap(s => s.nodes).map((id,i) =>
          <li key={id}>{i+1} · {map.tree!.info[id][1]}</li>)}</ol></details>}
      </div> : <div className="map-pending" role="status">Cargando el árbol oficial…</div>)}
    <div className="source-row"><a href={ENDGAME_LINKS.tree} {...external}>Árbol oficial de GGG · 1.0.0</a>
      <a href={MONK_LINKS.tree} {...external}>Árbol de campaña <ExternalLink size={13}/></a>
      <span>Conexiones confirmadas. El orden es una propuesta de la guía.</span></div>
  </div>;
}

function Interactive({ build, hash, graph, tree, img, nodes, names, keyNames }: ActiveMap & WithBuild & { hash: string }) {
  const { progress, level, update, sheet, palm } = build;
  const manual = progress.points;
  const requested = Number(hash.match(/arbol-(55|65|80|95)$/)?.[1]);
  const direct = hash.match(/^pasiva-(\d+)$/)?.[1];
  const start = direct && nodes[direct] && nodes[direct][2] !== 4 ? direct : null;
  const live = sheet?.nodes?.length ? sheet.nodes : undefined;
  const [choice, setChoice] = useState<Mode>("profile");
  const actual = choice === "profile" ? live : undefined;
  const [picked, setPicked] = useState<number | null>(requested || null);
  const guide = stageForLevel(picked ?? level);
  const index = ENDGAME_STAGES.indexOf(guide);
  const stage = tree.stages[index];
  const comparison = useMemo(() => compareRoute(tree,nodes,index,manual,actual), [tree,nodes,index,manual,actual]);
  const { states, positions, order, outside, owned, next, need, target, complete, extra } = comparison;
  const [selection, select] = useState<string | null>(start);
  const [query, search] = useState("");
  const [filter, setFilter] = useState<Filter>("points");
  const [mode, setMode] = useState<Focus>(requested ? "stage" : "next");
  const [hover, setHover] = useState<{id:string; x:number; y:number} | null>(null);
  const [undo, setUndo] = useState<number | null>(null);
  const camera = useRef<Camera>(null);
  const list = useRef<HTMLOListElement>(null);
  const selected = selection ?? next[0] ?? target.at(-1)!;
  const point = positions.get(selected);
  const current = nodes[selected];
  const center = next[0] ?? target.at(-1)!;
  const close = useMemo(() => vicinity(nodes, center, [...next, ...(owned.length ? owned.slice(-1) : [tree.start])]), [nodes,center,next,owned,tree]);
  const ids = (focus: Focus) => focus === "full" ? Object.keys(nodes) : focus === "route" ? [tree.start,...order,...extra] :
    focus === "stage" ? [tree.start,...target] : close;
  const focus = (where: Focus) => {
    setMode(where); select(null); camera.current?.fit(ids(where));
  };
  const pick = (id: string) => { select(id); camera.current?.focus(id); };
  const changePoints = (n: number) => {
    const points = Math.max(0, Math.min(order.length, Math.trunc(n)));
    if (points === manual) return;
    setUndo(manual);
    update(p => ({ ...p, points }));
    select(null); setFilter("points"); search(""); setMode("next");
  };
  const later = tree.stages[index+1];
  useEffect(() => {
    if (selection === null) camera.current?.fit(ids(mode));
  }, [mode, close, selection]);
  useEffect(() => {
    if (start) camera.current?.focus(start);
  }, [start]);
  const needle = fold(query);
  const idsShown = useMemo(() => {
    if (needle) {
      const pool = [...new Set([...order, ...extra, ...Object.keys(nodes)])];
      return pool.filter(id => nodes[id][2] !== 4 &&
        (id === needle || fold(names[id] + " " + nodes[id][4]).includes(needle)));
    }
    if (filter === "refund") return outside;
    if (filter === "owned") return [...owned,...extra];
    if (filter === "all") return order;
    return need;
  }, [needle,filter,nodes,names,comparison]);
  useEffect(() => {
    const box = list.current;
    if (!box) return;
    const row = box.querySelector<HTMLElement>("[aria-pressed=true]");
    if (row && (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight))
      box.scrollTop = row.offsetTop - 46;
    else if (!row) box.scrollTop = 0;
  },[selected,filter,needle,index]);

  const describe = (id: string) => {
    const n = nodes[id], en = id === tree.start ? "Monk" : n[2]===5 ? "Class start" : n[4];
    return <><strong>{names[id]}</strong> {en && en !== names[id] && <span className="en">({en})</span>}
      <p>{notes[id] ?? readStats(n[5])}</p></>;
  };
  const nextStage = (n: number) => {
    setPicked(n); select(null); setMode("stage"); setFilter("points"); search("");
  };
  const pointAction = point ?? manual + 1;
  const inspectOnly = selection && (!point || point <= manual);
  const selectFilter = (value: Filter) => {
    setFilter(value); search("");
    const first = value === "refund" ? outside[0] : value === "owned" ? owned[0] ?? extra[0] : undefined;
    if (first) pick(first);
    else if (value === "points") focus("next");
  };
  return <>
    <div className="tree-topline">
      <Choice name="Etapa del árbol" options={stages} value={guide.id} onChange={id => nextStage(ENDGAME_STAGES.find(s => s.id === id)!.level)}/>
      <div className="tree-budget"><b>{stage.points} puntos</b> de {stage.budget} previstos · {stage.budget-stage.points} libres
        <span>Incluye {stage.questPoints} de misión estimados</span></div>
      {live ? <Choice name="Origen de los puntos" value={actual ? "profile" : "manual"} options={[["profile", "Comparar PoB2"],["manual", "Manual"]]}
        onChange={m => { setChoice(m); select(null); setFilter("points"); search(""); setMode("next"); }}/> :
        <button type="button" className="link" onClick={() => build.showProfile(true)}>Comparar con PoB2 <ArrowRight size={15}/></button>}
    </div>
    <div className="tree-work">
      <section className="tree-map folio">
        <div className="tree-bar"><Choice name="Encuadrar" options={[["next","Próximos"],["stage","Etapa"],["route","Ruta final"],["full","Árbol completo"]]}
          value={mode} onChange={focus}/>
          <div className="zoom-set">
            <button type="button" title="Alejar" aria-label="Alejar" onClick={() => camera.current?.zoom(1/1.35)}><Minus size={17}/></button>
            <button type="button" title="Acercar" aria-label="Acercar" onClick={() => camera.current?.zoom(1.35)}><Plus size={17}/></button>
            <button type="button" title="Centrar selección" aria-label="Centrar selección" onClick={() => camera.current?.focus(selected)}><Crosshair size={17}/></button>
          </div>
        </div>
        <div className="sky">
          <RouteCanvas ref={camera} aria="Árbol del Monje. Arrastra para mover, usa la rueda para acercar o busca una pasiva en la lista."
            nodes={nodes} edges={graph.edges} image={img} sprite={graph.sprite} states={states} initial={close} labels={keyNames}
            selected={selected} numbered={next} select={id => { select(id); setHover(null); }}
            hover={(id,x,y) => setHover(id ? {id,x,y} : null)}/>
          {hover && <div role="tooltip" className="node-hover" style={{ left:"clamp(10px, " + (hover.x+18) + "px, 100% - 312px)",
            top:"clamp(10px, " + (hover.y+18) + "px, 100% - 180px)" }}>
            <small data-paint={states[hover.id]}>{labels[states[hover.id] ?? "blank"]} · #{hover.id}</small>{describe(hover.id)}
          </div>}
        </div>
        <div className="tree-key">{(["owned", "next", "stage", "later", ...(actual ? ["refund"] : [])] as Paint[]).map(k =>
          <span key={k} data-paint={k}><i/>{k === "owned" && !actual ? "Marcado" : labels[k]}{k === "refund" && " (" + outside.length + ")"}</span>)}</div>
      </section>
      <aside className="tree-order folio" aria-label="Orden de las pasivas">
        <div className="order-top">
          <div className="row-head"><h2>{actual ? "Tu ficha" : "Mi progreso"}</h2>
            {actual ? <b>PoB2 · Nv. {sheet?.level}</b> : <Counter label="Puntos marcados" value={manual} set={changePoints} min={0} max={order.length}/>}</div>
          <div className="tree-progress"><span>{complete} de {target.length} en la etapa</span><small>{owned.length} de {order.length} en total</small></div>
          <progress value={complete} max={target.length} aria-label="Puntos de la etapa"/>
          <div className="node-inspect" aria-live="polite">
            <NodeIcon graph={graph} size={44} node={current}/>
            <div><small data-paint={states[selected]}>{labels[states[selected] ?? "blank"]} {point ? "· Punto " + point : ""} · #{selected}</small>
              {describe(selected)}</div>
          </div>
          {states[selected] === "refund" && <p className="small-note">Fuera de la ruta final. Revisa las conexiones, los atributos y el coste en Oro antes de quitarlo.</p>}
          {actual ? <p className="small-note">Solo lectura. Se compara el juego de armas activo. Tus marcas manuales se mantienen aparte.</p> :
            <div className="controls allocate">
              {inspectOnly ? <button className="quiet" onClick={() => selectFilter("points")}>Volver a mi ruta</button> :
                !need.length && later && !selection ? <button className="action" onClick={() => nextStage(later.level)}>Ver nivel {later.level}<ArrowRight size={16}/></button>
                : <button className="action" disabled={pointAction > order.length || (!need.length && !selection)}
                  onClick={() => changePoints(pointAction)}>
                  {pointAction > order.length || (!need.length && !selection) ? "Etapa completa" :
                    pointAction === manual + 1 ? "Marcar punto " + pointAction : "Marcar hasta el " + pointAction}</button>}
              <button type="button" className="square" onClick={() => { changePoints(undo ?? manual - 1); setUndo(null); }}
                title="Deshacer" aria-label="Deshacer" disabled={undo === null && manual === 0}><Undo2 size={16}/></button>
            </div>}
          <div className="tree-filters">
            <label><Search size={16}/><input aria-label="Buscar pasiva" placeholder="Nombre o número" type="search" value={query} onChange={e => search(e.target.value)}/></label>
            <select className="select" aria-label="Lista del árbol" value={filter} onChange={e => selectFilter(e.target.value as Filter)}>
              <option value="points">Pendientes ({need.length})</option>
              <option value="owned">{actual ? "Asignados" : "Marcados"} ({owned.length+extra.length})</option>
              {actual && <option value="refund">Revisar para quitar ({outside.length})</option>}
              <option value="all">Ruta completa</option>
            </select>
          </div>
        </div>
        <ol className="node-list" ref={list}>
          {idsShown.map(id => <li key={id}>
            <button type="button" data-paint={states[id]} aria-pressed={selected === id} onClick={() => pick(id)}>
              <b>{positions.get(id) ?? "·"}</b>
              <NodeIcon graph={graph} size={31} node={nodes[id]}/>
              <span>{names[id]}<small>{id === tree.start ? "(Monk)" : nodes[id][2]!==5 && nodes[id][4] !== names[id] ? "(" + nodes[id][4] + ")" : "#" + id}</small></span>
              {states[id] === "owned" ? <Check size={16}/> : <ChevronRight size={16}/>}
            </button>
          </li>)}
          {!idsShown.length && <li className="panel-body">{needle ? "No se encontró esa pasiva." :
            filter === "points" ? "Etapa cubierta." : filter === "refund" ? "No hay puntos que revisar fuera de la ruta." : "Todavía no hay puntos marcados."}</li>}
        </ol>
      </aside>
    </div>
    <div className="tree-info folio folio-pad">
      <div><h3>{guide.title}</h3><p>{guide.goal}</p>
        {!palm && <p className="frost">Esta ruta es para Palma. Conserva las pasivas de ballesta hasta <a href="#monje-mapas-transicion">comparar ambas armas</a>.</p>}</div>
      <div>{actual ? <p>Los puntos de otra etapa de la ruta se conservan. Atributos, engarces y la variante opcional quedan fuera de la lista para quitar.</p> :
        <><p>El contador supone que sigues el orden de la guía. No se asigna ningún punto en el juego.</p>
         {manual < stage.points && <button className="link" onClick={() => changePoints(stage.points)}>Marcar la etapa completa · {stage.points} puntos</button>}</>}
        {picked && picked !== stageForLevel(level).level && <button className="link" onClick={() => nextStage(stageForLevel(level).level)}>Volver a mi etapa</button>}</div>
    </div>
  </>;
}

function Ascendancy({ build, tree }: WithBuild & { tree: MonkTreeData | null }) {
  const { progress, update, sheet } = build;
  const asc = tree?.ascendancy;
  const [selected, setSelected] = useState<string | null>(null);
  const [mode,setMode] = useState<Mode>("profile");
  const actual = mode === "profile" && sheet?.nodes.length ? sheet.nodes : null;
  const card = selected ? asc?.nodes[selected] : null;
  const active = ASCENDANCY.find(n => n.id===selected);
  const name = card && (active?.es ?? passiveES[card[4]] ?? card[4]);
  const done = actual ?? asc?.order.slice(0,progress.ascendancy) ?? [];
  const next = asc?.order.filter(id => !done.includes(id)).slice(0,2) ?? [];
  const states: Record<string, Paint> = {};
  if (asc) {
    states[asc.start] = "owned";
    for (const id of asc.order) states[id] = next.includes(id) ? "next" : "later";
    for (const id of done) if (asc.nodes[id]) states[id] = "owned";
  }
  return <div className="ascend-view folio">
    <div className="ascend-map">
      {asc && <div className="sky">
        <RouteCanvas nodes={asc.nodes} edges={asc.edges} states={states} numbered={next} initial={Object.keys(asc.nodes)}
          selected={selected ?? next[0]} select={setSelected} labels={Object.fromEntries(ASCENDANCY.map(a => [a.id,a.es]))} aria="Ascendencia Artista marcial (Martial Artist)"/>
      </div>}
      {card && <div className="asc-inspect"><strong>{name}</strong> {name !== card[4] && <span className="en">({card[4]})</span>}
        <p>{active?.what ?? readStats(card[5])}</p></div>}
    </div>
    <section className="folio-pad">
      <div className="row-head"><h2>Ascendencia</h2>{!!sheet?.nodes.length &&
        <Choice name="Progreso de ascendencia" value={mode} onChange={setMode} options={[["profile","PoB2"],["manual","Manual"]]}/>}</div>
      <p>{ASCENDANCY_NOTE}</p>
      {ASCENDANCY.map((a,i) => {
        const points = (i+1)*2;
        const taken = actual ? done.includes(a.id) : progress.ascendancy >= points;
        return <article key={a.id} className="asc-node" data-selected={selected === a.id}>
          <button type="button" onClick={() => setSelected(a.id)} aria-label={"Señalar " + a.es}><Picture name={a.en} size={54}/></button>
          <div><small className="overline">{points} puntos · {a.via} → {a.id}</small><Entity es={a.es} en={a.en}/><p>{a.what}</p></div>
          {actual ? taken && <Check size={19} aria-label="Asignado"/> :
            <Mark name={a.es} compact active={taken} off={"Marcar hasta " + points} onClick={() =>
              update(p => ({...p,ascendancy: taken ? i*2 : points}))}/>}
        </article>;
      })}
      <p className="small-note">{actual ? "Puntos del conjunto importado." : "Cada marca incluye los pasos anteriores."}</p>
    </section>
  </div>;
}

function OptionalPath({ build, tree, map }: WithBuild & { tree: MonkTreeData | null; map: ReturnType<typeof useMap> }) {
  const { progress, update,level } = build;
  const ids = tree?.chaosInoculation.nodes ?? [];
  const ready = progress.ci.every(Boolean) && level >= 80;
  return <div className="ascend-view folio">
    <div className="sky">{map.graph && map.nodes && tree && <RouteCanvas nodes={map.nodes} edges={map.graph.edges} sprite={map.graph.sprite} image={map.img}
      numbered={ids} labels={{[ids[1]]:"Inoculación al caos"}} aria="Dos puntos opcionales de Inoculación al caos" initial={ids}
      states={Object.fromEntries([...tree.stages.slice(0,3).flatMap(s => s.nodes.map(id => [id,"stage"])), ...ids.map(id => [id,"next"])])}/>}</div>
    <section className="folio-pad">
      <h2>Inoculación al caos <span className="en">(Chaos Inoculation)</span></h2>
      <p>{CI_NOTE}</p>
      {CI_CRITERIA.map((c,i) => <button key={c} type="button" className="ci-condition" aria-pressed={progress.ci[i]}
        onClick={() => update(p => ({...p,ci:p.ci.map((v,j) => i === j ? !v : v)}))}>
        <i className="check-mark">{progress.ci[i] && <Check size={15}/>}</i>{c}</button>)}
      <p className="frost" role="status">{ready ? "Condiciones marcadas. Revisa la ruta " + ids.join(" → ") + " antes de cambiar." :
        "Mantén vida, evasión y escudo hasta el nivel 80 y comprueba las tres condiciones."}</p>
      <h3>Atributos</h3><p>Reserva puntos para los requisitos del equipo. La guía estima 104 Des para Bastón siniestro (Sinister Quarterstaff) y 86 Des e Int para las gemas a nivel 20. Confírmalo en el juego.</p>
    </section>
  </div>;
}
