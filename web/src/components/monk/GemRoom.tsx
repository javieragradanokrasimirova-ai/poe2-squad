import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, ExternalLink, LockKeyhole } from "lucide-react";
import { MONK_LINKS, MONK_SKILLS } from "../../monk";
import { ENDGAME_LINKS, LINEAGE_ADVICE, SPIRIT_NOTE, SUPPORTS, gemIssues, proofLabel } from "../../monkEndgame";
import { Hover, Line, useTooltipCards, type TooltipCard } from "../shared/ItemTooltip";
import { CopyName } from "../shared/MarketUI";
import { CombatSwitch, PageHead, Picture, TextLink, WeaponSwitch } from "./Common";
import { external, priceFor, sectionLink, type WithBuild } from "./journey";
import { setups } from "./loadout";
import "./gems.css";

type Setup = ReturnType<typeof setups>[number];
type Props = WithBuild & { hash: string; palm: boolean };
const issues = gemIssues();
const tag = { button: "Activa", spirit: "Espíritu", granted: "Ascendencia", optional: "Opcional" };
const note10: Record<string,string> = {
  "Tempest Bell": "En 1.0 la campana se rompe tras 5 impactos.",
  "Permafrost Bolts": "En 1.0 cuesta 6 de maná a nivel 1 y 44 a nivel 20.",
  "Charged Staff": "En 1.0 ya no le afectan los modificadores cuerpo a cuerpo.",
};
function SourceCard({ card, en }: { card?: TooltipCard; en: string }) {
  const changes = [...(card?.changes ?? []), ...(note10[en] ? [note10[en]] : [])];
  const lines = (values: string[]) => values.filter(line => !/^[a-z0-9_ ]+\s+\[\d+\]$/i.test(line))
    .map((text,i) => <p key={i}><Line text={text}/></p>);
  return <>
    {!!changes.length && <div className="version-facts"><b>Confirmado en 1.0</b>{lines(changes)}
      <a href={ENDGAME_LINKS.notes} {...external}>Notas oficiales <ExternalLink size={13}/></a></div>}
    {card ? <>
      <div className="gem-requirements">{lines(card.requirements)}</div>
      {card.description && <p className="gem-description"><Line text={card.description}/></p>}
      <details className="gem-source">
        <summary>Ficha de PoE2DB <ChevronDown size={16}/></summary>
        <p className="small-note">Puede incluir valores anteriores a 1.0. Prevalecen las notas oficiales.</p>
        <div>{lines([...card.properties,...card.implicits,...card.explicits])}</div>
        <a href={card.poe2dbUrl} {...external}>Abrir ficha original <ExternalLink size={14}/></a>
      </details>
    </> : <p className="small-note">Sin ficha local disponible. La propuesta de la guía sigue visible.</p>}
  </>;
}

