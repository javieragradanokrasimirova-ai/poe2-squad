import { Component, lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  Backpack, BookOpen, ChartNoAxesCombined, CircleAlert, Coins, Compass, Crosshair, Gem, Map as MapIcon, Network, RefreshCw,
  Scale, Shield, ShoppingBag, Skull, Swords, TrendingUp,
} from "lucide-react";
import type { Alert, Dashboard } from "./types";
import { useDashboard, type Feed, type Ready } from "./feed";
import { nextBoundary, useNow } from "./clock";
import { DEFAULT_ROUTE, ROUTES, href, isRouteKey, pageTitle, parsePlace, tabsFor, type Place, type RouteKey } from "./nav";
import { local, useMonkProgress, useRoute, useStored, useSynced } from "./route";
import { activeAlerts, exchangeTime, freshness, hideAlert, isCurrent, type Freshness as Tier } from "./market";
import { isStringList } from "./store";
import { MonkBanner, MonkCampaign } from "./components/monk/MonkCampaign";
import { ProfileBanner, SyncDetails, SyncStrip } from "./components/lich/Character";
import { Coin } from "./components/shared/MarketUI";
import { ago, fmtDate, onArrows } from "./components/shared/ui";

// The Lich guide (tree canvas included) and the trade desk load apart from the
// first screen and are fetched in the background once the page is idle.
const loaders = {
  lich: () => import("./components/lich/LichGuide"),
  trade: () => import("./components/trade/TradeView"),
};
const CharacterPage = lazy(() => loaders.lich().then(m => ({ default: memo(m.CharacterPage) })));
const TradeView = lazy(() => loaders.trade().then(m => ({ default: memo(m.TradeView) })));
const TradeBanner = lazy(() => loaders.trade().then(m => ({ default: memo(m.TradeBanner) })));
const Monk = memo(MonkCampaign);

const icons: Record<string, typeof Compass> = {
  hoy: Compass, combate: Swords, gemas: Gem, arbol: Network, equipo: Shield, etapa: MapIcon, faq: BookOpen,
  monje: Compass, "monje-equipo": Backpack, "monje-gemas": Gem, "monje-mapas": MapIcon,
  comprar: ShoppingBag, vender: TrendingUp, precios: ChartNoAxesCombined, tasas: Coins, avisos: CircleAlert,
};
const routeIcons = { monje: Crosshair, liche: Skull };
const homes = Object.fromEntries(ROUTES.map(r => [r.key, r.home])) as Record<RouteKey, string>;

/** Reload once when a view file vanished after a new deploy; otherwise show a way out. */
class ViewBoundary extends Component<{ children: ReactNode; reset: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/dynamically imported module|module script failed|error loading dynamically|Failed to fetch/i.test(message)) return;
    try {
      const last = Number(sessionStorage.getItem("poe2-squad-recarga")) || 0;
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem("poe2-squad-recarga", String(Date.now()));
    } catch { return; }
    window.location.reload();
  }
  componentDidUpdate(previous: { reset: string }) {
    if (previous.reset !== this.props.reset && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="plate panel-body view-error" role="alert">
      <p>No se pudo abrir esta sección.</p>
      <button type="button" className="btn" onClick={() => window.location.reload()}>Recargar la página</button>
    </div>;
  }
}

/** Alerts in force, recomputed only when one starts or ends. */
function useActiveAlerts(alerts: Alert[]) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const next = nextBoundary(alerts.flatMap(a => [a.createdAt, a.expiresAt]), now);
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(next - Date.now() + 500, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [alerts, now]);
  return useMemo(() => activeAlerts(alerts, now), [alerts, now]);
}

/** Age of the exchange snapshot behind the prices, with download and check times on hover. */
function Freshness({ market, error, checkedAt }: { market: Dashboard["market"]; error: string; checkedAt: number | null }) {
  const now = useNow(30_000);
  const tier: Tier = freshness(market, now);
  const known = !!market.exchangeAt && Number.isFinite(Date.parse(market.exchangeAt));
  const exchange = exchangeTime(market);
  const label = tier === "other" ? "Otra liga" : (known ? "Intercambio " : "Precios ") + ago(exchange, now);
  const title = tier === "other" ? "Sin cotizaciones de " + market.targetLaunchLeague : [
    known ? "Tasas del intercambio (poe2scout): " + fmtDate(exchange) : "",
    "Precios de objetos (poe.ninja) descargados: " + fmtDate(market.generatedAt),
    checkedAt ? "Comprobado " + ago(new Date(checkedAt).toISOString(), now) : "",
    error ? "Último intento sin éxito: " + error : "",
  ].filter(Boolean).join("\n");
  return <span className="fresh" data-tier={tier} title={title}>
    <i className="league-dot" data-tier={error ? "late" : tier} aria-hidden="true" />{label}
  </span>;
}

