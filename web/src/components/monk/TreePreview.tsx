import { useMemo } from "react";
import { ChevronRight, ExternalLink, Maximize2 } from "lucide-react";
import { MONK_LINKS } from "../../monk";
import { ENDGAME_STAGES, stageForLevel } from "../../monkEndgame";
import { useTree } from "../shared/PassiveTree";
import { useTooltipCards } from "../shared/ItemTooltip";
import { TextLink } from "./Common";
import { external, useMonkTree, type WithBuild } from "./journey";
import { compareRoute, forMonk, passiveES, vicinity } from "./passives";
import { RouteCanvas } from "./RouteCanvas";
import "./tree.css";

export const notes = Object.fromEntries(ENDGAME_STAGES.flatMap(s => s.notables.map(([id,,why]) => [id,why])));
export function useMap() {
  const { tree: graph, img, error: graphError } = useTree();
  const { tree, error, retry } = useMonkTree();
  const cards = useTooltipCards();
  const nodes = useMemo(() => tree && graph ? forMonk(graph, tree) : null, [tree, graph]);
  const names = useMemo(() => {
    const nameMap: Record<string, string> = {};
    if (nodes) for (const [id,n] of Object.entries(nodes)) {
      const en = n[4];
      nameMap[id] = id === tree?.start ? "Inicio del Monje" : n[2]===5 ? "Inicio de otra clase" :
        cards[en.toLowerCase()]?.nameEs || passiveES[en] || en || "Pasiva " + id;
    }
    return nameMap;
  }, [cards,nodes,tree]);
  const keyNames = useMemo(() => Object.fromEntries(Object.keys(notes).map(id => [id, names[id] || ""])), [names]);
  return { graph, img, graphError, tree, error, retry, nodes, names, keyNames };
}

export function TreePreview({ build }: WithBuild) {
  const { graph, img, tree, error, graphError, nodes, names } = useMap();
  const { progress, palm, sheet, level } = build;
  const stage = palm ? ENDGAME_STAGES.indexOf(stageForLevel(level)) : 0;
  const comparison = useMemo(() => tree && nodes ? compareRoute(tree,nodes,stage,
    palm ? progress.points : 0, palm && sheet?.nodes?.length ? sheet.nodes : undefined) : null,
    [tree,nodes,stage,palm,progress.points,sheet]);
  if (!graph || !nodes || !tree || !comparison) return <div className="map-pending" role="status">
    {error || graphError ? <TextLink href="#monje-arbol">Volver a cargar el árbol</TextLink> : "Cargando las pasivas…"}</div>;
  const { next, target, states, complete } = comparison;
  const focus = next[0] ?? target.at(-1)!;
  const ids = vicinity(nodes,focus,[...next, ...target.filter(id => states[id] === "owned").slice(-1), ...(complete===0 ? [tree.start] : [])],1150);
  return <>
    <a className="mini-map sky" href="#monje-arbol" aria-label="Abrir el árbol interactivo del Monje">
      <RouteCanvas key={ids.join("-")} aria="Vista de la ruta para Palma" small nodes={nodes} edges={graph.edges} initial={ids}
        states={states} numbered={next} image={img} sprite={graph.sprite} selected={focus}/>
      <span className="expand-map"><Maximize2 size={16}/></span>
      {palm && <span className="map-caption">{complete} / {target.length} de la etapa</span>}
    </a>
    <div className="glance-foot tree-footer">
      {palm ? <a href="#monje-arbol"><span><small>{next.length ? "Siguiente punto" : "Objetivo de la etapa"}</small>
        <b>{next.length ? names[focus] : "Etapa cubierta"}</b></span><ChevronRight size={18}/></a> :
        <><a href={MONK_LINKS.tree} {...external}>Árbol de campaña <ExternalLink size={14}/></a>
        <TextLink href="#monje-arbol">Ver Palma</TextLink></>}
    </div>
  </>;
}
