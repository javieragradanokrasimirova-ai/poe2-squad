import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { LichProgression } from "../types";
import { Badge, Bullets, Card, Details, Section, fmt, tooltipStyle } from "./shared";

export default function LichProgressionSection({ progression: p }: { progression?: LichProgression | null }) {
  const [selected, setSelected] = useState(0);
  if (!p) return <Card><h2>Mi Liche · Equipo y pasivas</h2><p>La ruta estará disponible cuando se actualice el informe.</p></Card>;
  const phase = p.phases[selected] ?? p.phases[0];
  const damage = p.patchFacts.essenceDrainDamagePerSecond;
  return (
    <div className="lich-progression">
      <Section title={p.title} note={`Parche ${p.patch} · Revisión ${p.reviewedOn}`}>
        <p>{p.build}</p>
        <p>{p.summary}</p>
        <div className="lich-route" role="group" aria-label="Etapa de progresión">
          {p.phases.map((step, index) => <button key={step.id} type="button" className={phase?.id === step.id ? "active" : ""} aria-pressed={phase?.id === step.id} aria-controls="lich-stage" onClick={() => setSelected(index)}><small>{String(index + 1).padStart(2, "0")}</small>{step.label}</button>)}
        </div>
        {phase && <Card className="accent">
          <div id="lich-stage" aria-live="polite" aria-atomic="true">
            <Badge>{phase.label}</Badge><h3 className="lich-goal">{phase.goal}</h3>
            <div className="lich-grid">
              <div><h3>Arma</h3><p>{phase.weapon}</p><small>Una sola arma principal por conjunto. Arranca con una varita (Wand) rara +1; prioriza Varita + Foco (Wand + Focus) al pasar a escudo de energía (Energy Shield). Un escudo (Shield) queda para comparar después con su ficha final.</small></div>
              <div><h3>Defensas</h3><p>{phase.gear}</p></div>
              <div><h3>Gemas · Máximo 5 acciones</h3><p>{phase.gems}</p><small>Efigie oscura (Dark Effigy) desde gema de grado 9. Sustituye el apoyo temporal de jefe; Desesperación (Despair) sustituye Contagio (Contagion) contra un jefe aislado. Reserva dos acciones para frasco de vida y esquiva.</small></div>
              <div><h3>Pasivas</h3><p>{phase.tree}</p><small>Los nodos normales son términos de búsqueda; recorrido y conexiones pendientes de verificar en el árbol de lanzamiento 1.0.</small></div>
            </div>
            <div className="lich-checkpoint"><h3>Punto de control</h3><p>{phase.checkpoint}</p></div>
          </div>
        </Card>}
      </Section>
      <Section title="Equipo por ranura" note="Compra para resolver la carencia actual">
        <div className="lich-grid">
          <Card className="accent"><h3>Runa de hierro (Iron Rune)</h3><p>{p.patchFacts.keyChanges[1]}</p></Card>
          <Card className="accent"><h3>Acritud (Acrimony)</h3><p>{p.patchFacts.keyChanges[4]}</p><small>Asistencia de grado 2; comprueba que sostienes el coste de maná.</small></Card>
        </div>
        <Details title="Ver prioridades de todas las ranuras">
          <div className="lich-grid">{p.gearBySlot.map(item => <div key={item.slot}><h3>{item.slot}</h3><p>{item.priority}</p></div>)}</div>
          <h3>Topes anunciados de niveles de hechizo</h3>
          <Bullets items={p.patchFacts.casterLevelCaps.map(item => `${item.slot}: +${item.allSpells} a todos los hechizos${item.specificTag === null ? "" : ` / +${item.specificTag} al tipo específico`}.`)} />
          <p className="muted">Valores anunciados: coteja los afijos finales del lanzamiento antes de comprar.</p>
        </Details>
      </Section>
      <Section title="Árbol y ascendencia" note="Ruta base de vida completa">
        <Card>
          <Badge>Árbol 1.0 · Verificación de lanzamiento pendiente</Badge>
          <p>{p.releaseNotes}</p>
          <h3>Primeros cuatro puntos</h3>
          <ol className="lich-ascendancy">{p.ascendancy.slice(0, 2).map(node => <li key={node.points}><strong>{node.points} · {node.name}</strong><p>{node.reason}</p></li>)}</ol>
          <div className="lich-grid">
            <div><h3>Últimos cuatro · Si el escudo aguanta</h3><p>{p.ascendancy.slice(2).map(node => node.name).join(" → ")}</p><Bullets items={p.ascendancy.slice(2).map(node => node.reason)} /></div>
            <div><h3>Últimos cuatro · Alternativa de maldiciones</h3><p>{p.curseAscendancyAlternative}</p><strong>Cacofonía incesante (Incessant Cacophony) requiere Rotura del alma (Rupture the Soul).</strong><p className="muted">Esta rama sustituye los últimos cuatro puntos de la ruta anterior.</p></div>
          </div>
          <Details title="Pasivas normales: términos para buscar"><Bullets items={p.passiveSearches} /><p>Referencias previas al estreno. Confirma efectos, ubicación, conexiones y coste en puntos en la exportación 1.0.</p></Details>
        </Card>
      </Section>
      <Section title="Únicos" note="Ventana de compra y motivo; precios de estreno pendientes">
        <Card className="accent"><h3>Varita y runa son objetos distintos</h3><p>Ramito de vida (Lifesprig) es la varita puente. Legado de Ramito de vida (Legacy of Lifesprig) es la runa: la revisión del 10 de diciembre eliminó su +2 a hechizos.</p></Card>
        <div className="lich-grid">{p.uniques.map(item => <Card key={item.name}><Badge>{item.timing}</Badge><h3 className="lich-goal">{item.name}</h3><p>{item.decision}</p></Card>)}</div>
      </Section>
      <Section title="Drenar esencia (Essence Drain) · Comparativa 1.0" note="Daño base degenerativo por segundo al mismo nivel de gema">
        <Card>
          <div className="lich-chart" role="img" aria-label="Comparativa de daño base anterior y parche 1.0. Valores exactos en la tabla siguiente.">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={damage} margin={{ top: 16, right: 12, left: 0, bottom: 8 }} accessibilityLayer>
                <CartesianGrid stroke="#283043" vertical={false} />
                <XAxis tick={{ fill: "#94a3b8" }} dataKey="gemLevel" tickFormatter={value => `Nv. ${value}`} />
                <YAxis tick={{ fill: "#94a3b8" }} width={48} tickFormatter={value => fmt(value, 0)} />
                <Tooltip contentStyle={tooltipStyle} formatter={value => fmt(Number(value), 1)} labelFormatter={value => `Nivel de gema ${value}`} />
                <Legend /><Bar dataKey="previous" name="Anterior" fill="#94a3b8" radius={[4, 4, 0, 0]} /><Bar dataKey="patch1" name="Parche 1.0" fill="#d4a24c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="table-wrap"><table><caption className="muted">Daño base degenerativo por segundo al mismo nivel de gema</caption><thead><tr><th>Nivel</th><th>Anterior</th><th>1.0</th><th>Cambio</th></tr></thead><tbody>{damage.map(row => <tr key={row.gemLevel}><th scope="row">{row.gemLevel}</th><td>{fmt(row.previous, 1)}</td><td>{fmt(row.patch1, 1)}</td><td>{row.patch1 >= row.previous ? "+" : ""}{fmt((row.patch1 / row.previous - 1) * 100, 1)} %</td></tr>)}</tbody></table></div>
          <p className="muted">Valores base de la gema; no representan el daño total de tu personaje.</p>
          <Details title="Otros cambios de parche"><Bullets items={p.patchFacts.keyChanges} /></Details>
        </Card>
      </Section>
      <Details title="Fuentes y verificación"><ul className="list">{p.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a></li>)}</ul></Details>
    </div>
  );
}
