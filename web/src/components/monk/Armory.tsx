import { useState } from "react";
import { ArrowUpRight, Check, Circle, Footprints, Gem, Hand, HardHat, Shirt, Swords, Upload, X } from "lucide-react";
import { MONK_GEAR, icon, monkQuery } from "../../monk";
import { GEAR_SLOTS, PURCHASES, ENDGAME_STAGES, toggle } from "../../monkEndgame";
import { readMonk, gaps, defenses, type Sheet } from "../../monkProfile";
import { useStored } from "../../store";
import { tradeUrl } from "../../market";
import type { MonkProgress } from "../../route";
import { useEndgameProgress } from "./MonkEndgame";
import "./armory.css";

const slots = [
  ["Weapon 1","Arma","weapon",Swords],["Helmet","Casco","boots",HardHat],
  ["Body Armour","Pecho","chest",Shirt],["Gloves","Guantes","gloves",Hand],
  ["Amulet","Amuleto","amulet",Gem],["Ring 1","Anillos","rings",Circle],
  ["Belt","Cinturón","rings",Circle],["Boots","Botas","boots",Footprints]
] as const;
const campaigns = [
  ["Makeshift Crossbow","Rampart Raptor"],["Greymake","Thrillsteel"],["The Wanderer"],["Painter's Servant"],
  ["Surefooted Sigil"],["Blackheart"],["Midnight Braid"],["Seven-League Step"]
];

