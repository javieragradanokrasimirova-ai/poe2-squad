import { useState } from "react";
import {
  Badge,
  Bullets,
  Card,
  Chips,
  Details,
  Empty,
  External,
  Pager,
  Search,
  Section,
  WatchCards,
  type Props,
} from "./shared";

export default function RadarTab({
  d,
  initialSub = 0,
}: Props & { initialSub?: number }) {
  const r = d.reports.communityRadar;
  const [sub, setSub] = useState(initialSub);
  const [urgency, setUrgency] = useState(initialSub === 2 ? "Alta" : "Todas");
  const [source, setSource] = useState("Todas");
  const [tag, setTag] = useState("Todos");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(12);
  const [watchPage, setWatchPage] = useState(0);
  const feed = (d.community.items ?? []).filter(
    (x) =>
      (source === "Todas" || x.source === source) &&
      (tag === "Todos" || x.tags?.includes(tag)) &&
      x.title.toLowerCase().includes(query.toLowerCase()),
  );
  const watch = (r.watchlist ?? []).filter(
    (x) => urgency === "Todas" || x.urgency === urgency,
  );
  const tabs = [
    `Hype & Trampas (${r.hypeBuilds?.length ?? 0})`,
    `Nichos 1.0 (${r.sleeperNiches?.length ?? 0})`,
    `Watchlist (${r.watchlist?.length ?? 0})`,
    `Feed Comunidad (${d.community.items?.length ?? 0})`,
  ];
  return (
    <>
      <div className="page-title">
        <h1>Radar Meta & Comunidad</h1>
        <Badge>Señales, no garantías</Badge>
      </div>
      <div className="subnav" role="group" aria-label="Vistas del radar">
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
        <Section
          title="Hype & trampas de precio"
          note="Distribución del riesgo"
        >
          <div className="risk-distribution">
            {["Alto", "Medio", "Bajo"].map((risk, i) => {
              const count =
                r.hypeBuilds?.filter((x) => x.trapRisk === risk).length ?? 0;
              return (
                <div
                  key={risk}
                  style={{
                    flex: Math.max(count, 1),
                    borderColor: ["#f87171", "#d4a24c", "#34d399"][i],
                  }}
                >
                  {risk}: <strong>{count}</strong>
                </div>
              );
            })}
          </div>
          <div className="grid two">
            {r.hypeBuilds?.map((x) => (
              <Card key={x.name}>
                <div className="row">
                  <Badge
                    tone={
                      x.trapRisk === "Alto"
                        ? "red"
                        : x.trapRisk === "Bajo"
                          ? "green"
                          : "gold"
                    }
                  >
                    Riesgo {x.trapRisk}
                  </Badge>
                  <small>{x.classAscendancy}</small>
                </div>
                <h3>{x.name}</h3>
                <div className="chips">
                  {x.inflatedItems?.map((item) => (
                    <Badge key={item} tone="gold">
                      Sobreprecio · {item}
                    </Badge>
                  ))}
                </div>
                <Details title="Impacto y creadores">
                  <p>{x.marketImpact}</p>
                  <small>{x.creators?.join(" · ")}</small>
                </Details>
              </Card>
            ))}
          </div>
        </Section>
      )}
      {sub === 1 && (
        <Section title="Nichos 1.0">
          <div className="grid two">
            {r.sleeperNiches?.map((x) => (
              <Card key={x.title}>
                <Badge>Oportunidad por validar</Badge>
                <h3>{x.title}</h3>
                <div className="chips">
                  {x.targetItems?.map((v, i) => (
                    <Badge key={v}>
                      {v} ({x.englishNames?.[i]})
                    </Badge>
                  ))}
                </div>
                <Details title="Catalizador y plan de acción">
                  <p>{x.patchTrigger}</p>
                  <p>{x.whyUndervalued}</p>
                  <p className="callout">{x.actionPlan}</p>
                </Details>
              </Card>
            ))}
          </div>
        </Section>
      )}
      {sub === 2 && (
        <Section title="Watchlist">
          <Chips
            label="Urgencia"
            values={["Todas", "Alta", "Media", "Baja"]}
            value={urgency}
            onChange={(v) => {
              setUrgency(v);
              setWatchPage(0);
            }}
          />
          <WatchCards items={watch.slice(watchPage * 8, watchPage * 8 + 8)} />
          <Pager
            count={watch.length}
            size={8}
            page={watchPage}
            setPage={setWatchPage}
          />
        </Section>
      )}
      {sub === 3 && (
        <Section title="Feed de comunidad" note={`${feed.length} entradas`}>
          <div className="toolbar">
            <Search
              label="Buscar noticia…"
              value={query}
              onChange={(v) => {
                setQuery(v);
                setLimit(12);
              }}
            />
            <select
              aria-label="Fuente"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setLimit(12);
              }}
            >
              <option>Todas</option>
              {[...new Set(d.community.items?.map((x) => x.source))].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
            <select
              aria-label="Etiqueta"
              value={tag}
              onChange={(e) => {
                setTag(e.target.value);
                setLimit(12);
              }}
            >
              <option>Todos</option>
              {[
                ...new Set(d.community.items?.flatMap((x) => x.tags ?? [])),
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="grid two">
            {feed.slice(0, limit).map((x, i) => (
              <Card key={x.url + i}>
                <div className="row">
                  <Badge>{x.source}</Badge>
                  <small>
                    {new Date(x.publishedAt).toLocaleDateString("es-ES")}
                  </small>
                </div>
                <h3>
                  <External href={x.url}>{x.title} ↗</External>
                </h3>
                <div className="chips">
                  {x.tags?.map((t) => (
                    <Badge key={t}>{t}</Badge>
                  ))}
                </div>
                <Details title="Leer resumen">
                  <p>{x.summary}</p>
                </Details>
              </Card>
            ))}
          </div>
          {!feed.length && <Empty />}
          {limit < feed.length && (
            <button
              className="section-link"
              onClick={() => setLimit(limit + 12)}
            >
              Cargar 12 más ({feed.length - limit} pendientes)
            </button>
          )}
          <Details title="Estado de las fuentes">
            <Bullets
              items={d.community.sourcesStatus?.map(
                (s) => `${s.source}: ${s.status} · ${s.items} entradas`,
              )}
            />
          </Details>
        </Section>
      )}
    </>
  );
}
