import { useEffect, useRef, useState, type FormEvent } from "react";
import { Activity, CircleDot, Flame, ChevronDown, Clock3, LockKeyhole, Monitor, Shield, Snowflake, Swords, X, Zap } from "lucide-react";
import type { ElementKey, Metric } from "../../types";
import { importCode, LOCAL_URL, local, type RouteState } from "../../route";
import { elementName, elements, missing, stale, upper } from "../../market";
import { ago, fmt, fmtDate, GameIcon } from "../shared/ui";
import { useNow } from "../../clock";
import { Hover } from "../shared/ItemTooltip";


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
    <span className={"gap num" + (need ? "" : " up")}>{need ? "−" + need : "Listo"}</span>
  </div>;
}

export function ProfileBanner({ state }: { state: RouteState }) {
  const profile = state.snapshot?.profile;
  const [charm, setCharm] = useState(false);
  const buffs = elements.filter(k => profile?.buffs[k]);
  return <section className="banner character-banner" aria-label="Ficha del Liche">
    <img className="banner-art" src="./liche.webp" fetchPriority="high" width="1400" height="560" alt="" />
    <div className="banner-info">
      <div className="identity"><h1>{profile && !profile.ascended ? "Bruja" : "Liche"}</h1>
        {state.automatic && <><span className="level">Nivel {state.level}</span><span className="stage">{state.current.label}</span></>}
      </div>
      <p className="skills">
        <Hover en="Essence Drain"><GameIcon slug="essence-drain" />Drenar esencia</Hover>
        <span className="cross">+</span>
        <Hover en="Contagion"><GameIcon slug="contagion" />Contagio</Hover>
      </p>
      {profile ? <>
        <div className="stat-list">
          {metrics.map(key => {
            const Icon = metricIcon[key];
            return <div className={"stat " + key} key={key} title={metricHint[key]}>
              <span><Icon size={16} />{metricName[key]}</span>
              <strong className="num">{fmt(profile.metrics[key],0)}</strong>
            </div>;
          })}
        </div>
        <div className="profile-foot">Estimaciones de Path of Building · Nivel {profile.level}
          {profile.nodes.includes("2999") && <> · Vida actual sin verificar</>}
        </div>
      </> : <p className="profile-foot">{local ? "Panel privado de este PC" : "Guía de campaña y mapas · Parche 1.0"}</p>}
    </div>
    {profile ? <div className="resists">
      <div className="res-head"><h2>Resistencias</h2><span>Objetivo {upper} %</span></div>
      {elements.map(k => <Resistance key={k} kind={k}
        value={profile.metrics[k] + (charm ? profile.buffs[k] : 0)} />)}
      {buffs.length > 0 && <button className="charm" type="button" aria-pressed={charm} onClick={() => setCharm(!charm)}>
        <span className="switch" aria-hidden /><span>{charm ? "Con vial" : "Sin vial · estimación"} · {buffs.map(k =>
          "+" + profile.buffs[k] + " % " + elementName[k].toLowerCase()).join(", ")}</span>
      </button>}
    </div> : <div className="resists intro-call">
      <h2>{local ? state.snapshot?.status.profile?.error ? "Ficha pendiente" : "Leyendo tu personaje…" : "Tu partida en este PC"}</h2>
      <p>{local ? "La guía y el mercado siguen disponibles mientras llega la foto del personaje." :
        "El equipo, las pasivas y tus próximos pasos solo se muestran en el panel privado."}</p>
      {!local && <a className="btn primary" href={LOCAL_URL} target="_blank" rel="noreferrer"><Monitor size={16}/>Abrir panel local</a>}
    </div>}
  </section>;
}

