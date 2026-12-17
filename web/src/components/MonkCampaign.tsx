import { useState } from "react";
import { ArrowRight, Check, ChevronRight, ExternalLink, Network, Play, ShoppingBag, Swords } from "lucide-react";
import { tradeUrl, useStored } from "../route";
import "./monk.css";

const guide = "https://mobalytics.gg/poe-2/profile/redviles-imzuh6/builds/1-0-new-fastest-twink-campaign-setup";
const tree = "https://poe.ninja/poe2/pob/2e322";
const gear: [number, string, string, string, string?][] = [
  [1, "Ballesta improvisada", "Makeshift Crossbow", "Para los primeros cuatro niveles. Aprovecha una del alijo si ya tienes una.", "Makeshift Crossbow"],
  [1, "Paso de siete leguas", "Seven-League Step", "40 % de velocidad de movimiento. Si se dispara el precio, usa las botas más rápidas que puedas llevar."],
  [1, "El errante", "The Wanderer", "Experiencia extra y sin penalización de movimiento por armadura. Activa los transportadores de paso para ganar defensas."],
  [1, "Corazón negro ×2", "Blackheart", "Compra dos. Daño añadido a los ataques y regeneración desde el primer pueblo."],
  [1, "Trenza de medianoche", "Midnight Braid", "Prioriza recuperación de maná y resistencias. Actualiza el frasco de maná en cada acto."],
  [1, "Sirviente del pintor", "Painter's Servant", "Opcional. Si tardas más en congelar por la conversión, usa guantes con daño de hielo añadido."],
  [5, "Rompemurallas", "Rampart Raptor", "Normal · 9 Fue / 9 Des. Busca cerca del 40 % de velocidad de ataque.", "Tense Crossbow"],
  [5, "Marca gris", "Greymake", "7 Fue / 7 Des. Elige atributos altos. Pierde un punto de cada atributo por nivel."],
  [8, "Sello firme", "Surefooted Sigil", "Vida, destreza y un metro más al rodar. Opcional si ya cubres atributos."],
  [27, "Emoción de acero", "Thrillsteel", "40 Fue sin Marca gris. Aporta ímpetu (Onslaught). Retrasa el cambio si desactiva gemas."],
  [38, "Rompemurallas", "Rampart Raptor", "Forjada · 39 Fue / 39 Des. Comprueba la base antes de pagar.", "Runeforged Tense Crossbow"],
  [55, "Rompemurallas", "Rampart Raptor", "Perfeccionada · 54 Fue / 54 Des. Para acabar la campaña con ballesta.", "Runemastered Tense Crossbow"],
  [55, "Pétalos del anochecer", "Eventide Petals", "Solo para el cambio a palma. Busca crítico alto. La versión normal ya concede Cénit de medianoche (Midnight Zenith)."],
];

const stages = [
  [1, "Del río al primer pueblo", "Usa el arma inicial hasta abrir el alijo. Equipa una ballesta de nivel 1 preparada con daño añadido y talla las dos municiones de grado 1. Pon ambas en la barra y deja accesible el disparo de ballesta."],
  [5, "Dispara en movimiento", "Equipa Rompemurallas y Marca gris. Tras recargar tienes una ventana sin consumo de munición. Barre los grupos hacia la salida y sigue corriendo. Reserva la detonación para enemigos que sobrevivan."],
  [8, "Más alcance al rodar", "Equipa Sello firme si necesitas destreza. Guarda una gema de espíritu de grado 4 para el heraldo y activa los transportadores de paso."],
  [10, "Encadena explosiones", "Activa Heraldo de hielo cuando tengas 30 de espíritu y una gema de espíritu de grado 4 o superior. Requiere 13 Des y 13 Int al inicio. Mata enemigos congelados para hacerlos añicos."],
  [22, "Acelera los jefes", "Añade Señal congelante (Freezing Mark), grado 7, con 24 Des y 24 Int. Úsala antes de congelar. Espera a que termine el beneficio antes de volver a marcar. Revisa los anillos por daño de hielo y rayo añadido a ataques."],
  [27, "Cambia el casco", "Comprueba tus atributos sin Marca gris antes de equipar Emoción de acero. Si falta fuerza, corrige primero los nodos de atributo. Mantén las gemas a un nivel que puedas usar."],
  [38, "Segunda ballesta", "Equipa la versión forjada de Rompemurallas. Comprueba resistencias y renueva los frascos. Al nivel 41 ya puedes probar Palma fragmentadora (Shattering Palm) con bastón, pero aún falta el amuleto."],
  [55, "Último tramo y transición", "Equipa la ballesta perfeccionada si vas a terminar a distancia. Para probar palma reúne antes el amuleto, un bastón con buen daño físico y crítico, y Campana de tempestad (Tempest Bell). Prueba un grupo y un jefe antes de devolver los puntos de proyectiles. Conserva el heraldo."],
] as const;

