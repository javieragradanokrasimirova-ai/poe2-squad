import { useState } from "react";
import { ChevronRight, ExternalLink, Minus, Plus } from "lucide-react";
import type { Route, RouteUnique } from "../types";
import { tradeUrl, type RouteState } from "../route";
import { Bilingual, GameIcon, SectionHead } from "./ui";
import { Hover } from "./ItemTooltip";

const DISMISSED_KEY = "poe2-squad-uniques-seen";

function readDismissed(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(DISMISSED_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export default function StageRoute({ route, state, league }: { route: Route; state: RouteState; league: string }) {
  const { level, current, viewed, lang } = state;
  const [dismissed, setDismissed] = useState(readDismissed);
  const [draft, setDraft] = useState<string | null>(null); // lets the level field be emptied while typing
  const indexOf = (id: string) => route.stages.findIndex((s) => s.id === id);
  const currentIndex = indexOf(current.id);
  const viewedIndex = indexOf(viewed.id);

  // Only show items the character can wear now; for a later stage, what it will be able to wear then.
  const cap = viewed.id === current.id || level >= viewed.levels[0] ? level : viewed.levels[1];

  // Highest Essence Drain gem the character can use; worth a line from act 3 on.
  const gem = viewedIndex >= 2 ? route.gem?.levels.filter(([, needs]) => needs <= cap).pop() : undefined;

  const unlocked = route.uniques.filter((u) => current.area !== "Map" && u.buy && u.level !== null && u.level >= 10 && level >= u.level && !dismissed.includes(u.nameEn));
  const dismiss = () => {
    const next = [...dismissed, ...unlocked.map((u) => u.nameEn)];
    setDismissed(next);
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
  };

  // "Puente" uniques stop mattering after act 4.
  const uniques = route.uniques.filter((u) => indexOf(u.from) <= viewedIndex + 1 && !(u.verdict === "Puente" && viewedIndex > 3));

  const status = (u: RouteUnique) => {
    if (!u.buy) return { text: "No lo compres todavía", tone: "media" };
    if (u.level !== null && level < u.level) return { text: `Podrás a nivel ${u.level}`, tone: "" };
    if (indexOf(u.from) > currentIndex) return { text: `Interesa desde: ${route.stages[indexOf(u.from)].label}`, tone: "" };
    return { text: u.level === null ? "Disponible" : "Ya puedes equiparlo", tone: "gold" };
  };

  return (
    <section className="section" id="etapa">
      <SectionHead kicker="Tu ruta" title="Qué hacer y qué comprar ahora">
        Ruta general de campaña y alternativas para mapas. <a href="?vista=comercio#comprar">Ver compras ajustadas a tu ficha</a>.
      </SectionHead>

      <div className="panel framed route-bar">
        <div>
          <label className="kicker" htmlFor="nivel">Tu nivel</label>
          <div className="stepper">
            <button type="button" className="icon-btn" aria-label="Bajar un nivel" disabled={!!state.character} onClick={() => { setDraft(null); state.setLevel(level - 1); }}><Minus size={15} /></button>
            <input id="nivel" type="number" min={1} max={100} value={draft ?? level} readOnly={!!state.character}
              onFocus={(e) => e.target.select()} onBlur={() => setDraft(null)}
              onChange={(e) => { setDraft(e.target.value); if (Number(e.target.value) >= 1) state.setLevel(Number(e.target.value)); }} />
            <button type="button" className="icon-btn" aria-label="Subir un nivel" disabled={!!state.character} onClick={() => { setDraft(null); state.setLevel(level + 1); }}><Plus size={15} /></button>
          </div>
        </div>
        <div className="route-here" aria-live="polite">
          <strong>Estás en: {current.label}</strong>
          <p className="muted"><DetectorStatus state={state} /></p>
        </div>
        <div className="route-actions">
          {state.characters.length > 1 && (
            <select className="select" aria-label="Personaje" value={state.selectedCharacter} onChange={(e) => state.selectCharacter(+e.target.value)}>
              {state.characters.map((c,i) => <option key={i} value={i}>{i+1} · {c.class} · Nivel {c.level}</option>)}
            </select>
          )}
          <button type="button" className={`btn${state.auto ? " ghost" : ""}`} onClick={() => state.setAuto(!state.auto)}>
            {state.auto ? "Desconectar" : "Conectar con el juego"}
          </button>
          <div className="segmented" role="group" aria-label="Idioma del mercado">
            <span className="faint">Mercado en</span>
            <button type="button" aria-pressed={lang === "en"} onClick={() => state.setLang("en")}>inglés</button>
            <button type="button" aria-pressed={lang === "es"} onClick={() => state.setLang("es")}>español</button>
          </div>
        </div>
      </div>

      {unlocked.length > 0 && (
        <div className="notice unlock" role="status">
          <span>
            <strong>Ya tienes nivel para: </strong>
            {unlocked.map((u, i) => <span key={u.nameEn}>{i > 0 && " · "}<Hover en={u.nameEn}>{u.nameEs}</Hover> <span className="en">({u.nameEn})</span></span>)}
          </span>
          <button type="button" className="btn ghost" onClick={dismiss}>Entendido</button>
        </div>
      )}

      <div className="tabs stage-tabs" role="tablist" aria-label="Etapa">
        {route.stages.map((s) => (
          <button key={s.id} type="button" role="tab" className={`tab${s.id === current.id ? " here" : ""}`} aria-selected={s.id === viewed.id} onClick={() => state.view(s.id === current.id ? null : s.id)}>
            {s.label}<small>{s.id === current.id ? "estás aquí" : s.area === "Map" ? `nivel ${s.levels[0]}+` : `nivel ${s.levels[0]}–${s.levels[1]}`}</small>
          </button>
        ))}
      </div>

      <div className="route-grid" role="tabpanel">
        <div className="panel panel-body">
          <p className="kicker" style={{ marginBottom: 8 }}>{viewed.label} · objetivo</p>
          <h3 className="route-goal"><Bilingual text={viewed.goal} /></h3>
          <ul className="list">{viewed.steps.map((s) => <li key={s}><Bilingual text={s} /></li>)}</ul>
          {gem && (
            <p className="gem-tip">
              <Bilingual text={`A nivel ${cap}, Drenar esencia (Essence Drain) admite la gema de nivel ${gem[0]} (pide ${gem[2]} de Inteligencia). Si la tuya va por detrás, súbela con una Gema de habilidad sin tallar (Uncut Skill Gem) de nivel ${gem[0]}: consulta su precio en el Mercado de Divisas (Currency Exchange).`} />
            </p>
          )}
          <div className="route-links">
            <a href="#gemas" className="btn ghost">Gemas de esta etapa <ChevronRight size={14} /></a>
            <a href="#arbol" className="btn ghost">Árbol de esta etapa <ChevronRight size={14} /></a>
          </div>
        </div>

        <div className="panel framed">
          <div className="panel-body" style={{ paddingBottom: 12 }}>
            <p className="kicker" style={{ marginBottom: 8 }}>Qué comprar</p>
            <p><Bilingual text={viewed.market} /></p>
            {viewed.buy.length > 0 && <p className="faint small">Comprueba el filtro de nivel máximo {cap} y los atributos de la pieza. Inicia sesión en el mercado antes de pulsar «Buscar»; si lo haces después, vuelve a pulsarlo.</p>}
            {viewed.buy.some((b) => b.asks.some((a) => a.includes("puntos de defensa"))) && <p className="faint small">{route.defenceNote}</p>}
          </div>
          {viewed.buy.map((b) => (
            <div className="buy-row" key={b.title}>
              <GameIcon slug={b.icon} size={40} />
              <div>
                <strong>{b.title}</strong>{b.optional && <span className="tag" style={{ marginLeft: 8 }}>opcional</span>}
                <p className="muted small"><Bilingual text={b.why} /></p>
                <p className="asks"><Bilingual text={b.asks.join(" · ")} /></p>
              </div>
              <div className="buy-actions">
                <a className="btn" href={tradeUrl(league, lang, b.query, cap)} target="_blank" rel="noreferrer">Buscar <ExternalLink size={13} /></a>
                <a className="wide-link" href={tradeUrl(league, lang, b.wide, cap)} target="_blank" rel="noreferrer">si no sale nada</a>
              </div>
            </div>
          ))}
          {viewed.buy.length > 0 && (
            <p className="faint small buy-check">Antes de pagar mira el Oro que cuesta ese anuncio, en qué moneda está, los requisitos de Fuerza y Destreza y si una runa engarzada es la que hace cumplir el filtro.</p>
          )}
        </div>
      </div>

      {uniques.length > 0 && (
        <div className="route-uniques">
          {uniques.map((u) => {
            const s = status(u);
            return (
              <article className="panel route-unique" key={u.nameEn}>
                <Hover as="div" className="art" en={u.nameEn}><GameIcon slug={u.icon} alt="" /></Hover>
                <div>
                  <h3><Hover en={u.nameEn}>{u.nameEs}</Hover></h3>
                  <p className="en">{u.nameEn}</p>
                  <span className={`tag ${s.tone}`}>{s.text}</span>
                  <p className="muted small">{u.verdict} · <Bilingual text={u.when} /></p>
                  {u.buy && <a className="wide-link" href={tradeUrl(league, lang, lang === "es" ? u.queryEs : u.query)} target="_blank" rel="noreferrer">Ver precios <ExternalLink size={11} /></a>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function DetectorStatus({ state }: { state: RouteState }) {
  if (state.link === "off") return <>Pon tu nivel a mano, o abre <code>detector-nivel.cmd</code> en este PC y pulsa «Conectar con el juego».</>;
  if (state.link === "waiting") return <>Buscando el detector…</>;
  if (state.link === "lost") return <>No encuentro el detector. Abre <code>detector-nivel.cmd</code> y, si el navegador pide permiso para acceder a este equipo, acéptalo.</>;
  if (!state.character) return <>Detector conectado. Todavía no ha visto subir de nivel a tu Bruja.</>;
  return <>Nivel {state.character.level} detectado en el juego.</>;
}
