import { useState } from "react";
import { Upgrade } from "../../Upgrade";
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Shield, ShoppingBag } from "lucide-react";
import { MONK_GEAR, kindLabel, monkQuery } from "../../monk";
import { ENDGAME_STAGES, GEAR_SLOTS, PURCHASES } from "../../monkEndgame";
import { tradeUrl } from "../../market";
import { PageHead, Picture, WeaponSwitch, Mark, Entity, SheetStats, TextLink } from "./Common";
import { external, itemLink, sectionLink, type Journey, type WithBuild } from "./journey";
import { PaperDoll } from "./PaperDoll";
import { outfit, type Outfit } from "./loadout";
import { alternatives, buyImage } from "./upgrades";
import "./armory.css";

type Props = WithBuild & { hash: string; palm: boolean };
const buyCampaign = (build: Journey, g: typeof MONK_GEAR[number]) => tradeUrl(build.league, "en", monkQuery(g), g.level);

export default function Armory({ build, hash, palm: first }: Props) {
  const [palm, setPalm] = useState(first);
  const rows = outfit(build,palm);
  const [picked, pick] = useState(() => rows.find(s => hash.endsWith("-" + s.key.replaceAll(" ", "-").toLowerCase()))?.key ?? rows[0].key);
  const selected = rows.find(s => s.key === picked) ?? rows[0];
  const { sheet, progress, missing } = build;
  return <div className="kit">
    <PageHead title="Equipo objetivo" eyebrow={palm ? "Palma y mapas" : "Campaña · Nivel " + build.level}>
      <WeaponSwitch palm={palm} set={setPalm}/>
      <a className="quiet" href={sectionLink(palm, "compras")}><ShoppingBag size={16}/>Lista de compras</a>
    </PageHead>
    <div className="kit-grid">
      <section className="folio kit-visual">
        <div className="row-head"><h2><Shield/>Objetivo de la guía</h2>
          <button type="button" className="link" onClick={() => build.showProfile(true)}>{sheet ? "Ficha · Nv. " + sheet.level : "Comparar con PoB2"}</button></div>
        <PaperDoll rows={rows} palm={palm} selected={picked} pick={pick}/>
        <div className="kit-foot">{sheet ? <SheetStats build={build}/> : <p>Selecciona una pieza para ver sus requisitos y alternativas. Las marcas son manuales.</p>}</div>
      </section>
      <section className="folio folio-pad item-inspector" aria-live="polite">
        <div className="item-head">
          {selected.icon && <Picture name={selected.icon} size={70} slot/>}
          <div><small className="overline">{selected.label} · {palm ? "Palma" : "Ballesta"}</small>
            <h2>{selected.name}</h2><span className="en">{selected.english && "(" + selected.english + ")"}</span></div>
        </div>
        {sheet && <p className="gear-equipped"><span>Equipado en PoB2</span> <b>{selected.actual || "Sin dato"}</b></p>}
        {palm && missing.length > 0 && ["rings","boots","chest","gloves"].includes(selected.group) &&
          <p className="small-note">Compara las resistencias de la pieza que sale con la nueva. La ficha solo confirma el total del personaje.</p>}
        {palm ? <PalmItem build={build} slot={selected}/> : <CampaignItem build={build} slot={selected}/>}
        <Upgrade key={selected.key + String(palm)} sheet={sheet}/>
      </section>
    </div>
    <div className="kit-bottom">
      <Improvements build={build} palm={palm}/>
      <section className="folio folio-pad kit-extras">
        {palm ? <>
          <h2>Runas y joyas</h2>
          {GEAR_SLOTS.filter(g => ["runes","jewels"].includes(g.id)).map(g => <article key={g.id}>
            <Picture name={g.id === "runes" ? "Iron Rune" : "Diamond"} size={42} slot/>
            <div><h3>{g.es}</h3><p>Nv. {g.steps[0][0].slice(1)} · {g.steps[0][1]}</p></div>
            <Mark name={g.es} active={progress.gear.includes(g.id)} compact onClick={() => build.mark("gear",g.id)}/>
          </article>)}
          <TextLink href="#monje-mapas-ascendencia">Consultar ascendencia</TextLink>
        </> : <>
          <h2>Antes de cambiar una pieza</h2>
          <p>Revisa los atributos sin el objeto que quitas. Confirma la base de la ballesta, los requisitos de las gemas y el Oro del anuncio.</p>
          <p>Guarda la ballesta al probar el bastón. Compara tus tiempos antes de devolver pasivas.</p>
          <TextLink href="#monje-mapas-transicion">Comparar las armas</TextLink>
        </>}
      </section>
    </div>
  </div>;
}