const gems = [
  ["Saetas de escarcha permanente", "Permafrost Bolts", "Congelar", [
    "Ataques rápidos II (Rapid Attacks II)", "Armamento elemental II (Elemental Armament II)", "Congelamiento (Freeze)", "Rebote II (Ricochet II)", "Mordida de hielo II (Ice Bite II)"]],
  ["Saetas de fragmentación", "Fragmentation Rounds", "Detonar", [
    "Armamento elemental II (Elemental Armament II)", "Concentración elemental (Elemental Focus)", "Área concentrada (Concentrated Area)", "Combate cercano II (Close Combat II)", "Ataques rápidos II (Rapid Attacks II)"]],
  ["Heraldo de hielo", "Herald of Ice", "30 de espíritu", [
    "Área magnificada II (Magnified Area II)", "Armamento elemental II (Elemental Armament II)"]],
] as const;

function icon(name: string) {
  return "./monk/" + name.replaceAll("'", "").replaceAll(" ", "_") + ".webp";
}

const external = { target: "_blank", rel: "noreferrer" };
const steps = ["Salida", "Ballesta", "Amuleto", "Heraldo", "Señal", "Ímpetu", "Forja", "Palma"];
const supplies = [
  ["Uncut Skill Gem", "Habilidad", "2 × nivel 1 · 1 × nivel 7", ""],
  ["Uncut Spirit Gem", "Espíritu", "1 × nivel 4", ""],
  ["Uncut Support Gem", "Asistencia", "12 × nivel 5", "uncut-support-gem-5"],
  ["Greater Jewellers Orb", "Joyero superior", "2 × cuatro huecos", "greater-jewellers-orb"],
];

