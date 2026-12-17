import { Component, memo, Suspense, useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import {
  Backpack, BookOpen, ChartNoAxesCombined, CircleAlert, Coins, Compass, Crosshair, Gem, Map as MapIcon, Network, RefreshCw,
  Scale, Shield, ShoppingBag, Skull, Swords, TrendingUp,
} from "lucide-react";
import type { Alert, Dashboard } from "./types";
import { useDashboard, type Feed, type Ready } from "./feed";
import { nextBoundary, useNow } from "./clock";
import { href, monkTabs, tradeTabs, pageTitle, parsePlace, scrollPage, type Place } from "./nav";
import { local, useMonkProgress, usePanelState, useSynced } from "./route";
import { activeAlerts, exchangeTime, freshness, hideAlert, isCurrent, type Freshness as Tier } from "./market";
import { isStringList } from "./store";
import { MonkBanner, MonkCampaign } from "./components/monk/MonkCampaign";
import { TradeBanner, TradeView } from "./components/trade/TradeView";
import { Coin } from "./components/shared/MarketUI";
import { ago, fmtDate, onArrows } from "./components/shared/ui";

const Monk = memo(MonkCampaign);

const icons: Record<string, typeof Compass> = {
  hoy: Compass, combate: Swords, gemas: Gem, arbol: Network, equipo: Shield, etapa: MapIcon, faq: BookOpen,
  monje: Compass, "monje-equipo": Backpack, "monje-gemas": Gem, "monje-mapas": MapIcon,
  comprar: ShoppingBag, vender: TrendingUp, precios: ChartNoAxesCombined, tasas: Coins, avisos: CircleAlert,
};
/** Retry the current section without discarding the dashboard. */
class ViewBoundary extends Component<{ children: ReactNode; reset: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: { reset: string }) {
    if (previous.reset !== this.props.reset && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="plate panel-body view-error" role="alert">
      <p>No se pudo abrir esta sección.</p>
      <button type="button" className="btn" onClick={() => this.setState({ failed: false })}>Reintentar</button>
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
  return useMemo(() => activeAlerts(alerts, now).filter(a => !["original-sin-rework","spell-weapon-more-damage","withered-suffix"].includes(a.id)), [alerts, now]);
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
    const target = hash && hash !== tab ? document.getElementById(hash) : null;
    scrollPage(target || null);
  }, [hash, tab, trade]);
  return null;
}

export function Workspace({ feed }: { feed: Feed & { data: Ready } }) {
  const { data, loading, error, refresh, checkedAt } = feed;
  const { market } = data;
  const [place, setPlace] = useState(() => parsePlace(location.search, location.hash));
  const { tab } = place;
  const tabs = place.trade ? tradeTabs : monkTabs;
  const state = usePanelState();
  const monk = useMonkProgress(state.snapshot);
  const [seen, setSeen] = useSynced<string[]>("hidden-alerts", [], state.snapshot, isStringList);
  const alerts = useActiveAlerts(data.alerts);
  const unread = useMemo(() => alerts.filter(a => !seen.includes(a.id)), [alerts, seen]);
  const hide = useCallback((id: string) => setSeen(previous => hideAlert(previous, id)), [setSeen]);
  const restore = useCallback(() => setSeen(previous => previous.filter(id => !alerts.some(a => a.id === id))), [setSeen, alerts]);
  useEffect(() => {
    const onBack = () => setPlace(parsePlace(location.search, location.hash));
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  useEffect(() => { document.title = pageTitle(place); }, [place]);
  const go = useCallback((url: string) => {
    const target = new URL(url, location.href);
    if (target.href !== location.href) window.history.pushState(null, "", target.href);
    else scrollPage(document.getElementById(parsePlace(target.search, target.hash).hash));
    setPlace(parsePlace(location.search, location.hash));
  }, []);
  // Keep the same download when switching views.
  const followLink = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = (event.target as Element).closest("a");
    if (!link || link.target || link.origin !== location.origin || link.pathname !== location.pathname || link.hash === "#contenido") return;
    event.preventDefault();
    go(link.href);
  };
  const guideName = "Mi Monje";
  const GuideIcon = Crosshair;
  const area = !state.lost && state.snapshot?.detector.available ? state.snapshot.detector.area : null;


  return <div onClick={followLink}>
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <header className="site-header">
      <div className="wrap header-row">
        <a className="brand" href="?vista=monje">
          <img src="./sigil.svg" alt="" width="44" height="48" />
          <span><strong>PoE2 Squad</strong><small>Conquistadores de Wraeclast · 1.0</small></span>
        </a>
        <nav className="views" aria-label="Vistas">
          <a className="view-btn" href="?vista=monje" aria-current={!place.trade ? "page" : undefined}><GuideIcon size={20} />{guideName}</a>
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
      <ViewBoundary reset={place.trade ? "trade" : tab}>
        {place.trade ? <TradeBanner data={data} monkLevel={monk.level} />
          : <MonkBanner level={monk.level} tab={tab} />}
      </ViewBoundary>
      <div className="tab-dock">
        <nav className="subnav" aria-label={place.trade ? "Secciones de Comercio" : "Secciones de " + guideName}>
          {tabs.map(({ key, label }) => {
            const Icon = icons[key] ?? Compass;
            return <a key={key} href={href(place.trade ? "comercio" : "monje", key)} aria-current={key === tab ? "location" : undefined}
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
        <ViewBoundary reset={place.trade + ":" + tab}>
          <Suspense fallback={<p role="status">Cargando…</p>}>
            {place.trade
              ? <TradeView data={data} tab={tab} hash={place.hash} alerts={alerts} seen={seen} hide={hide} restore={restore} monk={monk} />
              : <Monk hash={place.hash} tab={tab} data={data} monk={monk} area={area} />}
            <ScrollTo place={place} tab={tab} />
          </Suspense>
        </ViewBoundary>
      </div>
    </main>
    <footer className="site-footer"><div className="wrap">
      <span>PoE2 Squad · Proyecto independiente, sin afiliación ni respaldo de Grinding Gear Games.</span>
      <span>Precios de <a href="https://poe.ninja/poe2/economy/conquerorsofwraeclast/currency" target="_blank" rel="noreferrer">poe.ninja</a> y <a href="https://poe2scout.com/" target="_blank" rel="noreferrer">poe2scout</a> · {fmtDate(market.generatedAt)}</span>
    </div></footer>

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
