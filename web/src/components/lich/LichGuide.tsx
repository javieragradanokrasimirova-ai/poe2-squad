import { useEffect, useState } from "react";
import { ExternalLink, FlaskConical, Footprints, MousePointer2, Shield, ShieldOff, Swords, Skull } from "lucide-react";
import type { Character, Guide, Route } from "../../types";
import Today, { type PlayerPage } from "./Today";
import StageRoute from "./StageRoute";
import PassiveTree, { AscendancyTree, useTree } from "../shared/PassiveTree";
import { Bilingual, GameIcon, SectionHead, fmt, onArrows } from "../shared/ui";
import { Equipped, EquippedGems } from "./Loadout";
import { Hover } from "../shared/ItemTooltip";

export function CharacterPage(props: PlayerPage & { guide: Guide; route: Route }) {
  const { data, tab, hash, guide, route, state } = props;
  const profile = state.snapshot?.profile;
  switch (tab) {
    case "combate": return <><Overview guide={guide} /><Endgame guide={guide} /></>;
    case "arbol": return <TreeSection profile={profile} guide={guide} stageId={state.viewed.tree}
      focus={hash === "susurros" ? "47759" : hash.startsWith("pasiva-") ? hash.slice(7) : undefined}
      path={state.snapshot?.plan?.steps.find(s=>s.path)?.path}/>;
    case "gemas": return <>{profile && <EquippedGems profile={profile} guide={guide}/>}<Gems guide={guide} stageId={state.viewed.gems} /></>;
    case "equipo": return <>{profile && <Equipped profile={profile} plan={state.snapshot?.plan ?? null}/>}<Gear guide={guide} /><Defense guide={guide} /><Uniques guide={guide} /></>;
    case "etapa": return <StageRoute route={route} state={state} league={data.market.targetLaunchLeague} />;
    case "faq": return <>
      <div className="panel panel-body">
        <h2>{guide.build.nameEs}</h2><p className="muted">{guide.build.nameEn} · {guide.league}</p>
        <p style={{marginTop:10}}><Bilingual text={guide.summary} /></p>
      </div>
      <Faq guide={guide} /><PatchChanges guide={guide} />
    </>;
    default: return <Today {...props} />;
  }
}

const KEY_ICON: Record<string, typeof MousePointer2> = { "Clic izq.": MousePointer2, "Espacio": Footprints, "1": FlaskConical };

