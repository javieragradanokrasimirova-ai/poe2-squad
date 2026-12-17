import { useState } from "react";
import { Hammer, Plus } from "lucide-react";
import type { Dashboard } from "../../types";
import { craftPlan, emptyCraft, type CraftInput } from "../../craft";
import { freshness } from "../../market";
import { useNow } from "../../clock";
import { useStored } from "../../store";
import { fmt } from "../shared/ui";
import "./marketIntel.css";

type NumberKey = Exclude<keyof CraftInput, "consumesBase">;
type Draft = Record<NumberKey, string> & { consumesBase: boolean };

const fields: [NumberKey, string, string?][] = [
  ["base", "Base (div)"], ["perTry", "Materiales por intento (div)"], ["chance", "Éxito por intento (%)"],
  ["sale", "Venta del objeto terminado (div)"], ["discount", "Rebaja para vender (%)"], ["salvage", "Venta de cada fallo (div)"],
  ["goldPerBase", "Oro por base", "p. ej. 4000"], ["goldPerTry", "Oro por intento", "p. ej. 4000"],
  ["minutesPerTry", "Minutos por intento"], ["budget", "Presupuesto (div)"],
];
const keys = fields.map(([k]) => k);
const blank: Draft = { ...Object.fromEntries(keys.map(k => [k, emptyCraft[k] ? String(emptyCraft[k]) : ""])) as Record<NumberKey, string>,
  consumesBase: emptyCraft.consumesBase };
const isDraft = (v: unknown): v is Draft => !!v && typeof v === "object" && typeof (v as Draft).consumesBase === "boolean"
  && keys.every(k => typeof (v as Draft)[k] === "string" && (v as Draft)[k].length <= 14);
const num = (raw: string) => Number(raw.replace(",", ".")) || 0;
const pct = (n: number | null) => n == null ? "—" : fmt(n * 100, 1) + " %";

