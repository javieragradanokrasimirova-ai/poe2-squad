import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { BookOpen, ChartNoAxesCombined, CircleAlert, Coins, Compass, Gem, Map, Network, RefreshCw, Scale, Shield, ShoppingBag, Skull, Swords, TrendingUp } from "lucide-react";
import type { Dashboard, Guide, Profile, Route } from "./types";
import { useRoute, useStored } from "./route";
import { activeAlerts, isCurrent, stale } from "./market";
import { CharacterPage } from "./components/LichGuide";
import { TradeBanner, TradeView } from "./components/TradeView";
import { Editor, ProfileBanner } from "./components/Character";
import { Coin } from "./components/MarketUI";
import { ago, fmtDate } from "./components/ui";

const guideTabs = [
  ["hoy", "Hoy", Compass], ["combate", "Combate", Swords], ["gemas", "Gemas", Gem],
  ["arbol", "Árbol", Network], ["equipo", "Equipo", Shield], ["etapa", "Etapas", Map], ["faq", "Guía", BookOpen],
] as const;
const tradeTabs = [
  ["comprar", "Comprar", ShoppingBag], ["vender", "Vender", TrendingUp], ["precios", "Precios", ChartNoAxesCombined],
  ["tasas", "Conversor", Coins], ["avisos", "Avisos", CircleAlert],
] as const;
const aliases: Record<string, string> = {
  resumen: "hoy", mapas: "combate", defensa: "equipo", unicos: "equipo", ascendencia: "arbol", susurros: "arbol",
  cambios: "faq", movimientos: "precios", piezas: "comprar", partido: "vender",
};
function locationState() {
  const url = new URL(window.location.href);
  const trade = url.searchParams.get("vista") === "comercio";
  const hash = url.hash.slice(1);
  const tabs = trade ? tradeTabs : guideTabs;
  const section = hash.startsWith("precio-") ? "precios" : aliases[hash] ?? hash;
  const tab = tabs.find(([key]) => key === section)?.[0] ?? tabs[0][0];
  return { trade, hash, tabs, tab };
}
type Ready = Dashboard & { guide: Guide; route: Route };

