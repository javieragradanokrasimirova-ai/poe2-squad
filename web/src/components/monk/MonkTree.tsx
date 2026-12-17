/** Canvas views of the Monk's endgame tree. Loaded on demand: the official tree
 * (≈600 KB) and its sprite are shared with the Lich and downloaded only once. */
import { useMemo, useRef, useState } from "react";
import { Crosshair, Maximize2, Minus, Plus } from "lucide-react";
import type { MonkTreeData } from "../../monkEndgame";
import { useTree } from "../shared/PassiveTree";
import TreeCanvas, { KIND, type Sprite, type TreeCanvasHandle } from "../shared/TreeCanvas";

const KIND_LABEL: Record<number, string> = { 0: "Pasiva", 1: "Notable", 2: "Clave", 3: "Engarce de joya", 5: "Inicio de clase", 6: "Atributo", 7: "Ascendencia" };

type Props = {
  monk: MonkTreeData;
  /** Points shown as allocated, the highlighted ones and those still to come. */
  allocated: string[]; fresh: string[]; planned: string[];
  labels: Record<string, string>;
  why: Record<string, string>;
  legend: [string, string, string];
  ariaLabel: string;
};

type HoverState = { id: string; x: number; y: number } | null;

export default function MonkTreeCanvas({ monk, allocated, fresh, planned, labels, why, legend, ariaLabel }: Props) {
  const { tree, img, error } = useTree();
  const canvas = useRef<TreeCanvasHandle>(null);
  const [hover, setHover] = useState<HoverState>(null);
  const sets = useMemo(() => ({
    allocated: new Set([monk.start, ...allocated]), fresh: new Set(fresh), planned: new Set(planned),
  }), [monk.start, allocated, fresh, planned]);
  const fitIds = useMemo(() => [monk.start, ...allocated, ...fresh, ...planned], [monk.start, allocated, fresh, planned]);
  const sprite: Sprite = useMemo(() => ({ img, frames: tree?.sprite.frames ?? [] }), [img, tree]);

  if (error) return <p className="eg-tree-msg" role="alert">No se pudo cargar el árbol ({error}). La lista de puntos sigue siendo válida.</p>;
  if (!tree) return <p className="eg-tree-msg" role="status">Cargando el árbol oficial…</p>;
  const node = hover ? tree.nodes[hover.id] : null;
  const info = hover ? monk.info[hover.id] : undefined;
  const state = (id: string) => sets.fresh.has(id) ? legend[0] : sets.allocated.has(id) ? legend[1] : sets.planned.has(id) ? legend[2] : "";

  return <div className="tree-stage eg-canvas">
    <TreeCanvas ref={canvas} nodes={tree.nodes} edges={tree.edges} sprite={sprite}
      allocated={sets.allocated} fresh={sets.fresh} planned={sets.planned} fitIds={fitIds} labels={labels}
      ariaLabel={ariaLabel} onHover={(id, x, y) => setHover(id ? { id, x, y } : null)}/>
    <div className="tree-zoom">
      <button className="icon-btn" type="button" title="Acercar" aria-label="Acercar" onClick={() => canvas.current?.zoomBy(1.35)}><Plus size={16}/></button>
      <button className="icon-btn" type="button" title="Alejar" aria-label="Alejar" onClick={() => canvas.current?.zoomBy(1 / 1.35)}><Minus size={16}/></button>
      <button className="icon-btn" type="button" title="Encuadrar la ruta" aria-label="Encuadrar la ruta" onClick={() => canvas.current?.fit(fitIds)}><Crosshair size={16}/></button>
      <button className="icon-btn" type="button" title="Ver árbol completo" aria-label="Ver árbol completo" onClick={() => canvas.current?.fit(Object.keys(tree.nodes))}><Maximize2 size={16}/></button>
    </div>
    <div className="tree-legend" aria-hidden="true">
      <span><i style={{ background: "#f3d996" }}/>{legend[0]}</span>
      <span><i style={{ background: "#b9924f" }}/>{legend[1]}</span>
      <span><i style={{ background: "repeating-linear-gradient(90deg, rgba(201,163,93,.5) 0 5px, transparent 5px 10px)" }}/>{legend[2]}</span>
    </div>
    {hover && node && <div className={"tooltip" + (node[2] === KIND.keystone ? " keystone" : "")} role="tooltip"
      style={{ left: hover.x + 18, top: hover.y + 18, transform: hover.x > 420 ? "translateX(calc(-100% - 36px))" : undefined }}>
      <div className="tooltip-head">
        <strong>{labels[hover.id] ?? info?.[1] ?? node[4] ?? KIND_LABEL[node[2]]}</strong>
        <span>{info?.[1] && labels[hover.id] !== info[1] ? info[1] + " · " : ""}{KIND_LABEL[node[2]] ?? "Pasiva"}{state(hover.id) ? " · " + state(hover.id) : ""}</span>
      </div>
      <div className="tooltip-body">
        {(info?.[2] ?? node[5]).length ? (info?.[2] ?? node[5]).map((s, i) => <span key={i}>{s}</span>) : <span className="faint">Sin estadísticas</span>}
        {why[hover.id] && <p className="why">{why[hover.id]}</p>}
      </div>
    </div>}
  </div>;
}

/** The eight Martial Artist points on their own small canvas (no icons: the sprite has none for Monk1). */
export function MonkAscendancyCanvas({ monk, taken, labels }: { monk: MonkTreeData; taken: number; labels: Record<string, string> }) {
  const asc = monk.ascendancy;
  const sets = useMemo(() => {
    const done = asc.order.slice(0, taken);
    const next = asc.order.slice(taken, taken + 2);
    return {
      allocated: new Set([asc.start, ...done, ...next]), fresh: new Set(next),
      planned: new Set(asc.order.slice(taken + 2)),
    };
  }, [asc, taken]);
  const ids = useMemo(() => Object.keys(asc.nodes), [asc]);
  const sprite: Sprite = useMemo(() => ({ img: null, frames: [] }), []);
  return <div className="eg-asc-canvas">
    <TreeCanvas nodes={asc.nodes} edges={asc.edges} sprite={sprite} allocated={sets.allocated} fresh={sets.fresh}
      planned={sets.planned} fitIds={ids} labels={labels} minScale={0.05} maxScale={1.2} padding={50} interactive={false}
      ariaLabel="Ascendencia Artista marcial (Martial Artist): ocho puntos en el orden de la guía."/>
  </div>;
}
