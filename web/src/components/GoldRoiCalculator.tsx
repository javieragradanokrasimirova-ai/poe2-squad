import { useState } from "react";
import { fmt } from "./shared";

export default function GoldRoiCalculator({
  divineRate,
}: {
  divineRate: number;
}) {
  const [values, setValues] = useState({
    buy: 10,
    sell: 12,
    units: 10,
    gold: 10000,
    minutes: 5,
  });
  const valid =
    Object.values(values).every(Number.isFinite) &&
    values.buy > 0 &&
    values.sell >= 0 &&
    values.units > 0 &&
    values.gold > 0 &&
    values.minutes > 0 &&
    divineRate > 0;
  const profit = (values.sell - values.buy) * values.units;
  const div = profit / divineRate;
  const margin = ((values.sell - values.buy) / values.buy) * 100;
  const goldRoi = (div / values.gold) * 10000;
  const verdict = !valid
    ? "Completa los valores positivos"
    : margin >= 8 && goldRoi >= 0.12
      ? "RENTABLE ✅"
      : profit > 0 && goldRoi >= 0.06
        ? "JUSTO ⚠️"
        : "TRAMPA DE ORO ❌";
  const fields = [
    ["buy", "Precio compra (Ex)"],
    ["sell", "Precio venta (Ex)"],
    ["units", "Unidades"],
    ["gold", "Oro total (compra + venta)"],
    ["minutes", "Minutos activos"],
  ] as const;
  return (
    <article className="card calculator">
      <div className="row">
        <h2>Calculadora Gold-ROI</h2>
        <span className="badge">1 Div = {fmt(divineRate)} Ex</span>
      </div>
      <div className="input-grid">
        {fields.map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              min={key === "sell" ? 0 : 0.01}
              step="any"
              value={Number.isNaN(values[key]) ? "" : values[key]}
              onChange={(e) =>
                setValues({
                  ...values,
                  [key]: e.target.value === "" ? NaN : Number(e.target.value),
                })
              }
            />
          </label>
        ))}
      </div>
      <div className="metrics" aria-live="polite">
        <div>
          <small>Margen bruto</small>
          <strong>{valid ? fmt(margin) + "%" : "—"}</strong>
        </div>
        <div>
          <small>Beneficio neto · Ex / Div</small>
          <strong>{valid ? `${fmt(profit)} / ${fmt(div, 4)}` : "—"}</strong>
        </div>
        <div>
          <small>Div / hora activa</small>
          <strong>{valid ? fmt((div / values.minutes) * 60, 3) : "—"}</strong>
        </div>
        <div className="gold-metric">
          <small>Div / 10.000 Oro</small>
          <strong>{valid ? fmt(goldRoi, 3) : "—"}</strong>
        </div>
      </div>
      <p
        className={`verdict ${valid && margin >= 8 && goldRoi >= 0.12 ? "green" : valid && goldRoi >= 0.06 && profit > 0 ? "gold" : "red"}`}
      >
        {verdict}
      </p>
      <small>
        El neto resta la compra a la venta. El Oro se mide aparte: no tiene
        conversión negociable a Div. Cotizaciones, ejecución y costes deben
        confirmarse en el juego.
      </small>
    </article>
  );
}
