import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Dashboard } from "./types";
import Header from "./components/Header";
import SquadsAuditModal from "./components/SquadsAuditModal";
import OverviewTab from "./components/OverviewTab";

const MarketTab = lazy(() => import("./components/MarketTab"));
const RadarTab = lazy(() => import("./components/RadarTab"));
const CraftingTradeTab = lazy(() => import("./components/CraftingTradeTab"));
const StarterTab = lazy(() => import("./components/StarterTab"));

export default function App() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [auto, setAuto] = useState(false);
  const [audit, setAudit] = useState(false);
  const [view, setView] = useState({ tab: 0, sub: 0, pillar: "Todos" });
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("./data/dashboard.json?t=" + Date.now(), {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const next = (await response.json()) as Dashboard;
      if (
        !next.market?.rates ||
        !Array.isArray(next.market.items) ||
        !next.opportunities ||
        !next.community ||
        !next.liveSearches ||
        !next.audit ||
        !next.config ||
        !next.reports?.starterVerdict ||
        !next.reports.tradePlaybook ||
        !next.reports.communityRadar
      ) {
        throw new Error(
          "El archivo no contiene todas las secciones necesarias.",
        );
      }
      setData(next);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          "No se pudieron actualizar los datos. " +
            (e instanceof Error ? e.message : "Comprueba la conexión."),
        );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => request.current?.abort();
  }, [refresh]);
  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => void refresh(), 300000);
    return () => clearInterval(timer);
  }, [auto, refresh]);

  function navigate(tab: number, sub = 0, pillar = "Todos") {
    setView({ tab, sub, pillar });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <a className="skip-link" href="#inicio">
        Saltar al contenido
      </a>
      <Header
        d={data}
        loading={loading}
        auto={auto}
        setAuto={setAuto}
        refresh={() => void refresh()}
        tab={view.tab}
        navigate={navigate}
        openAudit={() => setAudit(true)}
      />
      <main id="inicio">
        {error && (
          <div role="alert" className="error">
            <p>{error}</p>
            {data && (
              <small>
                Se conservan los últimos datos cargados; comprueba su fecha.
              </small>
            )}
            <button onClick={() => void refresh()}>Reintentar</button>
          </div>
        )}
        {!data && loading && (
          <p role="status" className="loading">
            Cargando el panel…
          </p>
        )}
        {data && (
          <Suspense fallback={<p role="status">Cargando sección…</p>}>
            {view.tab === 0 && <OverviewTab d={data} navigate={navigate} />}
            {view.tab === 1 && <MarketTab d={data} />}
            {view.tab === 2 && (
              <RadarTab key={view.sub} d={data} initialSub={view.sub} />
            )}
            {view.tab === 3 && (
              <CraftingTradeTab
                key={view.sub + view.pillar}
                d={data}
                initialSub={view.sub}
                initialPillar={view.pillar}
              />
            )}
            {view.tab === 4 && <StarterTab d={data} />}
          </Suspense>
        )}
      </main>
      {audit && data && (
        <SquadsAuditModal d={data} close={() => setAudit(false)} />
      )}
      <footer>
        PoE2 Squad · Conquistadores de Wraeclast (Conquerors of Wraeclast) 1.0
        <br />
        <small>
          Proyecto de comunidad, sin afiliación a Grinding Gear Games.
        </small>
      </footer>
    </>
  );
}
