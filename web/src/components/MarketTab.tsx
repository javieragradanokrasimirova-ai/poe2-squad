import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import GoldRoiCalculator from "./GoldRoiCalculator";
import {
  Badge,
  Card,
  Chips,
  Details,
  Empty,
  fmt,
  Pager,
  RouteCards,
  Search,
  Section,
  tooltipStyle,
  type Props,
} from "./shared";

export default function MarketTab({ d }: Props) {
  const [query, setQuery] = useState("");
  const [gold, setGold] = useState("Todas");
  const [sort, setSort] = useState<"score" | "volumeExalted" | "divergencePct">(
    "score",
  );
  const [desc, setDesc] = useState(true);
  const [page, setPage] = useState(0);
  const [all, setAll] = useState(false);
  const [category, setCategory] = useState("Todas");
  const [asset, setAsset] = useState("");
  const [assetPage, setAssetPage] = useState(0);
  const [moverPage, setMoverPage] = useState(0);
  const spreads = (d.opportunities.directSpreads ?? [])
    .filter(
      (x) =>
        x.pair.toLowerCase().includes(query.toLowerCase()) &&
        (gold === "Todas" || x.goldEfficiency === gold),
    )
    .sort((a, b) => (a[sort] - b[sort]) * (desc ? -1 : 1));
  const assets = (d.market.items ?? []).filter(
    (x) =>
      (category === "Todas" || x.category === category) &&
      x.name.toLowerCase().includes(asset.toLowerCase()),
  );
  const movers = d.opportunities.momentumMovers ?? [];
  const categories = [...(d.market.categories ?? [])]
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  function chooseCategory(value: string) {
    setCategory(value);
    setAssetPage(0);
  }
  return (
    <>
      <div className="page-title">
        <h1>Mercado & Arbitraje</h1>
        <Badge>Referencia: {d.market.league}</Badge>
      </div>
      <div className="grid two">
        <GoldRoiCalculator divineRate={d.market.rates?.divineToExalted ?? 0} />
        <Section
          title="Rutas triangulares"
          note="Top 3 · cotizaciones por confirmar"
        >
          <RouteCards d={d} />
        </Section>
      </div>
      <Section
        title="Top 10 categorías"
        note="Pulsa una barra para filtrar los activos"
      >
        <Card>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} margin={{ bottom: 45, right: 10 }}>
                <CartesianGrid stroke="#283043" vertical={false} />
                <XAxis
                  dataKey="category"
                  angle={-30}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 12 }}
                />
                <YAxis />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  name="Activos"
                  fill="#d4a24c"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={(_entry, index) => {
                    chooseCategory(categories[index]?.category ?? "Todas");
                    document
                      .getElementById("assets")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </Section>
      <Section
        title="Spreads directos"
        note="Divergencia no equivale a beneficio ejecutable"
      >
        <div className="toolbar">
          <Search
            label="Buscar par…"
            value={query}
            onChange={(v) => {
              setQuery(v);
              setPage(0);
            }}
          />
          <Chips
            label="Eficiencia de Oro"
            values={["Todas", "Alta", "Media", "Baja"]}
            value={gold}
            onChange={(v) => {
              setGold(v);
              setPage(0);
            }}
          />
          <label className="toggle">
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => {
                setAll(e.target.checked);
                setPage(0);
              }}
            />
            Mostrar todos
          </label>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Par</th>
                <th>Oro</th>
                {(["volumeExalted", "divergencePct", "score"] as const).map(
                  (field, i) => (
                    <th
                      key={field}
                      aria-sort={
                        sort === field
                          ? desc
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                    >
                      <button
                        onClick={() => {
                          setSort(field);
                          setDesc(sort === field ? !desc : true);
                          setPage(0);
                        }}
                      >
                        {["Volumen Ex", "Divergencia %", "Score"][i]}{" "}
                        {sort === field ? (desc ? "↓" : "↑") : "↕"}
                      </button>
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {(all ? spreads : spreads.slice(page * 15, page * 15 + 15)).map(
                (x, i) => (
                  <tr key={i}>
                    <td>
                      <strong>{x.pair}</strong>
                      <Details title="Acción sugerida">
                        <p>{x.actionHint}</p>
                      </Details>
                    </td>
                    <td>
                      <Badge
                        tone={
                          x.goldEfficiency === "Alta"
                            ? "green"
                            : x.goldEfficiency === "Media"
                              ? "gold"
                              : ""
                        }
                      >
                        {x.goldEfficiency}
                      </Badge>
                    </td>
                    <td>{fmt(x.volumeExalted)}</td>
                    <td>{fmt(x.divergencePct)}%</td>
                    <td>{fmt(x.score)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          {!spreads.length && <Empty />}
        </div>
        {!all && (
          <Pager
            count={spreads.length}
            size={15}
            page={page}
            setPage={setPage}
          />
        )}
      </Section>
      <Section
        title="Movers · 7 días"
        note="Pasa el cursor para ver cada muestra"
      >
        <div className="grid three">
          {movers.slice(moverPage * 6, moverPage * 6 + 6).map((x) => (
            <Card key={x.id}>
              <div className="row">
                <h3>{x.name}</h3>
                <Badge>{x.signal}</Badge>
              </div>
              <div className="spark-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={
                      x.sparklineData?.map((price, i) => ({
                        sample: i + 1,
                        price,
                      })) ?? []
                    }
                  >
                    <XAxis dataKey="sample" hide />
                    <YAxis domain={["auto", "auto"]} hide />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelFormatter={(v) => "Muestra " + v}
                      formatter={(v) => [fmt(Number(v)), "Índice de la fuente"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="price"
                      stroke={x.sparklineChange7d >= 0 ? "#34d399" : "#f87171"}
                      fill={x.sparklineChange7d >= 0 ? "#34d399" : "#f87171"}
                      fillOpacity={0.12}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="row">
                <span>{fmt(x.valueDivine)} Div</span>
                <strong
                  className={
                    x.sparklineChange7d >= 0 ? "green-text" : "red-text"
                  }
                >
                  {fmt(x.sparklineChange7d)}%
                </strong>
              </div>
            </Card>
          ))}
        </div>
        <Pager
          count={movers.length}
          size={6}
          page={moverPage}
          setPage={setMoverPage}
        />
      </Section>
      <section id="assets">
        <Section title="Explorador de activos" note={category}>
          <div className="toolbar">
            <Search
              label="Buscar activo…"
              value={asset}
              onChange={(v) => {
                setAsset(v);
                setAssetPage(0);
              }}
            />
            <select
              aria-label="Categoría de activos"
              value={category}
              onChange={(e) => chooseCategory(e.target.value)}
            >
              <option>Todas</option>
              {d.market.categories?.map((c) => (
                <option key={c.category}>{c.category}</option>
              ))}
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Activo</th>
                  <th>Ex</th>
                  <th>Div</th>
                  <th>Chaos</th>
                  <th>Volumen Ex</th>
                  <th>7d</th>
                </tr>
              </thead>
              <tbody>
                {assets.slice(assetPage * 25, assetPage * 25 + 25).map((x) => (
                  <tr key={x.id}>
                    <td>
                      <div className="asset">
                        <img
                          src={
                            /^https:\/\//.test(x.iconUrl)
                              ? x.iconUrl
                              : "./favicon.png"
                          }
                          loading="lazy"
                          alt=""
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "./favicon.png";
                          }}
                        />
                        <div>
                          <strong>{x.name}</strong>
                          <small>{x.category}</small>
                        </div>
                      </div>
                    </td>
                    <td>{fmt(x.valueExalted)}</td>
                    <td>{fmt(x.valueDivine)}</td>
                    <td>{fmt(x.valueChaos)}</td>
                    <td>{fmt(x.volumeExalted)}</td>
                    <td
                      className={
                        x.sparklineChange7d >= 0 ? "green-text" : "red-text"
                      }
                    >
                      {fmt(x.sparklineChange7d)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!assets.length && <Empty />}
          </div>
          <Pager
            count={assets.length}
            size={25}
            page={assetPage}
            setPage={setAssetPage}
          />
        </Section>
      </section>
    </>
  );
}
