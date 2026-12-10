import { useState, type ReactNode } from "react";
import type { Dashboard } from "../types";

export type Props = { d: Dashboard };
export type Navigate = (tab: number, sub?: number, pillar?: string) => void;
export const fmt = (n: number | undefined, digits = 2) =>
  Number.isFinite(n)
    ? new Intl.NumberFormat("es-ES", { maximumFractionDigits: digits }).format(
        n!,
      )
    : "—";
export const tooltipStyle = {
  background: "#131824",
  border: "1px solid #394154",
  borderRadius: 10,
  color: "#e2e8f0",
};
export const goldColor = (level: string) =>
  level === "Alta" ? "#34d399" : level === "Media" ? "#d4a24c" : "#94a3b8";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <article className={`card ${className}`}>{children}</article>;
}
export function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-heading">
        <h2>{title}</h2>
        {note && <small>{note}</small>}
      </div>
      {children}
    </section>
  );
}
export function Badge({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Details({
  children,
  title = "Ver detalles",
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <details>
      <summary>{title}</summary>
      <div className="detail-content">{children}</div>
    </details>
  );
}
export function Bullets({ items }: { items?: string[] }) {
  return (
    <ul className="list">
      {items?.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
export function Chips({
  values,
  value,
  onChange,
  label,
}: {
  values: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {values.map((v) => (
        <button
          className={v === value ? "active" : ""}
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          key={v}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
export function Search({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
export function Pager({
  count,
  size,
  page,
  setPage,
}: {
  count: number;
  size: number;
  page: number;
  setPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(count / size));
  return (
    <div className="pager">
      <small>
        {count} resultados · Página {page + 1} de {pages}
      </small>
      <div className="row">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>
          ← Anterior
        </button>
        <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
          Siguiente →
        </button>
      </div>
    </div>
  );
}
export function Empty() {
  return <p className="empty">No hay resultados para estos filtros.</p>;
}
export function External({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      className={className}
      href={/^(https?:\/\/|t3:)/.test(href) ? href : undefined}
      target="_blank"
      rel="noreferrer"
    >
      {children}
    </a>
  );
}
export function WatchCards({
  items,
}: {
  items: Dashboard["reports"]["communityRadar"]["watchlist"];
}) {
  return (
    <div className="grid two">
      {items.map((x, i) => (
        <Card key={i}>
          <div className="row">
            <Badge tone={x.urgency === "Alta" ? "red" : ""}>{x.urgency}</Badge>
            <small>{x.category}</small>
          </div>
          <h3>
            {x.itemName} <small>({x.englishName})</small>
          </h3>
          <p>{x.triggerSignal}</p>
          <Details title="Qué hacer">
            <p>{x.action}</p>
          </Details>
        </Card>
      ))}
    </div>
  );
}
export const checklistKey = "poe2_squad_friday_checklist_v1";
export function useChecklist(d: Dashboard) {
  const [checked, setChecked] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(
        localStorage.getItem(checklistKey) || "[]",
      );
      return Array.isArray(saved)
        ? saved.filter((v): v is string => typeof v === "string")
        : [];
    } catch {
      return [];
    }
  });
  const [error, setError] = useState(false);
  const all =
    d.reports.starterVerdict.fridayMarathonSteps?.flatMap((s) =>
      s.checklist.map((item) => `${s.phase}:${item}`),
    ) ?? [];
  function save(next: string[]) {
    setChecked(next);
    try {
      localStorage.setItem(checklistKey, JSON.stringify(next));
      setError(false);
    } catch {
      setError(true);
    }
  }
  return {
    checked,
    save,
    error,
    done: all.filter((k) => checked.includes(k)).length,
    total: all.length,
  };
}
export function RouteCards({ d, limit = 3 }: Props & { limit?: number }) {
  const routes = d.opportunities.triangularPaths?.slice(0, limit) ?? [];
  return (
    <div className="stack">
      {routes.map((r, i) => (
        <Card key={i}>
          <div className="route">
            {r.path.map((step, index) => (
              <span key={index}>
                <Badge>{step}</Badge>
                {index < r.path.length - 1 && <b aria-hidden="true"> → </b>}
              </span>
            ))}
          </div>
          <div className="chips">
            <Badge tone="green">Margen bruto {fmt(r.grossEdgePct)}%</Badge>
            <Badge>Liquidez {fmt(r.minLiquidityExalted)} Ex</Badge>
            <Badge>Oro: {r.goldEfficiency}</Badge>
          </div>
          <Details title="Validar antes de operar">
            <p>{r.notes}</p>
          </Details>
        </Card>
      ))}
      {!routes.length && <Empty />}
    </div>
  );
}
