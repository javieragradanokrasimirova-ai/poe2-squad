import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronRight, Minus, Plus, ScrollText, Upload, X } from "lucide-react";
import { art } from "../../art";
import { readMonk, defenses } from "../../monkProfile";
import { Hover } from "../shared/ItemTooltip";
import { fmt, fmtDate, onArrows } from "../shared/ui";
import type { WithBuild } from "./journey";

export function Picture({ name, size = 42, slot = false }: { name: string; size?: number; slot?: boolean }) {
  const src = art(name);
  return src ? <img className={slot ? "art-item" : "art-gem"} width={size} height={size} src={src} alt="" decoding="async" /> : null;
}
export function Entity({ es, en, inline = false }: { es: string; en: string; inline?: boolean }) {
  return <Hover en={en} className={inline ? "entity inline-name" : "entity"}><strong>{es}</strong> <span>({en})</span></Hover>;
}
export function Choice<T extends string>({ name, options, value, onChange, className = "" }: {
  name: string; options: readonly (readonly [T, ReactNode])[]; value: T; onChange: (v: T) => void; className?: string;
}) {
  return <div className={"choice " + className} role="group" aria-label={name} data-arrows onKeyDown={onArrows}>
    {options.map(([id, label]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{label}</button>)}
  </div>;
}
export function WeaponSwitch({ palm, set }: { palm: boolean; set: (value: boolean) => void }) {
  return <Choice name="Montaje de la guía" options={[["cross", "Ballesta"], ["palm", "Palma"]]}
    value={palm ? "palm" : "cross"} onChange={k => set(k === "palm")}/>;
}
export function CombatSwitch({ build }: WithBuild) {
  return <Choice name="Tipo de combate" options={[["groups", "Grupos"], ["boss", "Jefes"]]}
    value={build.boss ? "boss" : "groups"} onChange={k => build.setBoss(k === "boss")}/>;
}
export function PageHead({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return <div className="page-head"><div>{eyebrow && <span className="overline">{eyebrow}</span>}<h1>{title}</h1></div>
    {children && <div className="controls">{children}</div>}</div>;
}
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return <a className="path-link" href={href}>{children}<ChevronRight size={16}/></a>;
}
export function Mark({ active, onClick, name, on = "Lo tengo", off = "Lo tengo", compact = false }: {
  active: boolean; onClick: () => void; name: string; on?: string; off?: string; compact?: boolean;
}) {
  return <button type="button" className={"mark" + (compact ? " compact" : "")}
    aria-label={(active ? "Quitar marca de " : "Marcar ") + name} title={active ? "Quitar marca" : off}
    aria-pressed={active} onClick={onClick}><i>{active && <Check size={15}/>}</i>{!compact && (active ? on : off)}</button>;
}
export function Counter({ label, value, set, min, max }: {
  label: string; value: number; set: (n: number) => void; min: number; max: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <div className="number-control">
    <button type="button" aria-label={min ? "Bajar un nivel" : "Desmarcar el último punto"} disabled={value <= min}
      onClick={() => set(value - 1)}><Minus size={15}/></button>
    <input type="number" inputMode="numeric" min={min} max={max} aria-label={label}
      onFocus={e => e.currentTarget.select()} value={draft ?? value}
      onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); else if (e.key === "Escape") setDraft(null); }}
      onBlur={() => {
        if (draft && Number.isInteger(Number(draft))) set(Math.max(min, Math.min(max, Number(draft))));
        setDraft(null);
      }}
      onChange={e => {
        const raw = e.currentTarget.value, n = Number(raw);
        setDraft(raw);
        if (min>0 && raw && Number.isInteger(n) && n >= min && n <= max) set(n);
      }}/>
    <button type="button" aria-label={min ? "Subir un nivel" : "Marcar el siguiente punto"} disabled={value >= max}
      onClick={() => set(value + 1)}><Plus size={15}/></button>
  </div>;
}
export function Measure({ label, value, set, max = 3600, unit = "s" }: {
  label: string; value: number | null; set: (n: number | null) => void; max?: number; unit?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <label className="measure"><span>{label}</span>
    <span><input type="text" inputMode="decimal" maxLength={12} value={draft ?? value ?? ""} placeholder="—"
      aria-label={label} onFocus={e => e.currentTarget.select()} onBlur={() => setDraft(null)}
      onChange={e => {
        const raw = e.currentTarget.value;
        if (!/^\d*([.,]\d*)?$/.test(raw)) return;
        const n = Number(raw.replace(",", "."));
        setDraft(raw);
        set(n > 0 && n <= max ? n : null);
      }}/>{unit && <i>{unit}</i>}</span>
    {draft && Number(draft.replace(",", ".")) > max && <small role="alert">Máximo {fmt(max, 0)}</small>}
  </label>;
}
export function SheetStats({ build: { sheet, missing } }: WithBuild) {
  if (!sheet) return null;
  return <>
    <dl className="sheet-stats">{[["Life", "Vida"], ["EnergyShield", "Escudo"], ...defenses, ["ChaosResist", "Caos"]].map(([key, title]) =>
      <div key={key} data-stat={key}><dt>{title}</dt><dd>{sheet.stats[key] == null ? "—" : fmt(sheet.stats[key]) + (key.endsWith("Resist") ? " %" : "")}</dd></div>)}</dl>
    {missing.length > 0 && <p className="frost">Hasta el 75 % · {missing.map(x => x.label + " +" + fmt(x.missing) + " %").join(" · ")}</p>}
  </>;
}
export function Profile({ build }: WithBuild) {
  const { monk, sheet, manual, saveSheet, showProfile, level, lost } = build;
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const sync = monk.auto;
  const note = sync && ({
    ok: "Actualización cada 15 min mientras juegas", busy: "En pausa mientras PoB2 esté abierto", idle: "Juego cerrado",
    auth: "Vuelve a autorizar PoB2", limited: "El servidor ha pedido una pausa", failed: "No se pudo actualizar",
    version: "En pausa por un cambio de versión de PoB2", edited: "La copia automática se modificó a mano",
  })[sync.status];
  return <dialog className="profile-sheet folio" aria-labelledby="profile-title" ref={ref}
    onCancel={() => showProfile(false)} onClick={e => { if (e.target === e.currentTarget) showProfile(false); }}>
    <div className="sheet-inner">
      <div className="row-head"><h2 id="profile-title"><ScrollText size={20}/>Ficha de personaje</h2>
        <button type="button" className="square" aria-label="Cerrar ficha" onClick={() => showProfile(false)}><X size={20}/></button></div>
      {lost && <p className="warning-note">Conexión con el panel interrumpida. Se conserva la última lectura.</p>}
      <div className="sheet-status"><strong>{monk.live ? "PoB2 automático" : sheet ? "XML manual" : "Nivel manual"} · Nivel {sheet?.level ?? level}</strong>
        {sync && <p>{note}{sync.updatedAt && " · " + fmtDate(sync.updatedAt)}</p>}
        {monk.live && <button className="link" onClick={() => monk.showManual(true)}>Ver ficha manual</button>}
        {!monk.live && sync?.sheet && <button className="link" onClick={() => monk.showManual(false)}>Volver a la ficha automática</button>}
        {sheet && sheet.level !== level && <button className="link" onClick={() => monk.setLevel(sheet.level)}>Usar nivel {sheet.level} de la ficha</button>}
      </div>
      <SheetStats build={build}/>
      {sheet ? <>
        <div className="sheet-details"><TextLink href="?vista=monje#monje-armamento">{Object.keys(sheet.items).length} piezas equipadas</TextLink>
          <TextLink href="?vista=monje#monje-arbol">{sheet.nodes.length ? "Comparar el árbol 1.0" : "Sin pasivas 1.0 en la ficha"}</TextLink>
          <details><summary>Habilidades y asistencias ({sheet.skills.length})</summary><p>{sheet.skills.join(" · ") || "Sin gemas guardadas"}</p></details>
        </div></> : <p>Guarda el Monje (Monk) en Path of Building 2 e importa el XML para comparar equipo, resistencias, pasivas y gemas.</p>}
      <div className="controls">
        <label className="action upload"><Upload size={16}/>{sheet ? "Actualizar XML" : "Importar XML de PoB2"}
          <input type="file" accept=".xml" onChange={async e => {
            const file = e.target.files?.[0]; e.target.value = "";
            if (!file) return;
            try {
              if (file.size > 5000000) throw Error("El XML supera 5 MB.");
              const value = readMonk(await file.text());
              saveSheet(value); monk.showManual(true, value.level); setError("");
            } catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer el XML."); }
          }}/></label>
        {!monk.live && manual && <button type="button" className="quiet" onClick={() => { saveSheet(null); setError(""); }}>Quitar ficha</button>}
      </div>
      {error && <p className="warning-note" role="alert">{error}</p>}
      <p className="small-note">La importación conserva solo los campos de la ficha en este navegador. Tus marcas de equipo se mantienen aparte.</p>
    </div>
  </dialog>;
}
