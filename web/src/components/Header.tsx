import type { Dashboard } from "../types";
import { Badge, fmt } from "./shared";

type HeaderProps = {
  d: Dashboard | null;
  loading: boolean;
  auto: boolean;
  tab: number;
  refresh: () => void;
  setAuto: (value: boolean) => void;
  navigate: (tab: number) => void;
  openAudit: () => void;
};
const tabs = [
  "⚡ Resumen Visual",
  "📈 Mercado & Arbitraje",
  "🔥 Radar Meta & Comunidad",
  "⚒️ Crafting & Trade2",
  "⚔️ Mi Starter 1.0",
];

export default function Header({
  d,
  loading,
  auto,
  tab,
  refresh,
  setAuto,
  navigate,
  openAudit,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="header-top">
        <a className="brand" href="#inicio" onClick={() => navigate(0)}>
          <img src="./favicon.png" alt="Orbe divino (Divine Orb)" />
          <strong>
            PoE2 Squad <span>1.0</span>
          </strong>
        </a>
        {d && (
          <>
            <Badge tone={d.market.isPreLaunchFallback ? "gold" : "green"}>
              {d.market.isPreLaunchFallback
                ? "Pre-Lanzamiento · Standard"
                : "LIVE · Conquerors of Wraeclast"}
            </Badge>
            <Badge>
              1 Div = {fmt(d.market.rates?.divineToExalted)} Ex /{" "}
              {fmt(d.market.rates?.divineToChaos)} Chaos
            </Badge>
            <button
              className={d.audit.passed ? "status green" : "status red"}
              onClick={openAudit}
            >
              Cero PoE1 · {d.audit.violations?.length ?? 0} infracciones
            </button>
          </>
        )}
        <div className="header-actions">
          <button onClick={refresh} disabled={loading}>
            {loading ? "Actualizando…" : "↻ Actualizar"}
          </button>
          <label className="toggle">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />
            Auto · 5m
          </label>
        </div>
      </div>
      <nav aria-label="Secciones principales">
        {tabs.map((label, i) => (
          <button
            key={label}
            aria-current={tab === i ? "page" : undefined}
            className={tab === i ? "active" : ""}
            onClick={() => navigate(i)}
          >
            {label}
          </button>
        ))}
      </nav>
    </header>
  );
}
