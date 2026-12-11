import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { Dashboard } from "./types";
import LichGuide, { GUIDE_SECTIONS } from "./components/LichGuide";
import TradeView, { TRADE_SECTIONS } from "./components/TradeView";
import { ago, fmt, fmtDate } from "./components/ui";

type View = "liche" | "comercio";

function initialView(): View {
  if (typeof window === "undefined") return "liche";
  const param = new URLSearchParams(window.location.search).get("vista");
  if (param === "comercio" || param === "liche") return param;
  return window.localStorage.getItem("poe2-squad-view") === "comercio" ? "comercio" : "liche";
}

export default function App() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<View>(initialView);
  const [activeSection, setActiveSection] = useState("");

  const load = () => {
    setLoading(true);
    fetch(`./data/dashboard.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: Dashboard) => { setData(json); setError(""); })
      .catch((e) => setError(e instanceof Error ? e.message : "Error"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("poe2-squad-view", view);
    const url = new URL(window.location.href);
    url.searchParams.set("vista", view);
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [view]);

  const sections = view === "liche" ? GUIDE_SECTIONS : TRADE_SECTIONS;

  useEffect(() => {
    if (!data) return;
    const targets = sections.map(([id]) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-140px 0px -60% 0px" },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [data, sections]);

  const switchView = (next: View) => {
    setView(next);
    window.scrollTo({ top: 0 });
  };

  const rates = data?.market.rates;
  const live = data ? !data.market.isPreLaunchFallback : false;
  const urgent = data?.alerts.filter((a) => a.urgency === "alta").length ?? 0;

  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header className="site-header">
        <div className="wrap header-row">
          <a className="brand" href="./" onClick={(e) => { e.preventDefault(); switchView("liche"); }}>
            <img src="./icons/lich.webp" alt="" />
            <span><strong>PoE2 Squad</strong><small>Parche 1.0 · Conquistadores de Wraeclast</small></span>
          </a>
          <nav className="views" aria-label="Vistas">
            <button type="button" className="view-btn" aria-current={view === "liche" ? "page" : undefined} onClick={() => switchView("liche")}>Mi Liche</button>
            <button type="button" className="view-btn" aria-current={view === "comercio" ? "page" : undefined} onClick={() => switchView("comercio")}>
              Comercio
              {data && data.alerts.length > 0 && <span className="count" title={`${data.alerts.length} avisos, ${urgent} de prioridad alta`}>{data.alerts.length}</span>}
            </button>
          </nav>
          {data && rates && (
            <div className="header-meta">
              <span className="rate-chip" title="Exaltados por divino"><img src="./icons/divine.webp" alt="Divino" /><span className="num">{fmt(rates.divineToExalted)}</span><img src="./icons/exalted.webp" alt="Exaltados" /></span>
              <span className="rate-chip" title="Caos por divino"><img src="./icons/divine.webp" alt="Divino" /><span className="num">{fmt(rates.divineToChaos)}</span><img src="./icons/chaos.webp" alt="Caos" /></span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }} title={`Datos de mercado: ${fmtDate(data.market.generatedAt)}`}>
                <span className={`league-dot${live ? " live" : ""}`} aria-hidden="true" />
                {live ? data.market.league : "Precios de " + data.market.league} · {ago(data.market.generatedAt)}
              </span>
              <button type="button" className="icon-btn" onClick={load} disabled={loading} title="Recargar datos" aria-label="Recargar datos"><RefreshCw size={15} /></button>
            </div>
          )}
        </div>
        <nav className="subnav" aria-label="Secciones">
          <div className="wrap">
            {sections.map(([id, label]) => (
              <a key={id} href={`#${id}`} className={activeSection === id ? "active" : undefined}>{label}</a>
            ))}
          </div>
        </nav>
      </header>
      <main id="contenido" className="wrap">
        {error && !data && <p className="error">No se pudieron cargar los datos ({error}).</p>}
        {!data && !error && <p className="loading">Cargando…</p>}
        {data && view === "liche" && (data.guide && data.route ? <LichGuide guide={data.guide} route={data.route} league={data.market.targetLaunchLeague} /> : <p className="error">Falta la guía del Liche en los datos.</p>)}
        {data && view === "comercio" && <TradeView data={data} />}
      </main>
      <footer>
        <div className="wrap">
          <span>PoE2 Squad · uso personal. Path of Exile 2 es de Grinding Gear Games.</span>
          {data && <span>Datos generados {fmtDate(data.generatedAt)}</span>}
        </div>
      </footer>
    </>
  );
}
