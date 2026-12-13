import { useEffect, useRef, useState, type FormEvent } from "react";
import { Activity, CircleDot, Flame, Pencil, Shield, Snowflake, Swords, X, Zap } from "lucide-react";
import type { ElementKey, Metric, Profile } from "../types";
import type { RouteState } from "../route";
import { elementName, elements, missing, upper } from "../market";
import { fmt, fmtDate, GameIcon } from "./ui";
import { Hover } from "./ItemTooltip";
import { Coin } from "./MarketUI";

const elementalIcons = { fire: Flame, cold: Snowflake, lightning: Zap, chaos: CircleDot };
export const metrics: Metric[] = ["es", "ehp", "dps"];
export const metricName = { es: "Escudo", ehp: "Aguante", dps: "Daño / s" };
export const metricHint = { es: "Escudo de energía (Energy Shield)", ehp: "Aguante efectivo (EHP)", dps: "Daño estimado por segundo (DPS)" };
const metricIcon = { es: Shield, ehp: Activity, dps: Swords };

export function Resistance({ kind, value }: { kind: ElementKey; value: number }) {
  const Icon = elementalIcons[kind], need = missing(value);
  return <div className={"resist " + kind} title={need ? `Te faltan ${need} puntos para ${upper} %` : "Objetivo alcanzado"}>
    <Icon size={17} strokeWidth={2.2} />
    <span>{elementName[kind]}</span>
    <div className="track"><i style={{ width: Math.min(100, Math.max(0, value * 100 / upper)) + "%" }} /></div>
    <strong className="num">{value} %</strong>
    <span className={"gap num" + (need ? "" : " up")}>{need ? "−" + need : "Tope"}</span>
  </div>;
}

export function ProfileBanner({ state, profile, edit, date }: {
  state: RouteState; profile: Profile; edit: () => void; date: string;
}) {
  const [charm, setCharm] = useState(false);
  const buff = charm && profile.coldBuff > 0;
  return <section className="banner character-banner" aria-label="Ficha del Liche">
    <img className="banner-art" src="./liche.webp" fetchPriority="high" width="1400" height="560" alt="" />
    <div className="banner-info">
      <div className="identity"><h1>Liche</h1>
        <button type="button" className="level" onClick={edit} title="Editar nivel o conectar el detector">
          Nivel {state.level} <Pencil size={12} />
        </button>
        <span className="stage">{state.current.label}</span>
      </div>
      <p className="skills">
        <Hover en="Essence Drain"><GameIcon slug="essence-drain" />Drenar esencia</Hover>
        <span className="cross">+</span>
        <Hover en="Contagion"><GameIcon slug="contagion" />Contagio</Hover>
      </p>
      <div className="stat-list">
        {metrics.map(key => {
          const Icon = metricIcon[key];
          return <div className={"stat " + key} key={key} title={metricHint[key]}>
            <span><Icon size={16} />{metricName[key]}</span>
            <strong className="num">{fmt(profile[key],0)}</strong>
          </div>;
        })}
      </div>
      <div className="profile-foot">
        <button className="link" onClick={edit}><Pencil size={13} /> Editar ficha</button>
        <span title="La ficha se actualiza a mano. El detector solo cambia el nivel y la zona.">
          {fmtDate(date)}{state.link === "on" ? " · Nivel conectado" : ""}
        </span>
      </div>
    </div>
    <div className="resists">
      <div className="res-head"><h2>Resistencias</h2><span>Objetivo {upper} %</span></div>
      {elements.map(k => <Resistance key={k} kind={k}
        value={k === "cold" && buff ? Math.min(upper, profile.cold + profile.coldBuff) : profile[k]} />)}
      {profile.coldBuff > 0 && <button className="charm" type="button" aria-pressed={buff} onClick={() => setCharm(!charm)}>
        <span className="switch" aria-hidden /><span>{buff ? "Con protección" : "Simular protección"} · +{profile.coldBuff} % frío</span>
      </button>}
    </div>
  </section>;
}

