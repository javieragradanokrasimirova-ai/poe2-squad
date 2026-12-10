import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Badge,
  Card,
  fmt,
  goldColor,
  Section,
  useChecklist,
  WatchCards,
  type Navigate,
  type Props,
} from "./shared";

export default function OverviewTab({
  d,
  navigate,
}: Props & { navigate: Navigate }) {
  const { done, total } = useChecklist(d);
  const movers = d.opportunities.momentumMovers ?? [];
  const changes = [
    ...movers
      .filter((x) => x.sparklineChange7d > 0)
      .sort((a, b) => b.sparklineChange7d - a.sparklineChange7d)
      .slice(0, 6),
    ...movers
      .filter((x) => x.sparklineChange7d < 0)
      .sort((a, b) => a.sparklineChange7d - b.sparklineChange7d)
      .slice(0, 6),
  ];
  const urgent =
    d.reports.communityRadar.watchlist?.filter((x) => x.urgency === "Alta") ??
    [];
  const route = d.opportunities.triangularPaths?.[0];
  const spread = d.opportunities.directSpreads?.[0];
  const pillars = d.reports.tradePlaybook.pillars;
  return (
    <>
      <div className="page-title">
        <div>
          <small>TU PRÓXIMO PASO</small>
          <h1>¿Qué hago ahora?</h1>
        </div>
        <small>Datos: {new Date(d.generatedAt).toLocaleString("es-ES")}</small>
      </div>
      <div className="grid three action-grid">
        <Card className="accent">
          <Badge>01 · Tu starter #1</Badge>
          <h2>
            Liche ED/Contagion ·{" "}
            {d.reports.starterVerdict.recommendedBuild.activeButtons} botones
          </h2>
          <small>Liche (Lich) · Essence Drain / Contagion</small>
          <div className="row">
            <span>Maratón del viernes</span>
            <strong>
              {done}/{total}
            </strong>
          </div>
          <progress
            aria-label="Progreso del viernes"
            value={done}
            max={total || 1}
          />
          <button className="primary" onClick={() => navigate(4)}>
            Abrir guía del viernes →
          </button>
        </Card>
        <Card>
          <Badge>02 · Mejor arbitraje ahora</Badge>
          <h2>
            {route
              ? "+" + fmt(route.grossEdgePct) + "%"
              : spread
                ? fmt(spread.divergencePct) + "%"
                : "Sin señal"}
          </h2>
          <p>{route?.path?.join(" → ") ?? spread?.pair ?? "Esperando datos"}</p>
          <div className="chips">
            <Badge>
              Oro:{" "}
              {route?.goldEfficiency ?? spread?.goldEfficiency ?? "Sin datos"}
            </Badge>
            <Badge>Margen por validar</Badge>
          </div>
          <small>
            1 Div = {fmt(d.market.rates?.divineToExalted)} Ex /{" "}
            {fmt(d.market.rates?.divineToChaos)} Chaos
          </small>
          <button onClick={() => navigate(1)}>Calcular Gold-ROI →</button>
        </Card>
        <Card>
          <Badge>03 · Pulso del mercado</Badge>
          <h2>
            {urgent.length} <span className="muted">alertas urgentes</span>
          </h2>
          <p>
            {d.liveSearches.searches?.length ?? 0} búsquedas Trade2 preparadas
          </p>
          <small>
            {d.market.isPreLaunchFallback
              ? "Referencia Standard: confirma precios tras el lanzamiento."
              : "Comprueba la cotización antes de comprar."}
          </small>
          <button onClick={() => navigate(3, 0)}>Abrir Live Searches →</button>
        </Card>
      </div>
      <div className="grid two">
        <Section title="Top movers · 7 días" note="Subidas vs bajadas · %">
          <Card>
            <div className="chart tall">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={changes}
                  layout="vertical"
                  margin={{ left: 0, right: 24 }}
                >
                  <CartesianGrid stroke="#283043" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => fmt(v, 0) + "%"} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={115}
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v) =>
                      String(v).length > 18 ? String(v).slice(0, 17) + "…" : v
                    }
                  />
                  <ReferenceLine x={0} stroke="#94a3b8" />
                  <Tooltip
                    content={({ active, payload }) => {
                      const x = payload?.[0]?.payload as
                        (typeof movers)[number] | undefined;
                      return active && x ? (
                        <div className="chart-tooltip">
                          <strong>{x.name}</strong>
                          <p>{fmt(x.sparklineChange7d)}% · 7 días</p>
                          <p>
                            {fmt(x.valueDivine)} Div / {fmt(x.valueExalted)} Ex
                          </p>
                          <small>
                            Volumen: {fmt(x.volumeExalted)} Ex · ventana del
                            snapshot
                          </small>
                        </div>
                      ) : null;
                    }}
                  />
                  <Bar dataKey="sparklineChange7d" name="Cambio 7d" radius={3}>
                    {changes.map((x) => (
                      <Cell
                        key={x.id}
                        fill={x.sparklineChange7d >= 0 ? "#34d399" : "#f87171"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <small>
              La ventana de volumen no está especificada como 7d por la fuente.
            </small>
          </Card>
        </Section>
        <Section title="Mapa de oportunidades" note="Liquidez vs divergencia">
          <Card>
            <div className="chart tall">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  margin={{ top: 20, right: 15, bottom: 24, left: 0 }}
                >
                  <CartesianGrid stroke="#283043" />
                  <XAxis
                    type="number"
                    dataKey="volumeExalted"
                    name="Volumen"
                    tickFormatter={(v) =>
                      Intl.NumberFormat("es", { notation: "compact" }).format(v)
                    }
                    label={{
                      value: "Volumen · Ex",
                      position: "bottom",
                      fill: "#94a3b8",
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="divergencePct"
                    name="Divergencia"
                    unit="%"
                    width={65}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      const x = payload?.[0]?.payload as
                        | (typeof d.opportunities.directSpreads)[number]
                        | undefined;
                      return active && x ? (
                        <div className="chart-tooltip">
                          <strong>{x.pair}</strong>
                          <p>
                            {fmt(x.divergencePct)}% · {fmt(x.volumeExalted)} Ex
                          </p>
                          <Badge>Oro: {x.goldEfficiency}</Badge>
                          <p>{x.actionHint}</p>
                        </div>
                      ) : null;
                    }}
                  />
                  <Scatter data={d.opportunities.directSpreads ?? []}>
                    {d.opportunities.directSpreads?.map((x, i) => (
                      <Cell key={i} fill={goldColor(x.goldEfficiency)} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <div className="chips">
              {["Alta", "Media", "Baja"].map((x) => (
                <span key={x} style={{ color: goldColor(x) }}>
                  ● Oro: {x}
                </span>
              ))}
            </div>
          </Card>
        </Section>
      </div>
      <Section title="Señales urgentes" note="Solo las cuatro primeras">
        <WatchCards items={urgent.slice(0, 4)} />
        <button className="section-link" onClick={() => navigate(2, 2)}>
          Ver las {urgent.length} señales →
        </button>
      </Section>
      <Section title="Los cuatro pilares" note="Acceso directo a tu actividad">
        <div className="grid four">
          {Object.entries(pillars).map(([key, p], i) => {
            const count =
              key === "A"
                ? d.opportunities.directSpreads?.length
                : key === "C"
                  ? d.reports.tradePlaybook.craftingRecipes?.length
                  : key === "D"
                    ? d.reports.tradePlaybook.earlyInvestments?.length
                    : d.liveSearches.searches?.filter((x) => x.pillar === key)
                        .length;
            return (
              <button
                className="pillar card"
                key={key}
                onClick={() =>
                  key === "A"
                    ? navigate(1)
                    : navigate(3, i === 1 ? 0 : i === 2 ? 1 : 2, key)
                }
              >
                <span className="pillar-letter">{key}</span>
                <h3>{p.title}</h3>
                <small>{count ?? 0} oportunidades →</small>
              </button>
            );
          })}
        </div>
      </Section>
    </>
  );
}
