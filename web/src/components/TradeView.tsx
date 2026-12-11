import { ArrowDownRight, ArrowUpRight, ExternalLink, Minus } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Alert, Dashboard, MarketItem, TradeSearch } from "../types";
import { Bilingual, SectionHead, ago, fmt, fmtDate } from "./ui";

export const TRADE_SECTIONS = [
  ["avisos", "Avisos"],
  ["tasas", "Tasas"],
  ["partido", "Comprar y vender"],
  ["piezas", "Piezas del Liche"],
  ["precios", "Precios"],
  ["movimientos", "Movimientos"],
] as const;

export default function TradeView({ data }: { data: Dashboard }) {
  const { market } = data;
  return (
    <>
      <div style={{ paddingTop: 32 }}>
        {market.isPreLaunchFallback && (
          <p className="notice">
            Todavía no hay precios de <Bilingual text="Conquistadores de Wraeclast (Conquerors of Wraeclast)" />: las cifras son de la liga {market.league} y no valen para comprar. Cambian solas en cuanto haya mercado.
          </p>
        )}
      </div>
      <Alerts alerts={data.alerts} />
      <Rates data={data} />
      <Tactics />
      <Searches items={data.searches.items} league={data.searches.league} />
      <Watch items={data.watch} divine={market.rates.divineToExalted} />
      <Movers items={data.movers} />
    </>
  );
}