export function Editor({ profile, state, onSave, onClose, initial }: {
  profile: Profile; state: RouteState; onSave: (p: Profile) => void; onClose: () => void; initial: Profile;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(profile);
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = { ...draft };
    (Object.keys(draft) as (keyof Profile)[]).forEach(key => {
      if (form.has(key)) next[key] = Number(String(form.get(key)).replace(",", "."));
    });
    next.level = state.character?.level ?? next.level;
    if (!state.character) state.setLevel(next.level);
    state.setLang(form.get("lang") === "es" ? "es" : "en");
    onSave(next);
    onClose();
  };
  const field = (key: keyof Profile, label: string, min=0, max=99999999) =>
    <label key={key}>{label}
      {key === "budget"
        ? <input required name={key} type="text" inputMode="decimal" maxLength={10} pattern="[0-9]+([.,][0-9]+)?" defaultValue={draft[key]} />
        : <input required name={key} type="number" inputMode={min < 0 ? undefined : "numeric"} min={min} max={max}
          disabled={key === "level" && !!state.character}
          key={key === "level" ? state.character?.level : key}
          defaultValue={key === "level" && state.character ? state.character.level : draft[key]} />}
    </label>;
  return <dialog ref={ref} className="editor" aria-labelledby="editor-heading" onCancel={onClose}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <form onSubmit={submit} key={formKey}>
      <header><h2 id="editor-heading">Editar ficha</h2><button type="button" aria-label="Cerrar" className="icon-btn" onClick={onClose}><X size={18}/></button></header>
      <p className="muted small">Los cambios se guardan en este navegador. Solo el nivel y la zona pueden venir del juego.</p>
      <div className="fields">{field("level", "Nivel", 1, 100)}{field("budget", "Presupuesto en divinos")}</div>
      <div className="fields thirds">{metrics.map(k => field(k, metricName[k]))}</div>
      <fieldset><legend>Resistencias sin protección (%)</legend>
        <div className="fields fourths">{elements.map(k => field(k, elementName[k], -200, 300))}</div>
        <div className="fields">{field("coldBuff", "Frío temporal adicional",0,200)}</div>
      </fieldset>
      <div className="setting">
        <label htmlFor="market-lang">Idioma de trade2</label>
        <select id="market-lang" className="select" name="lang" defaultValue={state.lang}>
          <option value="en">Inglés</option><option value="es">Español</option>
        </select>
      </div>
      <div className="setting detector">
        <div><strong>Detector de nivel</strong>
        <p className="muted small" role="status">{state.link === "on" ? state.character ? "Conectado · Nivel " + state.level : "Conectado. Esperando una subida de nivel."
          : state.link === "waiting" ? "Buscando el detector…" : <>{state.link === "lost" && "Sin conexión. "}Abre <code>detector-nivel.cmd</code> en este PC.</>}</p>
        </div>
        <button className="btn ghost" type="button" onClick={() => state.setAuto(!state.auto)}>{state.auto ? "Desconectar" : "Conectar"}</button>
      </div>
      {state.characters.length > 1 && <select className="select" aria-label="Personaje local" value={state.selectedCharacter} onChange={e => state.selectCharacter(+e.target.value)}>
        {state.characters.map((c,i) => <option key={i} value={i}>{i+1} · {c.class} · Nivel {c.level}</option>)}
      </select>}
      <div className="editor-actions">
        <button className="link" type="button" onClick={() => {setDraft(initial); setFormKey(v => v+1);}}>Restaurar ficha inicial</button>
        <button type="submit" className="btn primary">Guardar ficha</button>
      </div>
    </form>
  </dialog>;
}

export function Budget({ budget, edit }: { budget: number; edit: () => void }) {
  return <button type="button" className="budget" onClick={edit} title="Editar presupuesto">
    <Coin value={budget} unit="divine" /><Pencil size={12} />
  </button>;
}