function Workspace({ data, loading, error, refresh }: {
  data: Ready; loading: boolean; error: string; refresh: () => void;
}) {
  const [{trade, hash, tab, tabs}, navigate] = useState(locationState);
  const { market, ladder, guide, route } = data;
  const state = useRoute(route, ladder.profile.level);
  const [saved, save] = useStored<{profile: Profile; date: string} | null>("map-profile", null);
  const [done, setDone] = useStored<string[]>("maps-done", []);
  const [seen, setSeen] = useStored<string[]>("hidden-alerts", []);
  const [editing, edit] = useState(false);
  const [now, setNow] = useState(Date.now);
  const profile = { ...ladder.profile, ...saved?.profile, level: state.level };
  const alerts = activeAlerts(data.alerts, now);
  const unread = alerts.filter(a => !seen.includes(a.id));
  const live = isCurrent(market) && !stale(market.generatedAt);
  const latest = isCurrent(market);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onBack = () => navigate(locationState());
    window.addEventListener("popstate", onBack);
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => { window.removeEventListener("popstate", onBack); window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    document.title = (trade ? "Comercio" : "Mi Liche") + " · PoE2 Squad";
    if (!hash || hash === "hoy" || hash === "resumen" || hash === "comprar") {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      const target = hash !== tab && hash !== "susurros" ? document.getElementById(hash) : null;
      (target ?? top.current)?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [trade, tab, hash]);

  // Keep the game connection and local edits when crossing between both pages.
  const followLink = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = (event.target as Element).closest("a");
    if (!link || link.target || link.origin !== location.origin || link.pathname !== location.pathname || link.hash === "#contenido") return;
    event.preventDefault();
    if (link.href !== location.href) window.history.pushState(null, "", link.href);
    else window.scrollTo({ top: 0, behavior: "instant" });
    navigate(locationState());
  };
  const showEditor = () => edit(true);
  const href = (key: string) => "?vista=" + (trade ? "comercio" : "liche") + "#" + key;

  return <div onClick={followLink}>
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <header className="site-header">
      <div className="wrap header-row">
        <a className="brand" href="?vista=liche">
          <img src="./sigil.svg" alt="" width="44" height="48" />
          <span><strong>PoE2 Squad</strong><small>Conquistadores de Wraeclast · 1.0</small></span>
        </a>
        <nav className="views" aria-label="Vistas">
          <a className="view-btn" href="?vista=liche" aria-current={!trade ? "page" : undefined}><Skull size={20} />Mi Liche</a>
          <a className="view-btn" href="?vista=comercio" aria-current={trade ? "page" : undefined}><Scale size={20} />Comercio
            {unread.some(a => a.urgency === "alta") && <i className="urgent-dot" title="Avisos prioritarios" />}
          </a>
        </nav>
        <div className="header-meta">
          {latest && <a className="exchange" href="?vista=comercio#tasas" title="Abrir conversor">
            <Coin unit="divine" value={1} label={false}/><i>=</i><Coin unit="exalted" value={market.rates.divineToExalted} label={false}/>
            {market.rates.divineToChaos && <><i>=</i><Coin unit="chaos" value={market.rates.divineToChaos} label={false}/></>}
          </a>}
          <span className="fresh" title={"Precios · " + fmtDate(market.generatedAt)}>
            <i className={"league-dot" + (live && !error ? " live" : "")} />{latest ? ago(market.generatedAt) : "Otra liga"}
          </span>
          <button type="button" className="refresh" onClick={refresh} disabled={loading} title="Actualizar precios" aria-label="Actualizar precios">
            <RefreshCw size={16} className={loading ? "spinning" : ""} />
          </button>
        </div>
      </div>
    </header>
    <main id="contenido" className="wrap">
      {(!live || error) && <p className="notice feed-warning" role="status">{!latest
        ? "No hay cotizaciones de la liga actual. Se han ocultado los precios de otras ligas."
        : (error ? "No se pudo actualizar. " : "") + "Última lectura de precios del " + fmtDate(market.generatedAt) + ". Confirma los importes antes de operar."}</p>}
      {trade ? <TradeBanner data={data} profile={profile} edit={showEditor} /> :
        <ProfileBanner profile={profile} date={saved?.date ?? ladder.observedAt} edit={showEditor} state={state} />}
      <div className="tab-dock">
        <nav className="subnav" aria-label={trade ? "Secciones de Comercio" : "Secciones de Mi Liche"}>
          {tabs.map(([key, title, Icon]) => <a key={key} href={href(key)} aria-current={key === tab ? "location" : undefined}
            ref={el => { if (el && key === tab && el.parentElement) {
              const rail = el.parentElement;
              if (el.offsetLeft < rail.scrollLeft || el.offsetLeft + el.offsetWidth > rail.scrollLeft + rail.clientWidth)
                rail.scrollLeft = el.offsetLeft - 16;
            } }}>
            <Icon size={17} />{title}{key === "avisos" && unread.length > 0 && <span className="count">{unread.length}</span>}
          </a>)}
        </nav>
      </div>
      <div className="workspace" ref={top}>
        {trade ? <TradeView {...{data, state, profile, tab, hash, alerts, seen, setSeen, done, setDone}} edit={showEditor} /> :
          <CharacterPage {...{data, guide, route, state, profile, tab, hash, done, setDone}} edit={showEditor} />}
      </div>
    </main>
    <footer className="site-footer"><div className="wrap">
      <span>PoE2 Squad · Path of Exile 2 es de Grinding Gear Games.</span>
      <span>Precios de <a href="https://poe.ninja/poe2/economy/conquerorsofwraeclast/currency" target="_blank" rel="noreferrer">poe.ninja</a> y <a href="https://poe2scout.com/" target="_blank" rel="noreferrer">poe2scout</a> · {fmtDate(market.generatedAt)}</span>
    </div></footer>
    {editing && <Editor profile={profile} state={state} initial={ladder.profile}
      onSave={p => save({profile:p,date:new Date().toISOString()})} onClose={() => edit(false)} />}
  </div>;
}

export default function App() {
  const [data, setData] = useState<Ready | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    setLoading(true);
    const timer = window.setTimeout(() => ctrl.abort("timeout"), 20000);
    try {
      const response = await fetch("./data/dashboard.json?t=" + Date.now(), {signal: ctrl.signal});
      if (!response.ok) throw new Error("HTTP " + response.status);
      const json: Ready = await response.json();
      if (!json.guide || !json.route?.mapBuys || !json.ladder?.groups || !json.market?.history) throw new Error("datos incompletos");
      if (request.current === ctrl) { setData(json); setError(""); }
    } catch (e) {
      if (request.current === ctrl) setError(e instanceof Error ? e.message : "sin conexión");
    } finally {
      clearTimeout(timer);
      if (request.current === ctrl) setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => { window.clearInterval(timer); request.current?.abort(); request.current = null; };
  }, [load]);
  if (data) return <Workspace data={data} loading={loading} error={error} refresh={load} />;
  return <main className="loading" role="status">
    <img src="./sigil.svg" width="56" alt="" />
    {error ? <><p>No se pudo cargar la ficha ({error}).</p><button className="btn" onClick={load} disabled={loading}>Reintentar</button></> : "Cargando tu Liche…"}
  </main>;
}