function Alerts({ alerts }: { alerts: Alert[] }) {
  return (
    <section className="section" id="avisos">
      <SectionHead kicker="Ahora mismo" title="Qué puedes aprovechar">Avisos de los chats de T3 Code. Los caducados desaparecen solos.</SectionHead>
      <div className="panel framed">
        {alerts.length === 0 && <p className="panel-body muted">Sin avisos activos.</p>}
        {alerts.map((a, i) => (
          <article key={a.id} className={`alert ${a.urgency}`} style={{ borderTop: i ? "1px solid var(--line)" : 0 }}>
            <span className="bar" aria-hidden="true" />
            <div>
              <div className="meta">
                <span className={`tag ${a.urgency}`}>Prioridad {a.urgency}</span>
                <span className="tag">{a.category}</span>
                {a.createdAt && <span className="tag" title={fmtDate(a.createdAt)}>{ago(a.createdAt)}</span>}
                {a.expiresAt && <span className="tag">Vale hasta {fmtDate(a.expiresAt)}</span>}
              </div>
              <h3><Bilingual text={a.title} /></h3>
              <p className="why"><Bilingual text={a.why} /></p>
              <p className="action"><Bilingual text={a.action} /></p>
            </div>
            <div className="alert-actions">
              {a.tradeUrl && <a className="btn" href={a.tradeUrl} target="_blank" rel="noreferrer">Abrir en trade2 <ExternalLink size={13} /></a>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Rates({ data }: { data: Dashboard }) {
  const { rates } = data.market;
  const divine = data.watch.find((w) => w.id === "divine");
  const series = (divine?.sparklineData ?? []).map((v, i, arr) => ({ day: i === arr.length - 1 ? "hoy" : `-${arr.length - 1 - i} d`, v }));
  return (
    <section className="section" id="tasas">
      <SectionHead kicker="Divisas" title="Tasas de cambio">Actualizado {ago(data.market.generatedAt)} · liga {data.market.league}</SectionHead>
      <div className="grid g3">
        <div className="panel framed rate-card">
          <p className="kicker">1 Orbe divino (Divine Orb)</p>
          <div className="big num"><img src="./icons/divine.webp" alt="" />{fmt(rates.divineToExalted)}<img src="./icons/exalted.webp" alt="Exaltados" /></div>
          <Change value={divine?.sparklineChange7d} />
          {series.length > 1 && (
            <div style={{ height: 90, marginTop: 6 }} aria-label="Variación del Orbe divino en los últimos 7 días">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 6, right: 4, bottom: 0, left: 4 }}>
                  <defs>
                    <linearGradient id="divFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#c9a35d" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#c9a35d" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" hide />
                  <YAxis hide domain={["dataMin", "dataMax"]} />
                  <Tooltip
                    cursor={{ stroke: "#4c3d2c" }}
                    contentStyle={{ background: "#0c0a08", border: "1px solid #7d6240", borderRadius: 3, color: "#ddd3c2", fontSize: 13 }}
                    labelStyle={{ color: "#a1957f" }}
                    formatter={(v) => [`${fmt(Number(v))} %`, "Variación"]}
                  />
                  <Area type="monotone" dataKey="v" stroke="#efd593" strokeWidth={2} fill="url(#divFill)" activeDot={{ r: 4, stroke: "#0a0806", strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="panel rate-card">
          <p className="kicker">1 Orbe divino (Divine Orb)</p>
          <div className="big num"><img src="./icons/divine.webp" alt="" />{fmt(rates.divineToChaos)}<img src="./icons/chaos.webp" alt="Caos" /></div>
          <p className="muted" style={{ fontSize: "0.9rem" }}>Orbes de caos (Chaos Orb) por divino.</p>
        </div>
        <div className="panel rate-card">
          <p className="kicker">1 Orbe de caos (Chaos Orb)</p>
          <div className="big num"><img src="./icons/chaos.webp" alt="" />{fmt(rates.chaosToExalted)}<img src="./icons/exalted.webp" alt="Exaltados" /></div>
          <p className="muted" style={{ fontSize: "0.9rem" }}>Exaltados (Exalted Orb) por caos. Útil para pagar los objetos del Liche sin gastar divinos.</p>
        </div>
      </div>
    </section>
  );
}

function Change({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className="delta faint">Sin histórico</span>;
  const Icon = value > 0.5 ? ArrowUpRight : value < -0.5 ? ArrowDownRight : Minus;
  return (
    <span className={`delta num ${value > 0.5 ? "up" : value < -0.5 ? "down" : ""}`} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
      <Icon size={14} />{value > 0 ? "+" : ""}{fmt(value)} % en 7 días
    </span>
  );
}

const BUYING = [
  "Paga las mejoras de campaña con Orbes exaltados (Exalted Orb) y guarda los divinos: en ligas anteriores subieron los primeros días.",
  "En compra instantánea el precio es fijo, pero cada anuncio cobra además su Oro (Gold). Míralo antes de pagar.",
  "Gemas sin tallar, runas y esencias se compran en el Mercado de Divisas (Currency Exchange), no en trade2.",
];

const SELLING = [
  "Busca objetos como el tuyo y ponlo al precio del tercero al quinto, no por debajo del primero. Si en la siguiente sesión sigue ahí, bájalo un 10–15 %.",
  "Deja las ventas puestas antes de salir: con una pestaña de mercader se vende aunque estés desconectado.",
  "Suele interesar a otros: niveles a hechizos de otros elementos, botas de 25 % o más con resistencias y joyería con resistencias, vida o Espíritu (Spirit).",
];

function Tactics() {
  return (
    <section className="section" id="partido">
      <SectionHead kicker="Sacarle partido" title="Comprar y vender">Criterios de partida; ajústalos con lo que veas en la liga.</SectionHead>
      <div className="grid g2" style={{ alignItems: "start" }}>
        {([["Al comprar", BUYING], ["Para financiarte", SELLING]] as const).map(([title, items]) => (
          <div className="panel panel-body" key={title}>
            <p className="kicker" style={{ marginBottom: 8 }}>{title}</p>
            <ul className="list">{items.map((t) => <li key={t}><Bilingual text={t} /></li>)}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Searches({ items, league }: { items: TradeSearch[]; league: string }) {
  const rares = items.filter((s) => s.pillar === "L");
  const uniques = items.filter((s) => s.pillar === "U");
  const Row = ({ s, unique }: { s: TradeSearch; unique?: boolean }) => (
    <div className={`search-row${unique ? " unique" : ""}`}>
      <div>
        <strong><Bilingual text={s.name} /></strong>
        <p>{s.filtersSummary}{s.targetMaxPrice ? ` · tope ${s.targetMaxPrice}` : ""}</p>
        <p className="faint" style={{ fontSize: "0.84rem" }}><Bilingual text={s.why} /></p>
      </div>
      {s.availableInSelectedLeague === false
        ? <span className="tag" title="Solo los ejemplares de la liga nueva tienen el cambio de 1.0">Desde el lanzamiento</span>
        : <a className="btn ghost" href={s.url} target="_blank" rel="noreferrer">Buscar <ExternalLink size={13} /></a>}
    </div>
  );
  return (
    <section className="section" id="piezas">
      <SectionHead kicker="trade2" title="Búsquedas del Liche">Abren pathofexile.com/trade2 con los filtros ya puestos en la liga {league}.</SectionHead>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="panel framed">
          <p className="kicker" style={{ padding: "16px 16px 4px" }}>Raros</p>
          {rares.map((s) => <Row key={s.id} s={s} />)}
        </div>
        <div className="panel framed">
          <p className="kicker" style={{ padding: "16px 16px 4px" }}>Únicos</p>
          {uniques.map((s) => <Row key={s.id} s={s} unique />)}
        </div>
      </div>
    </section>
  );
}

function Spark({ data }: { data?: number[] | null }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 70 + 1},${20 - ((v - min) / range) * 18}`).join(" ");
  const up = data[data.length - 1] >= data[0];
  return (
    <svg width="72" height="22" viewBox="0 0 72 22" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={up ? "#93c06f" : "#db6b5c"} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Price({ item, divine }: { item: MarketItem; divine: number }) {
  if (item.valueExalted >= divine * 0.5 && item.valueDivine) return <><span className="num">{fmt(item.valueDivine, 2)}</span> <span className="faint">div</span></>;
  return <><span className="num">{fmt(item.valueExalted)}</span> <span className="faint">ex</span></>;
}

const CATEGORY: Record<string, string> = { currency: "Divisa", runes: "Runa", delirium: "Delirio", uncutgems: "Gema", ritual: "Ritual", fragments: "Fragmento", essences: "Esencia", breach: "Grieta", expedition: "Expedición", abyss: "Abismo", soulcores: "Núcleo de alma", idols: "Ídolo" };

function Watch({ items, divine }: { items: MarketItem[]; divine: number }) {
  return (
    <section className="section" id="precios">
      <SectionHead kicker="Lo que usa tu build" title="Precios a vigilar">Divisas, runas, emociones para la unción y gemas sin tallar.</SectionHead>
      <div className="panel framed" style={{ overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th>Objeto</th><th>Tipo</th><th className="r">Precio</th><th className="r">7 días</th><th className="r" aria-label="Tendencia" /></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><span className="item-cell">{item.iconUrl ? <img src={item.iconUrl} alt="" loading="lazy" /> : <span style={{ width: 30 }} />}<span>{item.nameEs ?? item.name} {item.nameEs && <span className="en">({item.name})</span>}</span></span></td>
                <td className="muted">{CATEGORY[item.category] ?? item.category}</td>
                <td className="r"><Price item={item} divine={divine} /></td>
                <td className="r"><Change value={item.sparklineChange7d} /></td>
                <td className="r"><Spark data={item.sparklineData} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Movers({ items }: { items: MarketItem[] }) {
  return (
    <section className="section" id="movimientos">
      <SectionHead kicker="Mercado" title="Subidas y caídas">Lo que más se mueve en 7 días. Un pico sin volumen suele ser ruido: confirma en trade2 antes de vender.</SectionHead>
      <div className="panel framed" style={{ overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th>Objeto</th><th>Tipo</th><th>Señal</th><th className="r">Precio</th><th className="r">7 días</th><th className="r" aria-label="Tendencia" /></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><span className="item-cell">{item.iconUrl ? <img src={item.iconUrl} alt="" loading="lazy" /> : <span style={{ width: 30 }} />}{item.nameEs ?? item.name}</span></td>
                <td className="muted">{CATEGORY[item.category] ?? item.category}</td>
                <td><span className={`tag ${item.signal === "Spike" ? "media" : item.signal === "Dip" ? "alta" : ""}`}>{item.signal === "Spike" ? "Subida" : item.signal === "Dip" ? "Caída" : "Vigilar"}</span></td>
                <td className="r">{item.valueDivine && item.valueDivine >= 1 ? <><span className="num">{fmt(item.valueDivine, 2)}</span> <span className="faint">div</span></> : <><span className="num">{fmt(item.valueExalted)}</span> <span className="faint">ex</span></>}</td>
                <td className="r"><Change value={item.sparklineChange7d} /></td>
                <td className="r"><Spark data={item.sparklineData} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