function FeedWarning({ market, error }: { market: Dashboard["market"]; error: string }) {
  const now = useNow(60_000);
  const tier = freshness(market, now);
  if (tier === "fresh" && !error) return null;
  const text = tier === "other" ? "No hay cotizaciones de " + market.targetLaunchLeague + ". Se han ocultado los precios de otras ligas."
    : error ? "No se pudo actualizar (" + error + "). Se muestran los precios descargados " + ago(market.generatedAt, now) + "; se reintentará solo."
    : "Tasas del intercambio del " + fmtDate(exchangeTime(market)) + ". Confirma los importes en el juego antes de operar.";
  return <p className="notice feed-warning" role="status">{text}</p>;
}

function ScrollTo({ place, tab }: { place: Place; tab: string }) {
  const { hash, trade } = place;
  useEffect(() => {
    const home = !hash || hash === "resumen" || hash === "comprar" || Object.values(homes).includes(hash);
    if (home) return window.scrollTo({ top: 0, behavior: "instant" });
    const target = hash !== tab && hash !== "susurros" ? document.getElementById(hash) : null;
    (target ?? document.getElementById("vista"))?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [hash, tab, trade]);
  return null;
}

export function Workspace({ feed }: { feed: Feed & { data: Ready } }) {
  const { data, loading, error, refresh, checkedAt } = feed;
  const { market, route: lichRoute } = data;
  const [active, setActive] = useStored<RouteKey>("ruta-activa", DEFAULT_ROUTE, isRouteKey);
  const activeRef = useRef(active);
  activeRef.current = active;
  const [place, setPlace] = useState(() => parsePlace(location.search, location.hash, active));
  const route: RouteKey = place.explicit ? place.route : active;
  const tab = place.trade || place.explicit ? place.tab : homes[route];
  const tabs = tabsFor({ trade: place.trade, route });

  const state = useRoute(lichRoute, route === "liche");
  const monk = useMonkProgress(state.snapshot);
  const [seen, setSeen] = useSynced<string[]>("hidden-alerts", [], state.snapshot, isStringList);
  const alerts = useActiveAlerts(data.alerts);
  const unread = useMemo(() => alerts.filter(a => !seen.includes(a.id)), [alerts, seen]);
  const hide = useCallback((id: string) => setSeen(previous => hideAlert(previous, id)), [setSeen]);
  const restore = useCallback(() => setSeen(previous => previous.filter(id => !alerts.some(a => a.id === id))), [setSeen, alerts]);
  const [editing, edit] = useState(false);
  const lastTab = useRef<Record<RouteKey, string>>({ ...homes });

  // An address that names a route makes it the one to resume next time. Only on
  // navigation: another open tab changing the route must not start a tug of war.
  useEffect(() => { if (place.explicit && place.route !== activeRef.current) setActive(place.route); }, [place, setActive]);
  useEffect(() => { if (!place.trade) lastTab.current[route] = tab; }, [place.trade, route, tab]);
  useEffect(() => {
    const onBack = () => setPlace(parsePlace(location.search, location.hash, activeRef.current));
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  useEffect(() => { document.title = pageTitle({ ...place, route }); }, [place, route]);
  useEffect(() => {
    // Fetch the other views while the player looks at this one.
    const run = () => { loaders.lich().catch(() => {}); loaders.trade().catch(() => {}); };
    const idle = window.requestIdleCallback?.(run, { timeout: 5000 });
    const timer = idle === undefined ? window.setTimeout(run, 3000) : 0;
    return () => { if (idle !== undefined) window.cancelIdleCallback(idle); window.clearTimeout(timer); };
  }, []);

  const go = useCallback((url: string) => {
    const target = new URL(url, location.href);
    if (target.href !== location.href) window.history.pushState(null, "", target.href);
    else window.scrollTo({ top: 0, behavior: "instant" });
    setPlace(parsePlace(location.search, location.hash, activeRef.current));
  }, []);
  // Keep the same download when switching views.
  const followLink = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = (event.target as Element).closest("a");
    if (!link || link.target || link.origin !== location.origin || link.pathname !== location.pathname || link.hash === "#contenido") return;
    event.preventDefault();
    go(link.href);
  };
  const switchRoute = useCallback((key: RouteKey) => {
    setActive(key);
    activeRef.current = key;
    go(place.trade ? href("comercio", key === "monje" ? "monje" : "comprar") : href("liche", lastTab.current[key]));
  }, [go, place.trade, setActive]);

  const guideName = route === "monje" ? "Mi Monje" : "Mi Liche";
  const GuideIcon = routeIcons[route];
  const area = !state.lost && state.snapshot?.detector.available ? state.snapshot.detector.area : null;
  const lichLevel = state.level;

  return <div onClick={followLink}>
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <header className="site-header">
      <div className="wrap header-row">
        <a className="brand" href="?vista=liche">
          <img src="./sigil.svg" alt="" width="44" height="48" />
          <span><strong>PoE2 Squad</strong><small>Conquistadores de Wraeclast · 1.0</small></span>
        </a>
        <nav className="views" aria-label="Vistas">
          <a className="view-btn" href="?vista=liche" aria-current={!place.trade ? "page" : undefined}><GuideIcon size={20} />{guideName}</a>
          <a className="view-btn" href="?vista=comercio" aria-current={place.trade ? "page" : undefined}><Scale size={20} />Comercio
            {unread.some(a => a.urgency === "alta") && <i className="urgent-dot" title="Avisos prioritarios" />}
          </a>
        </nav>
        <div className="header-meta">
          {isCurrent(market) && <a className="exchange" href="?vista=comercio#tasas" title="Abrir conversor">
            <Coin unit="divine" value={1} label={false}/><i>=</i><Coin unit="exalted" value={market.rates.divineToExalted} label={false}/>
            {market.rates.divineToChaos && <><i>=</i><Coin unit="chaos" value={market.rates.divineToChaos} label={false}/></>}
          </a>}
          <Freshness market={market} error={error} checkedAt={checkedAt} />
          <button type="button" className="refresh" onClick={refresh} disabled={loading} title="Buscar precios nuevos" aria-label="Buscar precios nuevos">
            <RefreshCw size={16} className={loading ? "spinning" : ""} />
          </button>
        </div>
      </div>
    </header>
    <main id="contenido" className="wrap">
      <FeedWarning market={market} error={error} />
      <ViewBoundary reset={place.trade ? "trade" : route}>
        <Suspense fallback={<div className="banner-placeholder" aria-hidden="true" />}>
          {place.trade ? <TradeBanner data={data} state={state} route={route} monkLevel={monk.level} />
            : route === "monje" ? <MonkBanner level={monk.level} />
            : <ProfileBanner state={state} />}
        </Suspense>
      </ViewBoundary>
      {local && !place.trade && route === "liche" && <SyncStrip state={state} show={() => edit(true)} />}
      <div className="tab-dock">
        {!place.trade && <div className="route-switch" role="group" aria-label="Personaje" data-arrows onKeyDown={onArrows}>
          {ROUTES.map(r => {
            const Icon = routeIcons[r.key];
            return <button key={r.key} type="button" aria-pressed={route === r.key} title={r.build} onClick={() => switchRoute(r.key)}>
              <Icon size={17} /><span><b>{r.name}</b><small>Nv. {r.key === "monje" ? monk.level : lichLevel}</small></span>
            </button>;
          })}
        </div>}
        <nav className="subnav" aria-label={place.trade ? "Secciones de Comercio" : "Secciones de " + guideName}>
          {tabs.map(({ key, label }) => {
            const Icon = icons[key] ?? Compass;
            return <a key={key} href={href(place.trade ? "comercio" : "liche", key)} aria-current={key === tab ? "location" : undefined}
              ref={el => { if (el && key === tab && el.parentElement) {
                const rail = el.parentElement;
                if (el.offsetLeft < rail.scrollLeft || el.offsetLeft + el.offsetWidth > rail.scrollLeft + rail.clientWidth)
                  rail.scrollLeft = el.offsetLeft - 16;
              } }}>
              <Icon size={17} />{label}{key === "avisos" && unread.length > 0 && <span className="count">{unread.length}</span>}
            </a>;
          })}
        </nav>
      </div>
      <div className="workspace" id="vista">
        <ViewBoundary reset={(place.trade ? "comercio:" : route + ":") + tab}>
          <Suspense fallback={<p className="plate panel-body view-loading" role="status">Cargando…</p>}>
            {place.trade
              ? <TradeView data={data} state={state} tab={tab} hash={place.hash} alerts={alerts} seen={seen} hide={hide} restore={restore}
                  route={route} monk={monk} setRoute={switchRoute} />
              : route === "monje"
                ? <Monk tab={tab} data={data} monk={monk} area={area} />
                : <CharacterPage data={data} guide={data.guide} route={lichRoute} state={state} tab={tab} hash={place.hash} />}
            <ScrollTo place={place} tab={tab} />
          </Suspense>
        </ViewBoundary>
      </div>
    </main>
    <footer className="site-footer"><div className="wrap">
      <span>PoE2 Squad · Proyecto independiente, sin afiliación ni respaldo de Grinding Gear Games.</span>
      <span>Precios de <a href="https://poe.ninja/poe2/economy/conquerorsofwraeclast/currency" target="_blank" rel="noreferrer">poe.ninja</a> y <a href="https://poe2scout.com/" target="_blank" rel="noreferrer">poe2scout</a> · {fmtDate(market.generatedAt)}</span>
    </div></footer>
    {editing && <SyncDetails state={state} close={() => edit(false)} />}
  </div>;
}

export default function App() {
  const feed = useDashboard(local);
  if (feed.data) return <Workspace feed={feed as Feed & { data: Ready }} />;
  return <main className="loading" role="status">
    <img src="./sigil.svg" width="56" alt="" />
    {feed.error ? <><p>No se pudo cargar la guía ({feed.error}).</p>
      <button className="btn" onClick={feed.refresh} disabled={feed.loading}>Reintentar</button></> : "Cargando la guía…"}
  </main>;
}