function Details({ build, skill, part, palm, choose }: WithBuild & { skill: Setup; part: number; palm: boolean; choose: (part: number) => void }) {
  const cards = useTooltipCards();
  const link = skill.links[part];
  const item = link ?? skill;
  const support = link && SUPPORTS[link.en];
  const card = cards[item.en.toLowerCase()];
  const note = skill.swap && build.boss ? build.level >= 65 ? skill.swap.note
    : "Hasta el nivel 65 conserva Área magnificada II (Magnified Area II). Después puedes probar Asedio de Vorana (Vorana's Siege) en un jefe aislado."
    : skill.note;
  const quote = support?.lineage ? priceFor(build.data,item.en) : undefined;
  const gated = support?.level && support.level > build.level;
  return <aside className="gem-info folio" aria-label="Detalle de la gema" key={item.en}>
    <div className="gem-id">
      <Picture name={item.en} size={65}/>
      <div><small className="overline">{link ? "Asistencia " + (part+1) + (support?.lineage ? " · Linaje" : "") : tag[skill.kind]}</small>
        <h2>{item.es}</h2><span>({item.en})</span></div>
      <CopyName name={item.en}/>
    </div>
    <div className="gem-reading">
      {link && <button className="link" onClick={() => choose(-1)}><Picture name={skill.en} size={26}/>{skill.es}<ArrowRight size={14}/></button>}
      {gated && <p className="warning-note">Requiere nivel {support.level}. Deja este hueco para más adelante.</p>}
      {skill.level > build.level && <p className="small-note">La guía incorpora esta habilidad en el nivel {skill.level}.</p>}
      {note && (!link || skill.swap?.to === link.en) && <p className="skill-advice">{note}</p>}
      {support && <p className="support-categories">Categoría · {support.categories.join(" / ")}{support.lineage && " · Una vez por build"}</p>}
      {build.sheet && <p className="sheet-match">{build.sheet.skills.includes(item.en) ? "Aparece en PoB2." : "No figura con este nombre en PoB2."} La ficha no confirma los enlaces.</p>}
      {quote && <TextLink href={"?vista=comercio#precio-" + quote.id}>Ver precio y seguimiento</TextLink>}
      <SourceCard card={card} en={item.en}/>
      {skill.links.length > 0 && <div className="socket-order"><h3>Orden de asistencias</h3>
        {skill.links.map((s,i) => <button key={s.en} aria-pressed={i===part} onClick={() => choose(i)}>
          <i>{i+1}</i><Picture name={s.en} size={27}/><span>{s.es} <small>({s.en})</small></span>
        </button>)}</div>}
      <TextLink href={palm ? "#monje-mapas-jefes" : "#monje-guia-campana"}>Ver rotación</TextLink>
    </div>
  </aside>;
}