export function SyncStrip({state, show}: {state: RouteState; show: () => void}) {
  const now = useNow();
  const s = state.snapshot, p = s?.profile;
  const problem = state.lost || !!s?.hold || !!s?.cacheError || (p && s?.stale)
    || Object.values(s?.status ?? {}).some(value => !!value.error);
  const age = p?.snapshotAt ? "Foto de " + ago(p.snapshotAt, now) : p?.source === "manual"
    ? "Importada " + ago(p.checkedAt, now) : p ? "Fecha de foto desconocida" : "Esperando foto";
  return <button className={"sync-strip" + (problem ? " problem" : "")} onClick={show} type="button">
    <span><LockKeyhole size={14}/>{state.lost ? "Panel desconectado" : problem ? "Revisar actualización" : "Solo en este PC"}</span>
    <span className={p?.snapshotAt && stale(p.snapshotAt, 720) ? "warn" : ""}><Clock3 size={14}/>{age}</span>
    <span>{s?.detector.at && s.detector.level === state.level ? "Nivel del juego · " + ago(s.detector.at, now) :
      s?.detector.available ? "Sin subida reciente en el registro" : "Registro no disponible"}</span>
    <span className="sync-open">Estado y fuentes <ChevronDown size={15}/></span>
  </button>;
}

export function SyncDetails({state, close}: {state: RouteState; close: () => void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const s = state.snapshot, p = s?.profile, log = s?.detector;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const code = String(new FormData(form).get("code") || "");
    try {
      if (await importCode(code)) { form.reset(); setMessage("Importación lista. La ficha cambiará en unos segundos."); }
      else setMessage("Revisa el código de Path of Building 2 y la versión 1.0. Se conserva la última ficha.");
    } catch { setMessage("No se pudo contactar con el panel local."); }
  }
  return <dialog ref={ref} className="editor" aria-labelledby="sync-heading" onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="sync-detail">
      <header><h2 id="sync-heading">Estado y fuentes</h2><button className="icon-btn" type="button" onClick={close} aria-label="Cerrar"><X size={18}/></button></header>
      {state.lost && <p className="warn">Se perdió la conexión con este PC. Se muestra la última lectura.</p>}
      <p className="muted small">El panel consulta las fuentes mientras lo tienes abierto. Los avisos y los precios se actualizan por separado.</p>
      <div className="sync-row"><b>Nivel y zona · cada 2 s</b>
        <span>{!log?.available ? "No se encuentra el registro del juego." : log.at ? "Nivel " + log.level + " · " + fmtDate(log.at) :
          "Sin subidas registradas de este personaje en la liga."}</span>
        {log?.area && <span>Última zona del cliente · {log.area.code} · {fmtDate(log.area.at)}</span>}
      </div>
      {([["profile","Personaje · cada 30 min"],["ladder","Liches del mismo nivel · cada 30 min"],
        ["trade","Anuncios de trade2 · por turnos de 20 min"],["feed","Precios de liga · consulta cada 5 min"]] as const).map(([key,title]) => {
        const status = s?.status[key];
        return <div className="sync-row" key={key}>
          <b>{title}</b>
          {key === "profile" && p && <span>{p.snapshotAt ? "Foto de poe.ninja · " + ago(p.snapshotAt) + " (aprox.)" :
            p.source === "manual" ? "Código importado · " + fmtDate(p.checkedAt) : "Foto sin fecha indicada"}</span>}
          <span>{status?.busy ? "Consultando…" : status?.ok ? "Última consulta correcta · " + fmtDate(status.ok) : "Pendiente de lectura"}</span>
          {status?.error && <span className="warn">{status.error}{status.next ? " · Reintento " + fmtDate(status.next) : ""}</span>}
          {key === "trade" && s?.hold && <span className="warn">En pausa hasta {fmtDate(s.hold)} para respetar el límite compartido.</span>}
        </div>;
      })}
      {s?.cacheError && <p className="warn">No se ha podido guardar la última lectura en este PC.</p>}
      <p className="muted small">poe.ninja puede tardar horas en reflejar un cambio. El daño y el aguante son estimaciones. Para las resistencias descontamos el efecto base de los viales activos según PoE2DB. Confirma los valores en el juego.</p>
      <details className="faq">
        <summary>Importar una foto si falla la lectura</summary>
        <form onSubmit={submit}>
          <label htmlFor="pob">Pega el código de Path of Building 2 del Liche de Drenar esencia (Essence Drain) de esta liga. Solo se procesa en este PC.</label>
          <textarea id="pob" name="code" rows={3} maxLength={200000} spellCheck={false} required autoComplete="off"/>
          <button type="submit" className="btn">Importar en este PC</button>
          <p role="status">{message}</p>
        </form>
      </details>
    </div>
  </dialog>;
}