export function MonkBanner() {
  return <section className="monk-banner">
    <div className="monk-art" aria-hidden="true"><img src={icon("Rampart Raptor")} alt=""/></div>
    <div><small>MONJE  /  CAMPAÑA  /  ACTOS 1–6</small>
      <h1>Ballesta de hielo</h1>
      <p>Congela en movimiento y detona de cerca. Después, da el salto a Palma fragmentadora.</p>
    </div>
    <nav aria-label="Recursos de campaña">
      <a {...external} href={tree}><Network size={17}/>Árbol del monje</a>
      <a {...external} href="https://youtu.be/5dKsjYox07U"><Play size={16}/>Ver vídeo</a>
    </nav>
  </section>;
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
  return <section className="mk-rotation">
    <div className="mk-bar"><h2>Rotación</h2><div className="mk-toggle">
      <button aria-pressed={!boss} onClick={() => setBoss(false)}>Grupos</button>
      <button aria-pressed={boss} onClick={() => setBoss(true)}>Jefes</button>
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

function SkillPlan({level}: {level: number}) {
  return <div className="mk-skills">
    <p>Coloca las asistencias de izquierda a derecha por prioridad. Empieza con dos, usa versiones I si te faltan grados y deja la quinta para cuando tengas hueco.</p>
    {gems.map(([es,en,role,links]) => <section key={en}>
      <div className="mk-skill"><img src={icon(en)} alt=""/><div><small>{role} · Nv. {en === "Herald of Ice" ? 10 : 1}</small>
        <h3>{es}</h3><span>{en}</span></div></div>
      <ol>{links.map((link, i) => {
        const [name, english] = link.slice(0,-1).split(" (");
        return <li key={link}><a {...external} href={"https://poe2db.tw/sp/" + english.replaceAll(" ", "_")}>
          <img src={icon(english)} alt=""/><small>{i+1}{i===4 ? " · Opcional" : ""}</small>
          <b>{name}</b><span>{english}</span></a></li>;
      })}</ol>
    </section>)}
    <section className="mk-extra">
      {[[22,"Freezing Mark","Señal congelante","24 Des · 24 Int. Espera al final del beneficio para volver a marcar."],
        [41,"Shattering Palm","Palma fragmentadora","Con bastón. Prueba los saltos antes de cambiar todo el árbol."],
        [55,"Tempest Bell","Campana de tempestad","Para la transición a bastón. Pruébala con el amuleto contra un jefe."]].map(([min,en,es,note]) =>
        <div key={en}><img src={icon(String(en))} alt=""/><small>{level >= Number(min) ? "Disponible" : "Próximo"} · Ruta nv. {min}</small>
          <h3>{es}</h3><span>{en}</span><p>{note}</p></div>)}
    </section>
    <p>Concentración elemental impide congelar con la habilidad asistida. Déjala en fragmentación. Si peleas a distancia, sustituye Combate cercano por Ataques rápidos.</p>
  </div>;
}

export function MonkCampaign({league}: {league: string}) {
  const [level,setLevel] = useStored("monk-level",1);
  const [owned,setOwned] = useStored<string[]>("monk-gear",[]);
  const [mode,setMode] = useState<"gear" | "skills">("gear");
  const [filter,setFilter] = useState("Todo");
  const index = stages.filter(([min]) => min <= level).length - 1;
  const [, title, description] = stages[index];
  const next = stages[index+1];
  const pending = gear.filter(([, ,en,,type])=>!owned.includes(type ?? en));
  const visible = gear.filter(([min,,en,,type]) => {
    if (filter === "Pendiente") return !owned.includes(type ?? en);
    if (filter === "Mi nivel") return min <= level &&
      !(en === "Greymake" && level >= 27) &&
      !(en === "Makeshift Crossbow" && level >= 5) &&
      !(en === "Rampart Raptor" && min !== (level >= 55 ? 55 : level >= 38 ? 38 : 5));
    return true;
  });
  return <div className="mk">
    <div className="mk-top">
      <section className="mk-route">
        <div className="mk-bar"><h2>Ruta por nivel</h2>
          <label>Nivel <input type="number" aria-label="Nivel del monje" min="1" max="70" key={level} defaultValue={level}
            onKeyDown={e=>{if(e.key==="Enter") e.currentTarget.blur()}} onBlur={e=>{const n=Math.min(70,Math.max(1,Math.trunc(Number(e.target.value)))); e.target.value=String(n); setLevel(n)}}/></label>
        </div>
        <div className="mk-steps">{stages.map(([min],i)=>
          <button key={min} aria-pressed={index===i} data-past={index>i} onClick={()=>setLevel(min)}>
            <b>{min}</b><span>{steps[i]}</span></button>)}</div>
        <input type="range" min="1" max="70" aria-label="Ajustar nivel" value={level} onChange={e=>setLevel(+e.target.value)}/>
        <h3>{title}</h3><p>{description}</p>
        {next && <button className="mk-next" onClick={()=>setLevel(next[0])}>Nv. {next[0]} · {next[1]} <ArrowRight size={15}/></button>}
      </section>
      <Rotation level={level}/>
    </div>
    <div className="mk-tools">
      <div className="mk-modes">
        <button aria-pressed={mode==="gear"} onClick={()=>setMode("gear")}><ShoppingBag size={18}/>Compras <span>{gear.length-pending.length}/{gear.length}</span></button>
        <button aria-pressed={mode==="skills"} onClick={()=>setMode("skills")}><Swords size={18}/>Gemas y asistencias</button>
      </div>
      {mode==="gear" && <div className="mk-toggle">{["Todo","Mi nivel","Pendiente"].map(f=>
        <button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>}
    </div>
    {mode==="gear" ? <>
      <progress aria-label="Compras preparadas" max={gear.length} value={gear.length-pending.length}/>
      <div className="mk-grid">
        {visible.map(([min,es,en,note,type])=>{
          const key=type ?? en, done=owned.includes(key);
          const base=en==="Makeshift Crossbow";
          const link=tradeUrl(league,"en",{status:{option:"securable"},name:base?undefined:en,type,stats:[]},min);
          const variant = min===5 ? "Normal" : min===38 ? "Forjada" : "Perfeccionada";
          return <article key={key} data-owned={done} data-weapon={!!type}>
            <div className="mk-portrait"><img src={icon(en)} alt=""/></div>
            <div className="mk-copy"><small>Nv. {min} · {base ? "Inicio" : type ? variant : en==="Eventide Petals" ? "Transición" : min>level ? "Más adelante" : "Disponible"}</small>
              <h3>{es}</h3><span>{en}{type && !base ? " · "+type : ""}</span></div>
            <p>{note}</p>
            <div className="mk-actions">
              <button aria-pressed={done} aria-label={"Marcar "+es+" nivel "+min} onClick={()=>setOwned(done?owned.filter(x=>x!==key):[...owned,key])}>
                <i>{done && <Check size={14}/>}</i>{done?"En el alijo":"Lo tengo"}</button>
              <a {...external} aria-label={"Comprar "+es+" nivel "+min} href={link}>Comprar <ExternalLink size={14}/></a>
            </div>
          </article>;
        })}
      </div>
      {!visible.length && <p className="mk-empty">Alijo completo. <button onClick={()=>setFilter("Todo")}>Ver todo el equipo</button></p>}
      <p>Marca las piezas preparadas en este navegador. Comprueba los requisitos tras añadir runas. Los enlaces abren el mercado en inglés con compra instantánea.</p>
    </> : <SkillPlan level={level}/>}
    <section className="mk-stock"><h2>Materiales para el alijo</h2>
      <div>{supplies.map(([en,es,amount,id])=><div key={en}>
        <img src={icon(en)} alt={en}/><div><b>{es}</b><span>{amount}</span>
          {id ? <a href={"?vista=comercio#precio-"+id}>Ver precio →</a> : <span>Mercado de divisas</span>}</div>
      </div>)}</div>
    </section>
    <details><summary>Pasivas, ascensión y cambio a bastón</summary>
      <p>Sigue el <a href={tree} {...external}>árbol del monje</a>. Asegura los atributos de la próxima ballesta y después prioriza velocidad de ataque, daño elemental de ataques y proyectiles. Mejora el frasco de maná en cada acto y revisa los anillos por daño añadido a ataques.</p>
      <p>Elige Artista marcial (Martial Artist) para terminar con palma. Reserva oro para sustituir los nodos exclusivos de ballesta. Mantén el heraldo, prueba primero el bastón contra un jefe y cambia a crítico cuando tengas equipo.</p>
    </details>
    <footer>Ruta adaptada de <a href={guide} {...external}>Redviles</a> · <a href="https://poe2db.tw/us/Rampart_Raptor" {...external}>Objetos e iconos de PoE2DB</a> · <a href="https://poe2-notas.pages.dev/ai/04-cambios-al-jugador.md" {...external}>Congelamiento en 1.0</a></footer>
  </div>;
}