function Advice({ palm }: { palm: boolean }) {
  return <section className="folio folio-pad gem-notes">
    {palm ? <>
      <h2>Espíritu y linajes</h2><p>{SPIRIT_NOTE}</p>
      <p>Calidad al 20 % en Palma fragmentadora (Shattering Palm) y Báculo cargado (Charged Staff). Si faltan cargas, evita calidad en Regulación de cargas (Charge Regulation).</p>
      <div className="lineage-list">{LINEAGE_ADVICE.map(g => <article key={g.en}>
        <Picture name={g.en} size={44}/><div><h3>{g.es} <span className="en">({g.en})</span></h3>
          <small>{proofLabel[g.proof]}</small><p>{g.verdict}</p></div>
      </article>)}</div>
    </> : <>
      <h2>Cambio a bastón</h2>
      <div className="lineage-list">{MONK_SKILLS.filter(s => s.kind === "transition").map(g =>
        <article key={g.en}><Picture name={g.en} size={44}/><div><small>Desde el nivel {g.level}</small>
          <h3>{g.es} <span className="en">({g.en})</span></h3><p>{g.note}</p></div></article>)}</div>
      <TextLink href={sectionLink(true,"gemas")}>Ver el montaje de Palma</TextLink>
    </>}
    <div className="source-row"><a href={ENDGAME_LINKS.notes} {...external}>Notas oficiales 1.0</a>
      <a href={palm ? ENDGAME_LINKS.palm : MONK_LINKS.guide} {...external}>{palm ? "Palma en PoE2DB" : "Guía de campaña"}</a>
      {palm && <span>Propuesta de la guía a partir de fichas de liga. Rendimiento sin verificar.</span>}</div>
  </section>;
}
export default function GemRoom({ build, hash, palm: initial }: Props) {
  const [palm,setPalm] = useState(initial);
  const { level,boss,sheet } = build;
  const rows = setups(palm,boss,level);
  const [id, setId] = useState(() => rows.find(g => hash.endsWith("-" + g.id))?.id ?? rows[0].id);
  const [part, setPart] = useState(-1);
  const skill = rows.find(g => g.id === id) ?? rows[0];
  const inspector = useRef<HTMLDivElement>(null);
  const choose = (skillId: string, index: number) => {
    setId(skillId); setPart(index);
    if (window.matchMedia("(max-width: 930px)").matches)
      requestAnimationFrame(() => inspector.current?.scrollIntoView({block:"start"}));
    else inspector.current?.scrollTo({top:0});
  };
  useEffect(() => {
    if (boss && palm && id === "palm" && part === 2) inspector.current?.scrollTo({top:0});
  },[boss,palm,id,part]);
  const show = (next: boolean) => { setPalm(next); setId(next ? "palm" : "freeze"); setPart(-1); };
  return <div className="gem-room">
    <PageHead title="Gemas y asistencias" eyebrow={palm ? "Palma · 4 botones y 1 opcional" : "Campaña · Ballesta de hielo"}>
      <WeaponSwitch palm={palm} set={show}/><CombatSwitch build={build}/>
    </PageHead>
    <div className="gem-grid">
      <section className="gem-menu folio">
        <div className="gem-rule">{palm ?
          boss ? level >= 65 ? "Jefe aislado · Asedio de Vorana (Vorana's Siege) ocupa el tercer hueco de la palma." :
            "Hasta el nivel 65 mantén Área magnificada II (Magnified Area II) contra jefes." :
            "Grupos · Área magnificada II (Magnified Area II) en la palma. Si falta maná, retira primero la quinta asistencia." :
          boss ? level >= 22 ? "Marca al jefe, congela y cambia a fragmentación. Vuelve a escarcha cuando se descongele." :
            "Congela con escarcha y remata con fragmentación. Añade la señal desde nivel 22." :
            "Empieza con dos asistencias de izquierda a derecha. Usa las de grado I si aún no tienes las de grado II."}</div>
        {issues.length > 0 && <p className="warning-note">{issues.map(i => i.skill + " · " + i.problem).join(". ")}</p>}
        {rows.map((g, index) => <div key={g.id}>
          {palm && (index === 0 || index === 5) && <h3 className="gem-group">{index === 0 ? "Barra de combate" : "Espíritu y ascendencia"}</h3>}
          <div className="skill-row" data-selected={skill.id === g.id} data-early={g.level > level}>
            <button type="button" className="active-skill" aria-pressed={skill.id === g.id && part < 0} onClick={() => choose(g.id,-1)}>
              <span className="skill-frame"><Picture name={g.en} size={60}/></span>
              <span><strong>{g.es}</strong><span>({g.en})</span>
                <small>{g.level>level ? "Ruta · Nv. " + g.level + " · " : ""}{g.role}
                  {sheet?.skills.includes(g.en) && <Check size={14} aria-label="En la ficha"/>}</small></span>
            </button>
            {g.links.length > 0 ? <div className="gem-sockets" role="group" aria-label={"Asistencias de " + g.es}>
              {g.links.map((s,i) => {
                const late = (SUPPORTS[s.en]?.level ?? 1) > level;
                const changed = g.swap?.to === s.en;
                return <Hover key={s.en} en={s.en} childFocusable className="socket-hover">
                  <button type="button" className="gem-socket" data-swap={changed} data-late={late} aria-pressed={g.id === skill.id && i === part}
                    aria-label={g.es + " · " + (i+1) + " · " + s.es + " (" + s.en + ")"} onClick={() => choose(g.id,i)}>
                    <span><Picture name={s.en} size={44}/><i>{i+1}</i></span>
                    <b>{s.es}</b>{late && <small><LockKeyhole size={12}/>Nv. {SUPPORTS[s.en].level}</small>}
                  </button>
                </Hover>;
              })}
            </div> : <p className="unlinked">{g.note ?? "Sin asistencias propuestas."}</p>}
          </div>
        </div>)}
        <p className="gem-rule">{palm ? "Cada linaje se usa una sola vez. No repitas categoría en una misma habilidad." :
          "La quinta asistencia es opcional. Si juegas a distancia, prioriza Ataques rápidos II (Rapid Attacks II) sobre Combate cercano II (Close Combat II)."}</p>
      </section>
      <div className="gem-sidebar" ref={inspector}><Details build={build} skill={skill} part={part} palm={palm} choose={setPart}/></div>
    </div>
    <Advice palm={palm}/>
  </div>;
}