export function Armory({monk,palm,league}:{monk:MonkProgress; palm:boolean; league:string}) {
  const [manual,save] = useStored<Sheet|null>("monk-sheet-v1",null);
  const sheet = monk.live ?? manual;
  const sync = monk.auto;
  const note = sync && ({
    ok: "Cada 15 min mientras juegas", busy: "En pausa mientras PoB2 esté abierto", idle: "Juego cerrado",
    auth: "Vuelve a autorizar PoB2", limited: "El servidor ha pedido una pausa", failed: "No se pudo actualizar",
    version: "Actualización pausada por cambio de versión de PoB2", edited: "La copia automática se modificó a mano"
  })[sync.status];
  const [error,setError] = useState("");
  const [progress,update] = useEndgameProgress();
  const [pick,select] = useState(0);
  const {level} = monk;
  const rows = slots.map(([key,label,id,Icon],i)=>{
    const goal = GEAR_SLOTS.find(s=>s.id===id)!;
    const piece = MONK_GEAR.find(g=>campaigns[i].includes(g.en) && level>=g.level && (!g.until || level<g.until));
    const actual = key==="Ring 1" ? [sheet?.items[key],sheet?.items["Ring 2"]].filter(Boolean).join(" · ") : sheet?.items[key];
    const buy = PURCHASES.find(p=>p.id===goal.buy && key!=="Helmet" && key!=="Belt");
    const variant = buy?.variants[id==="weapon" && level>=65 ? 1 : 0];
    const image = palm ? (id==="amulet" ? "Eventide Petals" : null) : piece?.en;
    const marked = palm ? progress.gear.includes(id) : !!piece && monk.owned.includes(piece.key);
    const target = palm ? goal.es : piece ? piece.es + (piece.variant ? " · "+piece.variant : "") : "Sin pieza obligatoria";
    const step = goal.steps.filter(([n])=>(ENDGAME_STAGES.find(s=>s.id===n)?.level??100)<=Math.max(level,55)).at(-1);
    const text = palm ? (step??goal.steps[0])[1] : piece?.note ?? "Puedes conservar tu equipo actual.";
    const href = palm ? buy && level>=buy.level && variant && tradeUrl(league,"en",variant.query,level) : piece && tradeUrl(league,"en",monkQuery(piece),piece.level);
    return {key,label,Icon,actual,image,marked,target,text,href,action:palm ?
      ()=>update(p=>({...p,gear:toggle(p.gear,id)})) : piece ? ()=>monk.toggle(piece.key) : null};
  });
  const selected = rows[pick];
  const missing = gaps(sheet?.stats??{});
  return <section className="armory" aria-label="Ficha y equipo del monje">
    <div className="arm-loadout">
      <div className="arm-title"><h2>{sheet ? "Mi personaje" : "Equipo recomendado"}</h2><span>{sheet ? "PoB2 · Nv. "+sheet.level : "Nv. "+level}</span></div>
      <div className="arm-slots">
        {rows.map(({key,label,image,marked,Icon,actual,target},i)=>
          <button type="button" key={key} aria-pressed={pick===i} onClick={()=>select(i)} title={actual || target}>
            <span>{image ? <img src={icon(image)} alt=""/> : <Icon size={24}/>}</span>
            <b>{label}</b>{marked && <Check size={15} aria-label="Marcado"/>}
          </button>)}
      </div>
      <div className="arm-file">
        <label><Upload size={15}/>{sheet ? "Actualizar XML" : "Importar Monje de PoB2"}
          <input type="file" accept=".xml" onChange={async e=>{
            const file=e.target.files?.[0]; e.target.value="";
            if(!file) return;
            try {
              if(file.size>5000000) throw Error("El XML supera 5 MB.");
              save(readMonk(await file.text())); monk.showManual(true); setError("");
            } catch(err){setError(err instanceof Error ? err.message : "No se pudo leer el XML.");}
          }}/>
        </label>
        {monk.live ? <button type="button" onClick={()=>monk.showManual(true)}>Ver manual</button> : manual && <button type="button" onClick={()=>{save(null);setError("");}}><X size={15}/>Quitar ficha</button>}
      </div>
      {sync && <div className="arm-sync">
        {monk.live ? <><b>PoB2 automático · {sync.updatedAt && new Date(sync.updatedAt).toLocaleString("es-ES",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</b>
          <span>{note}</span>
          {monk.preview != null && <button className="link" onClick={()=>monk.setLevel(monk.live!.level)}>Salir de la vista previa · nivel {monk.live.level}</button>}</>
          : sync.sheet ? <button className="link" onClick={()=>monk.showManual(false)}>Volver a la ficha automática</button> : note}
      </div>}
      {error && <p role="alert">{error}</p>}
    </div>
    <div className="arm-detail" aria-live="polite">
      <small>{selected.label} · {palm ? "Palma" : "Campaña"}</small>
      <h2>{selected.target}</h2>
      <p>{selected.text}</p>
      {sheet && <p className="arm-real">Equipado en PoB2 · <b>{selected.actual || "Sin dato"}</b></p>}
      <div className="arm-actions">
        {selected.href && <a className="btn" target="_blank" rel="noreferrer" href={selected.href}>Buscar en trade2 <ArrowUpRight size={15}/></a>}
        {selected.action && <button type="button" className="btn ghost" aria-pressed={selected.marked} onClick={selected.action}>
          {selected.marked && <Check size={15}/>}{palm ? "Grupo revisado" : "Lo tengo"}</button>}
      </div>
      {sheet ? <>
        <div className="arm-stats">{[["Life","Vida"],["EnergyShield","Escudo"],...defenses,["ChaosResist","Caos"]].map(([key,label])=>
          <div key={key}><small>{label}</small><b>{sheet.stats[key]==null ? "—" : sheet.stats[key]+(key.endsWith("Resist")?"%":"")}</b></div>)}</div>
        {missing.length>0 && <p>Para llegar al 75 % · {missing.map(x=>x.label+" +"+x.missing+"%").join(" · ")}</p>}
        {sheet.nodes?.length ? <a className="link" href="#monje-mapas-arbol">Comparar pasivas en el árbol 1.0</a> : <p>Sin árbol 1.0 compatible en el XML.</p>}
        {sheet.level!==level && <button className="link" onClick={()=>monk.setLevel(sheet.level)}>Usar nivel {sheet.level} de la ficha</button>}
        <details><summary>Habilidades y asistencias del XML</summary><p>{sheet.skills.join(" · ") || "Sin gemas guardadas"}</p></details>
      </> : <div className="arm-tip"><strong>Compara con tu equipo</strong>
        <p>Guarda el personaje en Path of Building 2 e importa su XML. Verás las piezas equipadas, las gemas y las resistencias que te faltan.</p></div>}
      <p className="arm-note">{monk.live ? "Ficha privada de este PC. Cambiar el nivel solo modifica la vista previa." : "Solo en este navegador. La ficha conserva los valores guardados en PoB2 y no cambia tus marcas."}</p>
    </div>
  </section>;
}