function CampaignItem({ build, slot }: WithBuild & { slot: Outfit[number] }) {
  const piece = slot.piece;
  const sequence = MONK_GEAR.filter(g => slot.campaign.includes(g.en));
  return <>
    <p>{piece?.note ?? "Puedes conservar tu equipo actual. El siguiente objetivo se indica por nivel."}</p>
    <div className="kit-sequence">
      {sequence.map(g => <article key={g.key} data-current={piece?.key === g.key}>
        <Picture name={g.en} size={42} slot/>
        <div><small>Nv. {g.level}{g.until && "–" + (g.until-1)} · {g.variant ?? kindLabel(g.kind)}</small>
          <Entity en={g.en} es={g.es}/>{g.base && g.en !== g.base && <p>{g.base}</p>}</div>
        <Mark compact active={build.monk.owned.includes(g.key)} name={g.es + " nivel " + g.level} onClick={() => build.monk.toggle(g.key)}/>
        <a className="square" title="Buscar en trade2" aria-label={"Buscar " + g.es + " nivel " + g.level} {...external} href={buyCampaign(build,g)}><ArrowUpRight size={17}/></a>
      </article>)}
    </div>
    {piece && <div className="controls">
      <a className="action" href={buyCampaign(build,piece)} {...external}>Buscar en trade2 <ArrowUpRight size={16}/></a>
      <Mark active={slot.marked} name={piece.es} onClick={slot.toggle!} on="En el alijo"/>
    </div>}
    <p className="small-note">La búsqueda usa el nivel de requisito de cada pieza. Confirma los filtros y el coste en el anuncio.</p>
  </>;
}

function PalmItem({ build, slot }: WithBuild & { slot: Outfit[number] }) {
  const { level, budget, league } = build;
  const steps = slot.groupData.steps;
  const step = steps.filter(([id]) => level >= ENDGAME_STAGES.find(s => s.id === id)!.level).at(-1) ?? steps[0];
  const alts = alternatives(slot);
  const suggested = slot.key === "Amulet" ? (budget.div >= 10 && level >= 65 ? 2 : budget.div === 1 ? 0 : 1)
    : budget.div < 10 || level < 55 ? 0 : budget.div >= 30 && level >= 65 ? 2 : 1;
  return <>
    <p className="slot-tip">Nv. {step[0].slice(1)} · {step[1]}</p>
    <div className="row-head"><h3>Alternativas</h3><TextLink href="#monje-mapas-compras">Presupuesto · {budget.label}</TextLink></div>
    <div className="kit-lanes">{alts.map((a,i) => {
      const early = a.purchase && a.purchase.level > level;
      const outside = a.purchase && a.purchase.tier > budget.div;
      return <article key={a.tier} data-suggested={i === suggested && !outside && !early}>
        <div><small>{a.tier}{early ? " · Nivel " + a.purchase!.level : outside ? " · Otra franja" :
          i===suggested ? " · Para comparar" : ""}</small>
          <strong>{a.title}</strong><p>{a.reason}</p></div>
        {a.variant && a.purchase ? early ? <a href={itemLink(a.purchase.id)} className="link">Ver ficha</a> :
          <a className="link" {...external} href={tradeUrl(league,"en",a.variant.query,level)} aria-label={"Buscar " + a.title + " en trade2"}>trade2 <ArrowUpRight size={15}/></a>
          : <span className="manual-lane">A mano</span>}
      </article>;
    })}</div>
    <div className="controls">
      {slot.buy && <a className="action" href={itemLink(slot.buy)}>Ver búsquedas y costes <ArrowRight size={16}/></a>}
      {slot.toggle && <Mark active={slot.marked} name={slot.groupData.es} off="Marcar grupo" on="Grupo revisado" onClick={slot.toggle}/>}
    </div>
    <p className="small-note">Ruta orientativa según el presupuesto, sin precio garantizado.
      {slot.group === "rings" ? " La marca abarca anillos y cinturón." : slot.group === "boots" ? " La marca abarca casco y botas." : ""}</p>
    {steps.length>1 && <details><summary>Todos los cambios por nivel</summary>
      {steps.map(([id,text]) => <p key={id}><b>Nv. {id.slice(1)}</b> · {text}</p>)}</details>}
    {slot.key === "Gloves" && <TextLink href={itemLink("maligaro")}>Alternativa · El virtuosismo de Maligaro (Maligaro's Virtuosity)</TextLink>}
  </>;
}

function Improvements({ build, palm }: WithBuild & { palm: boolean }) {
  const { plan, list, progress, level } = build;
  const goals = palm ? list.filter(g => !g.avoid && !progress.buys.includes(g.id) && !build.detected(g.id)
    && g.level <= level && g.id !== "maligaro" && !(g.id === "gloves" && progress.buys.includes("maligaro"))).map(p => ({
      key:p.id, es:p.es, en:p.en, reason:p.why, image:buyImage(p), href:itemLink(p.id),
    })) : [...plan.now,...plan.next].map(p => ({
      key:p.key, es:p.es, en:p.en, reason:p.note, image:p.en, href:sectionLink(false,"compras",p.key.replaceAll(" ","-")),
    }));
  const shown = goals.slice(0,4);
  return <section className="folio folio-pad kit-order">
    <div className="row-head"><h2>Prioridad de mejoras</h2><TextLink href={sectionLink(palm,"compras")}>Ver compras</TextLink></div>
    {shown.map((g,i) => <a href={g.href} key={g.key}>
      <b>{i+1}</b><Picture name={g.image} size={43} slot/>
      <span><strong>{g.es}</strong> <span className="en">({g.en})</span><small>{g.reason}</small></span><ChevronRight size={17}/>
    </a>)}
    {!shown.length && <p className="small-note"><Check size={16}/> Sin mejoras pendientes en la selección. Revisa las marcas o cambia de presupuesto.</p>}
  </section>;
}
