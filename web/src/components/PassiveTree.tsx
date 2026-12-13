import { useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Maximize2, Minus, Plus } from "lucide-react";
import type { Guide, TreeData } from "../types";
import { Hover } from "./ItemTooltip";
import TreeCanvas, { KIND, SpriteIcon, type Sprite, type TreeCanvasHandle } from "./TreeCanvas";

const KIND_LABEL: Record<number, string> = { 0: "Pasiva", 1: "Notable", 2: "Clave", 3: "Engarce de joya", 5: "Inicio de clase", 6: "Atributo", 7: "Ascendencia" };

export function useTree() {
  const [tree, setTree] = useState<TreeData | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("./data/tree-1.0.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
      .then((data: TreeData) => {
        if (!alive) return;
        setTree(data);
        const image = new Image();
        image.onload = () => alive && setImg(image);
        image.src = "./" + data.sprite.image;
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Error"));
    return () => { alive = false; };
  }, []);
  return { tree, img, error };
}

type Hover = { id: string; x: number; y: number } | null;

export default function PassiveTree({ guide, tree, img, stageId, whispers }: { guide: Guide; tree: TreeData; img: HTMLImageElement | null; stageId: string; whispers: boolean }) {
  const wanted = Math.max(0, tree.route.findIndex((s) => s.id === stageId));
  const [stageIndex, setStageIndex] = useState(wanted);
  useEffect(() => setStageIndex(wanted), [wanted]);
  const [hover, setHover] = useState<Hover>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const canvas = useRef<TreeCanvasHandle>(null);

  const notes = useMemo(() => Object.fromEntries(guide.tree.notables.map((n) => [n.id, n])), [guide]);
  const labels = useMemo(() => ({
    ...Object.fromEntries(guide.tree.notables.map((n) => [n.id, n.nameEs])),
    "47759": "Susurros de condenación",
  }), [guide]);
  const showCurse = () => {
    setSelected("47759");
    canvas.current?.focus("47759", 0.41);
  };
  useEffect(() => {
    if (whispers) showCurse();
  }, [whispers]);
  const sprite: Sprite = useMemo(() => ({ img, frames: tree.sprite.frames }), [img, tree]);

  const { allocated, fresh, planned } = useMemo(() => {
    const allocated = new Set<string>([tree.start]);
    const planned = new Set<string>();
    let fresh = new Set<string>();
    tree.route.forEach((stage, index) => {
      if (index <= stageIndex) stage.nodes.forEach((id) => allocated.add(id));
      else stage.nodes.forEach((id) => planned.add(id));
      if (index === stageIndex) fresh = new Set(stage.nodes);
    });
    return { allocated, fresh, planned };
  }, [tree, stageIndex]);

  const allRoute = useMemo(() => [tree.start, ...tree.route.flatMap((s) => s.nodes)], [tree]);
  const stage = tree.route[stageIndex];
  const previous = stageIndex > 0 ? tree.route[stageIndex - 1].points : 0;
  const stageNotables = stage.nodes.filter((id) => [KIND.notable, KIND.keystone, KIND.jewel].includes(tree.nodes[id][2] as 1 | 2 | 3));
  const smallSummary = useMemo(() => {
    const counts = new Map<string, { n: number; stat: string }>();
    for (const id of stage.nodes) {
      const node = tree.nodes[id];
      if (node[2] !== KIND.small) continue;
      const key = node[4];
      const prev = counts.get(key);
      counts.set(key, { n: (prev?.n ?? 0) + 1, stat: node[5].join(" · ") });
    }
    return [...counts.entries()].sort((a, b) => b[1].n - a[1].n);
  }, [stage, tree]);
  const attrCount = stage.nodes.filter((id) => tree.nodes[id][2] === KIND.attribute).length;

  const hovered = hover ? tree.nodes[hover.id] : null;
  const hoverNote = hover ? notes[hover.id] : undefined;
  const stageOf = (id: string) => tree.route.findIndex((s) => s.nodes.includes(id));

  return (
    <div className="panel framed tree-shell">
      <div className="tree-stage">
        <TreeCanvas
          ref={canvas}
          nodes={tree.nodes}
          edges={tree.edges}
          sprite={sprite}
          allocated={allocated}
          fresh={fresh}
          planned={planned}
          fitIds={allRoute}
          labels={labels}
          ariaLabel={`Árbol de pasivas 1.0 con la ruta del Liche hasta ${stage.points} puntos. La lista lateral describe cada notable.`}
          onHover={(id, x, y) => setHover(id ? { id, x, y } : null)}
          onSelect={(id) => setSelected(id)}
        />
        <div className="tree-toolbar">
          <div className="stage-picker" role="group" aria-label="Etapa de la ruta">
            {tree.route.map((s, i) => (
              <button key={s.id} type="button" aria-pressed={i === stageIndex} onClick={() => setStageIndex(i)}>
                {s.label}
                <small>{s.points} puntos · {s.levels}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="tree-zoom">
          <button className="icon-btn" type="button" title="Acercar" aria-label="Acercar" onClick={() => canvas.current?.zoomBy(1.35)}><Plus size={16} /></button>
          <button className="icon-btn" type="button" title="Alejar" aria-label="Alejar" onClick={() => canvas.current?.zoomBy(1 / 1.35)}><Minus size={16} /></button>
          <button className="icon-btn" type="button" title="Encuadrar mi ruta" aria-label="Encuadrar mi ruta" onClick={() => canvas.current?.fit(allRoute)}><Crosshair size={16} /></button>
          <button className="icon-btn" type="button" title="Ver árbol completo" aria-label="Ver árbol completo" onClick={() => canvas.current?.fit(Object.keys(tree.nodes))}><Maximize2 size={16} /></button>
        </div>
        <div className="tree-legend" aria-hidden="true">
          <span><i style={{ background: "#f3d996" }} />Esta etapa</span>
          <span><i style={{ background: "#b9924f" }} />Ya asignado</span>
          <span><i style={{ background: "repeating-linear-gradient(90deg, rgba(201,163,93,.5) 0 5px, transparent 5px 10px)" }} />Más adelante</span>
        </div>
        {hover && hovered && (
          <div
            className={`tooltip${hovered[2] === KIND.keystone ? " keystone" : ""}`}
            style={{ left: Math.min(hover.x + 18, 9999), top: hover.y + 18, transform: hover.x > 520 ? "translateX(calc(-100% - 36px))" : undefined }}
            role="tooltip"
          >
            <div className="tooltip-head">
              <strong>{hoverNote ? hoverNote.nameEs : hovered[4] || KIND_LABEL[hovered[2]]}</strong>
              <span>{hoverNote ? `${hovered[4]} · ` : ""}{KIND_LABEL[hovered[2]] ?? "Pasiva"}{allocated.has(hover.id) ? " · asignado" : planned.has(hover.id) ? ` · ${tree.route[stageOf(hover.id)]?.label}` : ""}</span>
            </div>
            <div className="tooltip-body">
              {hovered[5].length ? hovered[5].map((s, i) => <span key={i}>{s}</span>) : <span className="faint">Sin estadísticas</span>}
              {hovered[2] === KIND.attribute && <span className="faint">Elige Inteligencia</span>}
              {hoverNote && <p className="why">{hoverNote.why}</p>}
            </div>
          </div>
        )}
      </div>
      <aside className="tree-side" aria-label="Notables de la etapa">
        <header>
          <p className="kicker">{stage.levels}</p>
          <h3 style={{ fontSize: "1.15rem", margin: "4px 0 6px" }}>{stage.label}</h3>
          <p className="muted">
            <span className="num" style={{ color: "var(--gold-bright)" }}>{stage.points}</span> puntos en total ·{" "}
            <span className="num">+{stage.points - previous}</span> en esta etapa
          </p>
          <button type="button" className="link" style={{marginTop: 10}} onClick={showCurse}>Localizar Susurros de condenación</button>
          {selected === "47759" && <p className="small">Susurros de condenación (Whispers of Doom) · Opcional, a un punto desde el atributo de la etapa 3. Permite otra maldición y duplica la demora de activación.</p>}
        </header>
        <div className="scroll">
          {stageNotables.map((id) => {
            const node = tree.nodes[id];
            const note = notes[id];
            return (
              <button
                key={id}
                type="button"
                className={`node-row${selected === id ? " active" : ""}`}
                onClick={() => { setSelected(id); canvas.current?.focus(id, 0.16); }}
              >
                {node[3] >= 0 ? <SpriteIcon sprite={tree.sprite} frame={node[3]} size={36} className="sprite" /> : <span className="sprite" />}
                <span>
                  <strong>{note ? note.nameEs : node[4]} <span className="en">({node[4] === "[Jewel] Socket" ? "Jewel Socket" : node[4]})</span></strong>
                  <p style={{ color: "var(--mod)" }}>{node[5].join(" · ")}</p>
                  {note && <p>{note.why}</p>}
                </span>
              </button>
            );
          })}
          {(smallSummary.length > 0 || attrCount > 0) && (
            <div style={{ padding: "12px 10px 0" }}>
              <p className="kicker" style={{ marginBottom: 8 }}>Pasivas de camino</p>
              <ul className="list" style={{ gap: 6, fontSize: "0.88rem" }}>
                {smallSummary.map(([name, v]) => (
                  <li key={name}><span className="num" style={{ color: "var(--gold-bright)" }}>{v.n}×</span> {v.stat} <span className="en">({name})</span></li>
                ))}
                {attrCount > 0 && <li><span className="num" style={{ color: "var(--gold-bright)" }}>{attrCount}×</span> +5 a un atributo: elige Inteligencia</li>}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export function AscendancyTree({ guide, tree, img }: { guide: Guide; tree: TreeData; img: HTMLImageElement | null }) {
  const asc = tree.ascendancy;
  const [active, setActive] = useState<string | null>(null);
  const sprite: Sprite = useMemo(() => ({ img, frames: tree.sprite.frames }), [img, tree]);
  const start = Object.keys(asc.nodes).find((id) => asc.nodes[id][2] === KIND.ascStart) ?? "";
  const allocated = useMemo(() => new Set([start, ...asc.route.flatMap((r) => r.nodes)]), [asc, start]);
  const fresh = useMemo(() => {
    const step = asc.route.find((r) => r.nodes.includes(active ?? ""));
    return new Set(step ? step.nodes : []);
  }, [asc, active]);
  const empty = useMemo(() => new Set<string>(), []);
  const labels = useMemo(() => Object.fromEntries(guide.ascendancy.steps.map((s) => [s.nodeId, s.nameEs])), [guide]);
  const ids = useMemo(() => Object.keys(asc.nodes), [asc]);

  return (
    <div className="panel framed asc-wrap">
      <div className="asc-canvas">
        <TreeCanvas
          nodes={asc.nodes}
          edges={asc.edges}
          sprite={sprite}
          allocated={allocated}
          fresh={fresh}
          planned={empty}
          fitIds={ids}
          labels={labels}
          minScale={0.05}
          maxScale={1.2}
          padding={60}
          interactive={false}
          ariaLabel="Ascendencia de Liche con los ocho puntos recomendados resaltados."
          onSelect={(id) => setActive(id)}
        />
      </div>
      <div className="asc-steps">
        {guide.ascendancy.steps.map((step) => {
          const node = asc.nodes[step.nodeId];
          return (
            <div
              key={step.nodeId}
              className="asc-step"
              onMouseEnter={() => setActive(step.nodeId)}
              onMouseLeave={() => setActive(null)}
            >
              <div style={{ display: "grid", justifyItems: "center", gap: 6 }}>
                {node && node[3] >= 0 ? <SpriteIcon sprite={tree.sprite} frame={node[3]} size={52} className="sprite" /> : <span className="sprite" />}
                <span className="pts">{step.points}</span>
              </div>
              <div>
                <p className="kicker">{step.when}</p>
                <h3><Hover en={step.nameEn}>{step.nameEs} <span className="en">({step.nameEn})</span></Hover></h3>
                <p className="effect">{step.effect}</p>
                <p className="muted">{step.why}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