function Overview({ guide }: { guide: Guide }) {
  return (
    <section className="section" aria-label="Botones y rotación">
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="panel framed panel-body">
          <p className="kicker" style={{ marginBottom: 16 }}>Barra de habilidades</p>
          <div className="hotbar">
            {guide.hotbar.map((slot) => {
              const Fallback = KEY_ICON[slot.key] ?? Swords;
              return (
                <Hover as="div" className="slot" key={slot.key} en={slot.skillEn}>
                  <span className="slot-key">{slot.key}</span>
                  <span className={`slot-icon${slot.active ? " on" : ""}`}>
                    {slot.icon ? <GameIcon slug={slot.icon} alt="" /> : <Fallback size={26} strokeWidth={1.5} />}
                  </span>
                  <strong>{slot.skillEs}</strong>
                  <small>{slot.role}</small>
                </Hover>
              );
            })}
          </div>
          <div className="divider" />
          <div className="gem">
            <GameIcon slug="despair" size={36}/>
            <div><strong>E · Cuarta tecla para raros y jefes</strong><p className="muted"><Bilingual text="Desesperación (Despair) a mano si puedes mantener dos maldiciones. El aura aplica la otra. Con un solo hueco de maldición, usa el aura y tres teclas." /></p></div>
          </div>
          <div className="divider" />
          <p className="kicker" style={{ marginBottom: 10 }}>Siempre activas</p>
          <div style={{ display: "grid", gap: 12 }}>
            {guide.persistent.map((p) => (
              <div key={p.skillEn} className="gem" style={{ alignItems: "start" }}>
                <GameIcon slug={p.icon} size={36} />
                <div>
                  <PairNames es={p.skillEs} en={p.skillEn} />
                  <p className="muted" style={{ fontSize: "0.9rem" }}><Bilingual text={p.note} /></p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="grid" style={{ alignContent: "start" }}>
          <div className="panel panel-body">
            <p className="kicker" style={{ marginBottom: 12 }}>Rotación en mapas</p>
            <ol className="list numbered">{guide.rotation.mapping.map((s) => <li key={s}><Bilingual text={s} /></li>)}</ol>
          </div>
          <div className="panel panel-body">
            <p className="kicker" style={{ marginBottom: 12 }}>Rotación contra jefes</p>
            <ol className="list numbered">{guide.rotation.bossing.map((s) => <li key={s}><Bilingual text={s} /></li>)}</ol>
          </div>
          <div className="grid g2">
            <div className="panel panel-body">
              <p className="kicker" style={{ marginBottom: 12 }}>Puntos fuertes</p>
              <ul className="list good">{guide.strengths.map((s) => <li key={s}><Bilingual text={s} /></li>)}</ul>
            </div>
            <div className="panel panel-body">
              <p className="kicker" style={{ marginBottom: 12 }}>Puntos débiles</p>
              <ul className="list bad">{guide.weaknesses.map((s) => <li key={s}><Bilingual text={s} /></li>)}</ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Defense({ guide }: { guide: Guide }) {
  const d = guide.defense;
  return (
    <section className="section" id="defensa">
      <SectionHead kicker="Defensa" title="Escudo de energía con Vida eterna" />
      <div className="grid g2">
        <div className="panel framed panel-body">
          <div className="gem" style={{ marginBottom: 10 }}>
            <Shield size={22} className="es" strokeWidth={1.5} />
            <strong style={{ color: "var(--es)" }}><Bilingual text={d.choice} /></strong>
          </div>
          <p><Bilingual text={d.why} /></p>
          <div className="divider" />
          <p className="kicker" style={{ marginBottom: 10 }}>Reglas</p>
          <ul className="list">{d.rules.map((r) => <li key={r}><Bilingual text={r} /></li>)}</ul>
        </div>
        <div className="panel panel-body">
          <p className="kicker" style={{ marginBottom: 14 }}>Opciones descartadas</p>
          <div style={{ display: "grid", gap: 16 }}>
            {d.rejected.map((r) => (
              <div key={r.name} style={{ display: "grid", gridTemplateColumns: "22px 1fr", gap: 10 }}>
                <ShieldOff size={18} style={{ color: "var(--bad)", marginTop: 3 }} strokeWidth={1.5} />
                <div>
                  <strong><Bilingual text={r.name} /></strong>
                  <p className="muted" style={{ fontSize: "0.92rem" }}><Bilingual text={r.why} /></p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function TreeSection({ guide, stageId, focus, path, profile }: { guide: Guide; stageId: string; focus?: string; path?: string[]; profile?: Character | null }) {
  const { tree, img, error } = useTree();
  const actual = profile?.nodes;
  const [boss, setBoss] = useState(false);
  const t = guide.tree;
  const { checks, steps, alternative, sample } = guide.ascendancy;
  const fourth = boss ? alternative : steps[3];
  const life = profile?.metrics.life;
  const [shield, setShield] = useState("");
  const maximum = Number(shield || (actual?.includes(alternative.nodeId) && profile?.metrics.es) || 7000);
  useEffect(() => {
    // The full-size tree replaces a short loading placeholder above the anchor.
    if (tree && window.location.hash === "#ascendencia") document.getElementById("ascendencia")?.scrollIntoView();
  }, [tree]);
  return (
    <>
      <section className="section" id="arbol">
        <SectionHead kicker="Árbol de pasivas 1.0" title="Tu ruta por etapas">
          {actual ? "Tu foto y la ruta de la guía sobre el árbol oficial de GGG." : "Ruta orientativa sobre el árbol oficial de GGG."} Arrastra para moverte y usa la rueda para acercar.
        </SectionHead>
        <div className="map-route">
          <a className="link" href="#ascendencia">Comparar las dos rutas de la cuarta prueba</a>
          <details open={!focus && (stageId === "s4" || stageId === "s5")}>
            <summary>Si ya estás en mapas con vida baja (Low Life)</summary>
            <ol className="list numbered">
              {t.mapSteps.map(step => <li key={step.id}>
                {actual?.includes(step.id) && <span className="up">En tu foto · </span>}<Bilingual text={step.text}/>{" "}
                <a className="link" href={"#pasiva-" + step.id}>Ver en el árbol</a></li>)}
            </ol>
          </details>
        </div>
        {tree ? <PassiveTree actual={actual} focus={focus} path={path} guide={guide} tree={tree} img={img} stageId={stageId} /> : <div className="panel loading">{error ? `No se pudo cargar el árbol (${error}).` : "Cargando el árbol 1.0…"}</div>}
        <div className="grid g3" style={{ marginTop: 16 }}>
          <div className="panel panel-body">
            <p className="kicker" style={{ marginBottom: 10 }}>Cómo se reparte</p>
            <p><Bilingual text={t.summary} /></p>
            <p className="muted" style={{ marginTop: 10, fontSize: "0.92rem" }}><Bilingual text={t.attributes} /></p>
          </div>
          <div className="panel panel-body">
            <p className="kicker" style={{ marginBottom: 10 }}>Unción del amuleto</p>
            <div className="gem" style={{ alignItems: "start" }}>
              <GameIcon slug="growing-peril" size={40} />
              <div>
                <Hover en={t.anoint.nameEn}><strong style={{ color: "var(--gold-bright)" }}>{t.anoint.nameEs}</strong> <span className="en">({t.anoint.nameEn})</span></Hover>
                <p style={{ color: "var(--mod)", fontSize: "0.92rem", marginTop: 4 }}>{t.anoint.effect}</p>
              </div>
            </div>
            <p className="muted" style={{ marginTop: 10, fontSize: "0.9rem" }}>Receta: <Bilingual text={t.anoint.recipe} /></p>
            <p className="muted" style={{ marginTop: 6, fontSize: "0.9rem" }}><Bilingual text={t.anoint.when} /></p>
          </div>
          <div className="panel panel-body">
            <p className="kicker" style={{ marginBottom: 10 }}>No cojas</p>
            <ul className="list bad">
              {t.avoid.map((a) => (
                <li key={a.nameEn}>
                  <Hover en={a.nameEn}><strong>{a.nameEs}</strong> <span className="en">({a.nameEn})</span></Hover>
                  <p className="muted" style={{ fontSize: "0.9rem" }}><Bilingual text={a.why} /></p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <section className="section" id="ascendencia">
        <SectionHead kicker="Liche (Lich) · Puntos 7 y 8" title="Cuarta prueba con vida baja">
          <Bilingual text={guide.ascendancy.why} />
        </SectionHead>
        <div className="tabs fourth-choice" role="group" aria-label="Últimos dos puntos de ascendencia" data-arrows onKeyDown={onArrows}>
          {[steps[3], alternative].map((choice, i) => <button key={choice.nodeId} type="button"
            className={"tab" + (choice === fourth ? " active" : "")} aria-pressed={choice === fourth} onClick={() => setBoss(i === 1)}>
            <small>{i === 0 ? "Mapas · Recomendada" : "Jefe aislado · Alternativa"}{actual?.includes(choice.nodeId) && " · En tu foto"}</small>
            {choice.nameEs} <span className="en">({choice.nameEn})</span>
          </button>)}
        </div>
        <div className="panel panel-body fourth-detail" aria-live="polite">
          <div>
            <strong><Bilingual text={fourth.effect}/></strong>
            <p><Bilingual text={fourth.why}/></p>
            <p className="muted"><Bilingual text={boss ? checks.boss : checks.maps}/></p>
          </div>
          <div>
            {boss ? <>
              <label>Escudo máximo con la rama de jefe
                <input type="number" min="1" max="999999" step="1" value={shield}
                  placeholder={String((actual?.includes(alternative.nodeId) && profile?.metrics.es) || 7000)}
                  onChange={e => setShield(e.target.value)}/>
              </label>
              {Number.isInteger(maximum) && maximum > 0 && maximum <= 999999
                ? <p className="num">{!shield && !actual?.includes(alternative.nodeId) && "Ejemplo · "}
                  {fmt(maximum * .05, 1)} por hechizo · {fmt(maximum * .1, 1)} por pareja · {fmt(maximum * .125, 1)}/s de recarga base activa.</p>
                : <p className="warn">Indica el escudo máximo como número entero positivo.</p>}
            </> : <>
              <strong>Cuatro puntos para volver a recargar antes</strong>
              <p><Bilingual text="Con Barrera paciente (Patient Barrier) la espera de 5 s baja a 3,54 s con Eclosión de almas (Soul Bloom) y sus tres pasivas. El cálculo supone que no hay otros ajustes."/></p>
              <a className="link" href="#pasiva-51169">Ver la rama de recarga</a>
            </>}
            {life != null && life > 0 && <p className="small muted">Con {fmt(life, 0)} de vida máxima, el umbral es {fmt(Math.floor(life * 35 / 100), 0)} o menos.
              {actual?.includes("33570") && <> La base de maná es {fmt(life * .06, 1)}/s.</>} La foto no indica la vida actual.</p>}
          </div>
        </div>
        {tree ? <AscendancyTree actual={actual} guide={guide} tree={tree} img={img} boss={boss}/> :
          <div className="panel loading">{error ? "No se pudo cargar la ascendencia." : "Cargando la ascendencia…"}</div>}
        <div className="map-route">
          <p><Bilingual text={checks.test}/></p>
          <details>
            <summary>Qué eligen los Liches en poe.ninja</summary>
            <p className="muted"><Bilingual text={sample.note}/></p>
            {sample.groups.map(g => <div key={g.label} className="fourth-sample">
              <strong>{g.label}</strong>
              <div aria-hidden="true"><i style={{flex:g.maps}}/><i style={{flex:g.boss}}/><i style={{flex:g.other}}/></div>
              <p><span>{g.maps} con {steps[3].nameEs}</span> · <span>{g.boss} con {alternative.nameEs}</span>{g.other > 0 && <> · {g.other} con otra opción</>}</p>
            </div>)}
            <p><Bilingual text={sample.lowLife}/></p>
          </details>
        </div>
      </section>
    </>
  );
}

function Gems({ guide, stageId }: { guide: Guide; stageId: string }) {
  const stages = guide.gems.stages;
  const [active, setActive] = useState(stageId);
  useEffect(() => setActive(stageId), [stageId]);
  const stage = stages.find((s) => s.id === active) ?? stages[0];
  return (
    <section className="section" id="gemas">
      <SectionHead kicker="Gemas" title="Enlaces por etapa"><Bilingual text={guide.gems.rules} /></SectionHead>
      <div className="tabs" role="tablist" aria-label="Etapa de gemas" style={{ marginBottom: 14 }} data-arrows onKeyDown={onArrows}>
        {stages.map((s) => (
          <button key={s.id} type="button" role="tab" className="tab" aria-selected={s.id === stage.id} tabIndex={s.id === stage.id ? 0 : -1} onClick={() => setActive(s.id)}>
            {s.label}<small>{s.levels}</small>
          </button>
        ))}
      </div>
      <div className="panel framed panel-body" role="tabpanel">
        <div className="grid g2" style={{ gap: "0 36px" }}>
          {stage.setups.map((setup) => (
            <div className="setup" key={setup.skillEn + setup.note}>
              <GameIcon slug={setup.icon} size={48} />
              <div>
                <h3><PairNames es={setup.skillEs} en={setup.skillEn} /></h3>
                {setup.supports.length > 0 && (
                  <div className="supports">
                    {setup.supports.map((s) => (
                      <Hover className="gem" key={s.en} en={s.en}>
                        <GameIcon slug={s.icon} size={24} />
                        <span className="gem-name">{s.es}</span>
                        <span className="en">({s.en})</span>
                      </Hover>
                    ))}
                  </div>
                )}
                <p className="muted" style={{ fontSize: "0.92rem" }}><Bilingual text={setup.note} /></p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="muted" style={{ marginTop: 12 }}><strong style={{ color: "var(--text)" }}>Orden de subida:</strong> <Bilingual text={guide.gems.levelingOrder} /></p>
    </section>
  );
}

function Gear({ guide }: { guide: Guide }) {
  const g = guide.gear;
  return (
    <section className="section" id="equipo">
      <SectionHead kicker="Equipo" title="Qué buscar en cada pieza"><a href="?vista=comercio#comprar" className="btn">Comprar equipo</a></SectionHead>
      <div className="panel framed panel-body" style={{ marginBottom: 16, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: 20, alignItems: "center" }}>
        <div className="weapon-pair">
          <span className="item-frame"><GameIcon slug="staff" alt="Báculo" /></span>
        </div>
        <div>
          <p className="kicker">Arma recomendada</p>
          <h3 style={{ fontSize: "1.15rem", margin: "4px 0 6px" }}><Bilingual text={g.weaponChoice.pick} /></h3>
          <p><Bilingual text={g.weaponChoice.why} /></p>
          <p className="muted" style={{ marginTop: 6, fontSize: "0.92rem" }}><Bilingual text={g.weaponChoice.alternative} /></p>
        </div>
      </div>
      <div className="grid g3">
        {g.slots.map((slot) => (
          <article className="panel gear-card" key={slot.slot}>
            <div className="art"><GameIcon slug={slot.icon} /></div>
            <div>
              <h3>{slot.slot} <span className="en">({slot.slotEn})</span></h3>
              <p className="base"><Bilingual text={slot.base} /></p>
              <div className="mods">
                {slot.prefixes.length > 0 && <span className="label">Prefijos</span>}
                {slot.prefixes.map((m) => <span key={m}><Bilingual text={m} /></span>)}
                {slot.suffixes.length > 0 && <span className="label">Sufijos</span>}
                {slot.suffixes.map((m) => <span key={m}><Bilingual text={m} /></span>)}
              </div>
              <p className="prio"><span className="faint">Prioridad · </span>{slot.priority}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="panel panel-body">
          <div className="gem" style={{ marginBottom: 8 }}><GameIcon slug="iron-rune" size={28} /><p className="kicker">Runas</p></div>
          <p><Bilingual text={g.runes} /></p>
        </div>
        <div className="panel panel-body">
          <p className="kicker" style={{ marginBottom: 8 }}>Frascos, viales y amuleto</p>
          <p><Bilingual text={g.flasks} /></p>
        </div>
      </div>
    </section>
  );
}

function Uniques({ guide }: { guide: Guide }) {
  return (
    <section className="section" id="unicos">
      <SectionHead kicker="Únicos" title="Los que merecen la pena">Ninguno es obligatorio. La build arranca y llega a mapas con objetos raros.</SectionHead>
      <div className="grid g3">
        {guide.uniques.map((u) => (
          <article className="panel unique-card" key={u.nameEn}>
            <Hover as="div" className="art" en={u.nameEn}><GameIcon slug={u.icon} alt={u.nameEs} /></Hover>
            <div>
              <h3><Hover en={u.nameEn}>{u.nameEs}</Hover></h3>
              <p className="en">{u.nameEn} · {u.slot}</p>
              <div className="hero-tags" style={{ margin: "8px 0" }}>
                <span className={`tag ${/evita|trampa|cuidado/i.test(u.verdict) ? "media" : /objetivo|clave/i.test(u.verdict) ? "gold" : ""}`}>{u.verdict}</span>
                <span className="tag">{u.when}</span>
              </div>
              <p className="muted" style={{ fontSize: "0.92rem" }}><Bilingual text={u.why} /></p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Endgame({ guide }: { guide: Guide }) {
  const e = guide.endgame;
  return (
    <section className="section" id="mapas">
      <SectionHead kicker="Final del juego" title="Mapas, jefes y mejoras" />
      <div className="grid g3">
        <div className="panel panel-body">
          <div className="gem" style={{ marginBottom: 12 }}><Footprints size={18} style={{ color: "var(--gold)" }} /><p className="kicker">Mapas</p></div>
          <ul className="list">{e.mapping.map((s) => <li key={s}><Bilingual text={s} /></li>)}</ul>
        </div>
        <div className="panel panel-body">
          <div className="gem" style={{ marginBottom: 12 }}><Skull size={18} style={{ color: "var(--gold)" }} /><p className="kicker">Jefes</p></div>
          <ul className="list">{e.bossing.map((s) => <li key={s}><Bilingual text={s} /></li>)}</ul>
        </div>
        <div className="panel framed panel-body">
          <p className="kicker" style={{ marginBottom: 12 }}>Orden de mejoras</p>
          <ol className="list numbered">
            {[...e.upgrades].sort((a, b) => a.order - b.order).map((u) => (
              <li key={u.order}><strong><Bilingual text={u.item} /></strong><p className="muted" style={{ fontSize: "0.9rem" }}><Bilingual text={u.why} /></p></li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function PatchChanges({ guide }: { guide: Guide }) {
  const dps = guide.patchFacts.essenceDrainDps;
  return (
    <section className="section" id="cambios">
      <SectionHead kicker="Parche 1.0" title="Lo que cambia para el Liche" />
      <div className="grid g4" style={{ marginBottom: 16 }}>
        {dps.map((row) => {
          const delta = row.previous ? ((row.patch1 - row.previous) / row.previous) * 100 : 0;
          return (
            <div className="panel rate-card" key={row.gemLevel}>
              <p className="kicker">Drenar esencia · nivel {row.gemLevel}</p>
              <div className="big num">{fmt(row.patch1)}<span className="muted" style={{ fontSize: "0.9rem", fontFamily: "var(--font-body)" }}>daño/s</span></div>
              <p className="delta num" style={{ color: delta >= 0 ? "var(--good)" : "var(--bad)" }}>
                {delta >= 0 ? "+" : ""}{fmt(delta)} % frente a antes ({fmt(row.previous)})
              </p>
            </div>
          );
        })}
        <div className="panel rate-card">
          <p className="kicker">Lectura</p>
          <p className="muted" style={{ fontSize: "0.92rem" }}>Daño base de la gema por segundo. Algo menos al principio, bastante más con niveles altos: los niveles de gema valen más que nunca.</p>
        </div>
      </div>
      <div className="panel framed">
        {guide.patchFacts.changes.map((c, i) => (
          <div key={c.title} className="patch-change" style={{borderTop: i ? "1px solid var(--line)" : 0}}>
            <span className="tag" style={{ justifySelf: "start", alignSelf: "start" }}>{c.date}</span>
            <div>
              <strong style={{ color: "var(--gold-bright)" }}><Bilingual text={c.title} /></strong>
              <p className="muted" style={{ fontSize: "0.94rem" }}><Bilingual text={c.detail} /></p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Faq({ guide }: { guide: Guide }) {
  return (
    <section className="section" id="faq">
      <SectionHead kicker="Dudas" title="Preguntas frecuentes" />
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="panel">
          {guide.faq.map((f) => (
            <details className="faq" key={f.q}>
              <summary><Bilingual text={f.q} /></summary>
              <p><Bilingual text={f.a} /></p>
            </details>
          ))}
        </div>
        <div className="panel panel-body">
          <p className="kicker" style={{ marginBottom: 12 }}>Fuentes</p>
          <ul className="list">
            {guide.sources.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label} <ExternalLink size={12} style={{ display: "inline", verticalAlign: "-1px" }} /></a></li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** "Blasfemia + Desesperación" / "Blasphemy + Despair": one hover card per skill. */
function PairNames({ es, en }: { es: string; en: string }) {
  const esParts = es.split(/\s*[+/]\s*/);
  const enParts = en.split(/\s*[+/]\s*/);
  const sep = en.includes("/") ? " / " : " + ";
  if (esParts.length !== enParts.length) return <><span className="gem-name">{es}</span> <span className="en">({en})</span></>;
  return <>{enParts.map((name, i) => (
    <span key={name}>{i > 0 && <span className="faint">{sep}</span>}<Hover en={name}><span className="gem-name">{esParts[i]}</span> <span className="en">({name})</span></Hover></span>
  ))}</>;
}