export function CraftCalc({ data }: { data: Dashboard }) {
  const [draft, setDraft] = useStored<Draft>("fabricacion", blank, isDraft);
  const now = useNow();
  const set = (k: NumberKey, v: string) => { if (/^\d*([.,]\d*)?$/.test(v)) setDraft(d => ({ ...d, [k]: v })); };
  const input = { ...Object.fromEntries(keys.map(k => [k, num(draft[k])])), consumesBase: draft.consumesBase } as CraftInput;
  const r = craftPlan(input);

  const fresh = freshness(data.market, now) === "fresh";
  const materials = data.watch.filter(i => !["divine", "exalted", "chaos"].includes(i.id) && (i.valueDivine ?? 0) > 0);
  const [pick, setPick] = useState("");
  const [qty, setQty] = useState("1");
  const chosen = materials.find(i => i.id === pick);
  const add = () => {
    if (!chosen?.valueDivine) return;
    const total = num(draft.perTry) + chosen.valueDivine * num(qty);
    setDraft(d => ({ ...d, perTry: String(Math.round(total * 10000) / 10000) }));
  };

  return <section className="plate craft-calc" aria-label="Calculadora de fabricación">
    <div className="plate-head"><h2><Hammer/>Fabricación: margen y riesgo</h2>
      <button type="button" className="link" onClick={() => setDraft(blank)}>Vaciar</button></div>
    <div className="panel-body craft-grid">
      <div>
        <div className="fields">
          {fields.map(([k, label, hint]) => <label key={k}>{label}
            <input type="text" inputMode="decimal" maxLength={14} placeholder={hint ?? "0"} value={draft[k]} onChange={e => set(k, e.target.value)}/>
          </label>)}
        </div>
        <label className="craft-check"><input type="checkbox" checked={draft.consumesBase}
          onChange={e => setDraft(d => ({ ...d, consumesBase: e.target.checked }))}/>
          Un fallo inutiliza la base (cada intento necesita otra base)</label>
        <div className="craft-material">
          <span className="small muted">Sumar un material al coste por intento, a precio de índice:</span>
          <select className="select" aria-label="Material" value={pick} disabled={!fresh} onChange={e => setPick(e.target.value)}>
            <option value="">{fresh ? "Elige un material vigilado" : "Precios caducados: escribe el coste a mano"}</option>
            {materials.map(i => <option key={i.id} value={i.id}>{(i.nameEs ?? i.name) + " (" + i.name + ") · " + fmt(i.valueDivine, 3) + " div"}</option>)}
          </select>
          <input aria-label="Unidades por intento" type="text" inputMode="decimal" maxLength={6} value={qty}
            onChange={e => { if (/^\d*([.,]\d*)?$/.test(e.target.value)) setQty(e.target.value); }}/>
          <button type="button" className="icon-btn" disabled={!fresh || !chosen} onClick={add} title="Sumar al coste por intento" aria-label="Sumar al coste por intento"><Plus size={16}/></button>
        </div>
      </div>
      <div aria-live="polite">
        {!r.ok ? <p className="muted">Falta {r.missing.join(", ")}. Sin esos datos no hay cálculo.</p> : <>
          <p className={"craft-verdict " + (r.net >= 0 ? "up" : "down")}>
            {r.net >= 0 ? `De media ganas ${fmt(r.net, 2)} div por objeto terminado` : `De media pierdes ${fmt(-r.net, 2)} div por objeto terminado`}
            {r.margin != null && ` (${r.margin >= 0 ? "+" : ""}${fmt(r.margin, 1)} % sobre el coste)`}.
          </p>
          <dl className="net craft-net">
            <div><dt>Intentos esperados por éxito</dt><dd>{fmt(r.tries, 1)}</dd></div>
            {input.consumesBase && <div><dt>Bases esperadas</dt><dd>{fmt(r.bases, 1)}</dd></div>}
            <div><dt>Coste esperado por éxito</dt><dd>{fmt(r.costPerSuccess, 2)} div</dd></div>
            <div><dt>De ese coste, en fallos</dt><dd>{fmt(r.failCost, 2)} div</dd></div>
            <div><dt>Venta tras la rebaja</dt><dd>{fmt(r.netSale, 2)} div</dd></div>
            <div><dt>Venta mínima para no perder</dt><dd>{fmt(r.breakEvenSale, 2)} div</dd></div>
            <div><dt>Éxito mínimo para no perder</dt><dd>{r.breakEvenChance == null ? "Ninguno" : fmt(r.breakEvenChance, 1) + " %"}</dd></div>
            <div><dt>Oro esperado por éxito</dt><dd>{r.gold > 0 ? fmt(r.gold, 0) : "—"}</dd></div>
            <div><dt>Divinos por 10.000 de Oro</dt><dd>{fmt(r.perGold, 2)}</dd></div>
            <div><dt>Divinos por hora</dt><dd>{fmt(r.perHour, 2)}</dd></div>
            <div><dt>Para 90 % de lograr uno</dt><dd>{fmt(r.tries90, 0)} intentos · {fmt(r.cost90, 2)} div</dd></div>
            {r.budgetTries != null && <div><dt>Con tu presupuesto</dt>
              <dd>{fmt(r.budgetTries, 0)} intentos · {pct(r.chanceInBudget)} de lograr al menos uno</dd></div>}
          </dl>
          {r.loseAll != null && r.loseAll > .5 && <p className="warn small">Probabilidad de quedarte sin aciertos con esos intentos · {pct(r.loseAll)}.</p>}
          {r.breakEvenChance == null && <p className="warn small">Con este precio de venta ninguna probabilidad cubre los costes.</p>}
        </>}
        <ul className="list small muted craft-limits">
          <li>Supone intentos independientes con probabilidad constante. El presupuesto y el cálculo del 90 % excluyen la reventa de fallos.</li>
          <li>La probabilidad la pones tú y queda sin verificar si no viene de una fuente oficial.</li>
          <li>Un objeto raro no tiene índice: toma la venta de anuncios comparables (del 3.º al 5.º) y aplica la rebaja.</li>
          <li>Oro: pon el que muestra el juego en cada orden o compra. Sin Oro no se calcula la eficiencia.</li>
          <li>Los datos se quedan en este navegador.</li>
        </ul>
      </div>
    </div>
  </section>;
}
