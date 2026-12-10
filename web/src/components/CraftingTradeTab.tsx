import { useState } from "react";
import {
  Badge,
  Bullets,
  Card,
  Chips,
  Details,
  Empty,
  External,
  Search,
  Section,
  type Props,
} from "./shared";

export default function CraftingTradeTab({
  d,
  initialSub = 0,
  initialPillar = "Todos",
}: Props & { initialSub?: number; initialPillar?: string }) {
  const r = d.reports.tradePlaybook;
  const [sub, setSub] = useState(initialSub);
  const [pillar, setPillar] = useState(initialPillar);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");
  const searches = (d.liveSearches.searches ?? []).filter(
    (s) =>
      (pillar === "Todos" || s.pillar === pillar) &&
      (s.name + " " + s.filtersSummary)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function copy(id: string, value: unknown) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
      setCopied(id);
      setError("");
    } catch {
      setError(
        "No se pudo copiar. Abre «Ver JSON» y copia los filtros manualmente.",
      );
    }
  }
  const tabs = [
    `🔍 Trade2 Live Searches (${d.liveSearches.searches?.length ?? 0})`,
    `⚒️ Profit-Crafting 1.0 (${r.craftingRecipes?.length ?? 0})`,
    `📈 Especulación Días 1–3 (${r.earlyInvestments?.length ?? 0})`,
    "🏪 Merchant's Tabs & Oro",
  ];
  return (
    <>
      <div className="page-title">
        <h1>Crafting, Trade2 & Especulación</h1>
        <Badge>{d.liveSearches.league}</Badge>
      </div>
      <div className="subnav" role="group" aria-label="Vistas de comercio">
        {tabs.map((label, i) => (
          <button
            key={label}
            aria-pressed={sub === i}
            className={sub === i ? "active" : ""}
            onClick={() => setSub(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {sub === 0 && (
        <Section title="Búsquedas listas para Trade2">
          <div className="toolbar">
            <Chips
              label="Pilar"
              values={["Todos", "B", "C", "D"]}
              value={pillar}
              onChange={setPillar}
            />
            <Search
              label="Buscar base o filtro…"
              value={query}
              onChange={setQuery}
            />
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="grid three">
            {searches.map((s) => (
              <Card key={s.id}>
                <div className="row">
                  <Badge>Pilar {s.pillar}</Badge>
                  <Badge>{s.targetMaxPrice}</Badge>
                </div>
                <h3>{s.name}</h3>
                <div className="chips">
                  {(Array.isArray(s.filtersSummary)
                    ? s.filtersSummary
                    : s.filtersSummary?.split(/[;·]/)
                  )
                    .filter(Boolean)
                    .map((filter, i) => (
                      <Badge key={i}>{filter.trim()}</Badge>
                    ))}
                </div>
                <p className="callout gold">{s.goldCostWarning}</p>
                {s.requiresLaunch && !s.availableInSelectedLeague && (
                  <small className="red-text">
                    Pendiente del lanzamiento · no disponible en esta liga
                  </small>
                )}
                <div className="actions">
                  <External className="button primary" href={s.url}>
                    Abrir en Trade2 ↗
                  </External>
                  <button onClick={() => void copy(s.id, s.query)}>
                    {copied === s.id ? "✓ JSON copiado" : "Copiar JSON"}
                  </button>
                </div>
                <Details title="Por qué vigilarlo">
                  <p>{s.why}</p>
                </Details>
                <Details title="Ver JSON">
                  <pre>{JSON.stringify(s.query, null, 2)}</pre>
                </Details>
              </Card>
            ))}
          </div>
          {!searches.length && <Empty />}
        </Section>
      )}
      {sub === 1 && (
        <>
          <Section
            title="Profit-Crafting 1.0"
            note="Costes y ventas orientativos"
          >
            <div className="grid two">
              {r.craftingRecipes?.map((x) => (
                <Card key={x.id}>
                  <Badge>Coste de Oro · {x.goldCostLevel}</Badge>
                  <h3>{x.title}</h3>
                  <small>
                    {x.baseItem} ({x.englishBaseItem}) · {x.targetBuild}
                  </small>
                  <div className="comparison">
                    <div>
                      <small>Coste estimado</small>
                      <strong>{x.estimatedCost}</strong>
                    </div>
                    <span>→</span>
                    <div>
                      <small>Venta esperada</small>
                      <strong>{x.expectedSale}</strong>
                    </div>
                  </div>
                  <ol className="stepper">
                    {x.steps?.map((s, i) => (
                      <li key={i}>
                        <span>{i + 1}</span>
                        <p>{s}</p>
                      </li>
                    ))}
                  </ol>
                  <Details title="Rentabilidad y límites">
                    <p>{x.roiNotes}</p>
                  </Details>
                </Card>
              ))}
            </div>
          </Section>
          <Section title="Top 10 bases a vigilar">
            <Card>
              <div className="grid two">
                {r.pillars.C.top10BasesToWatch?.map((base, i) => (
                  <label className="checkline" key={i}>
                    <input type="checkbox" />
                    <span>{base}</span>
                  </label>
                ))}
              </div>
            </Card>
          </Section>
        </>
      )}
      {sub === 2 && (
        <>
          <Section title="Ventanas de inversión">
            <div className="grid four timeline">
              {r.pillars.D.timeline?.map((stage, i) => (
                <Card key={i}>
                  <span className="pillar-letter">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <p>{stage}</p>
                </Card>
              ))}
            </div>
          </Section>
          <Section title="Inversiones tempranas">
            <div className="grid three">
              {r.earlyInvestments?.map((x) => (
                <Card key={x.item}>
                  <Badge>{x.window}</Badge>
                  <h3>
                    {x.item} <small>({x.englishName})</small>
                  </h3>
                  <p className="callout">Salida: {x.targetHold}</p>
                  <Details title="Tesis de inversión">
                    <p>{x.whyBuyEarly}</p>
                  </Details>
                </Card>
              ))}
            </div>
          </Section>
        </>
      )}
      {sub === 3 && (
        <>
          <Section title="Pestañas de mercader (Merchant's Tabs)">
            <div className="grid two">
              {r.pillars.B.merchantTabPricingRules?.map((rule, i) => (
                <Card key={i}>
                  <Badge>Nivel {i + 1}</Badge>
                  <p>{rule}</p>
                </Card>
              ))}
            </div>
          </Section>
          <Section title="Umbrales de Oro">
            <div className="grid three">
              {r.goldManagementRules?.map((x) => (
                <Card key={x.rule}>
                  <Badge tone="gold">{x.threshold}</Badge>
                  <h3>{x.rule}</h3>
                  <Details title="Por qué importa">
                    <p>{x.rationale}</p>
                  </Details>
                </Card>
              ))}
            </div>
          </Section>
          <Details title="Tácticas de comercio">
            <Bullets items={r.pillars.B.tactics} />
          </Details>
        </>
      )}
    </>
  );
}
