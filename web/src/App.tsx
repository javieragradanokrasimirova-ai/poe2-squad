import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import {
  Activity, BookOpen, Calculator, Bell, ChartNoAxesCombined, Compass, Gem, Network, RefreshCw, Scale, ScrollText,
  Shield, ShoppingBag, Star, Swords, Wallet,
} from "lucide-react";
import type { Alert, Dashboard } from "./types";
import { useDashboard, type Feed, type Ready } from "./feed";
import { nextBoundary, useNow } from "./clock";
import { href, monkTabs, tradeTabs, pageTitle, parsePlace, scrollPage, type Place } from "./nav";
import { local, useMonkProgress, usePanelState, useSynced } from "./route";
import { activeAlerts, exchangeTime, freshness, hideAlert, isCurrent, type Freshness as Tier } from "./market";
import { isStringList } from "./store";
import { MonkCampaign } from "./components/monk/MonkCampaign";
import { Counter, PageHead, Profile, TextLink } from "./components/monk/Common";
import { useJourney } from "./components/monk/journey";
import { CharacterPicker } from "./CharacterPicker";
import { Portfolio } from "./Portfolio";
import { Coin } from "./components/shared/MarketUI";
import { ago, fmtDate } from "./components/shared/ui";

const TradeView = lazy(() => import("./components/trade/TradeView").then(m => ({ default: m.TradeView })));

const icons: Record<string, typeof Compass> = {
  monje: Compass, "monje-armamento": Shield, "monje-habilidades": Gem, "monje-arbol": Network,
  "monje-guia": BookOpen, "monje-compras": ShoppingBag,
  comprar: ShoppingBag, precios: ChartNoAxesCombined, tasas: Calculator, avisos: Bell,
  seguimiento: Star, senales: Activity, patrimonio: Wallet, tablillas: ScrollText,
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

function OldRate({ market }: { market: Dashboard["market"] }) {
  const now = useNow(60_000);
  return freshness(market,now)==="fresh" ? null :
    <small className="old-rate">{ago(exchangeTime(market),now)}</small>;
}

function FeedWarning({ market, error }: { market: Dashboard["market"]; error: string }) {
  const now = useNow(60_000);
  const tier = freshness(market, now);
  if (tier === "fresh" && !error) return null;
  const text = tier === "other" ? "No hay cotizaciones de " + market.targetLaunchLeague + ". Se han ocultado los precios de otras ligas."
    : error ? "No se pudo actualizar (" + error + "). Se muestran los precios descargados " + ago(market.generatedAt, now) + ". Se reintentará automáticamente."
    : "Tasas del intercambio del " + fmtDate(exchangeTime(market)) + ". Confirma los importes en el juego antes de operar.";
  return <p className="notice feed-warning" role="status">{text}</p>;
}

/** Detail pages keep the market list and its scroll position when the selected item changes. */
function ScrollTo({ place }: { place: Place }) {
  const { hash, section, trade } = place;
  const anchor = trade && (section === "precios" || section === "seguimiento") ? "" : hash;
  useEffect(() => {
    const target = anchor === "vender" ? document.getElementById("vender") : null;
    scrollPage(target);
  }, [trade, section, anchor]);
  return null;
}

export function Workspace({ feed }: { feed: Feed & { data: Ready } }) {
  const { data, loading, error, refresh, checkedAt } = feed;
  const { market } = data;
  const [place, setPlace] = useState(() => parsePlace(location.search, location.hash));
  const { section: tab } = place;
  const tabs = place.trade ? tradeTabs : monkTabs;
  const state = usePanelState();
  const monk = useMonkProgress(state.snapshot);
  const area = !state.lost && state.snapshot?.detector.available ? state.snapshot.detector.area : null;
  const build = useJourney(monk, data, area, state.lost);
  const { showProfile } = build;
  useEffect(() => { showProfile(false); }, [place, showProfile]);
  const [seen, setSeen] = useSynced<string[]>("hidden-alerts", [], state.snapshot, isStringList);
  const alerts = useActiveAlerts(data.alerts);
  const unread = useMemo(() => alerts.filter(a => !seen.includes(a.id)), [alerts, seen]);
  const hide = useCallback((id: string) => setSeen(previous => hideAlert(previous, id)), [setSeen]);
  const restore = useCallback(() => setSeen(previous => previous.filter(id => !alerts.some(a => a.id === id))), [setSeen, alerts]);
  useEffect(() => {
    const onBack = () => setPlace(parsePlace(location.search, location.hash));
    window.addEventListener("popstate", onBack);
    window.addEventListener("hashchange", onBack);
    return () => { window.removeEventListener("popstate", onBack); window.removeEventListener("hashchange", onBack); };
  }, []);
  useEffect(() => { document.title = pageTitle(place); }, [place]);
  const go = useCallback((url: string) => {
    const target = new URL(url, location.href);
    if (target.href !== location.href) window.history.pushState(null, "", target.href);
    else scrollPage(null);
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
  const showLevel = !place.trade || tab === "comprar";
  return <div onClick={followLink} className="squad">
    <a className="skip-link" href="#contenido" onClick={event => {
      event.preventDefault();
      const content = document.getElementById("contenido");
      content?.focus({preventScroll:true}); scrollPage(content);
    }}>Saltar al contenido</a>
    <div className="mast">
      <header className="crest-row frame">
        <a className="crest" href="?vista=monje">
          <img src="./sigil.svg" alt="" width="40" height="45"/>
          <span><strong>PoE2 Squad</strong><small>Conquistadores de Wraeclast · 1.0</small></span>
        </a>
        <nav className="primary-nav" aria-label="Vistas">
          <a href="?vista=monje" aria-current={!place.trade ? "page" : undefined}><Swords size={19}/>Mi build</a>
          <a href="./ritualista.html">Ritualista</a>
          <a href="./granja.html">Granja</a>
          <a href="?vista=comercio" aria-current={place.trade ? "page" : undefined}><Scale size={19}/>Mercado
            {unread.some(a => a.urgency === "alta") && <i className="urgent-dot" title="Avisos prioritarios"/>}
          </a>
        </nav>
        <div className="account">
          {isCurrent(market) && <a className="quick-rate" href="?vista=comercio#tasas"
            title={"Abrir conversor · Intercambio del " + fmtDate(exchangeTime(market))}>
            <Coin unit="divine" value={1} label={false}/><i>≈</i><Coin unit="exalted" value={market.rates.divineToExalted} label={false}/>
            {market.rates.divineToChaos && <><i>≈</i><Coin unit="chaos" value={market.rates.divineToChaos} label={false}/></>}
            {!place.trade && <OldRate market={market}/>}
          </a>}
          <div className="character-slot"><CharacterPicker/></div>
        </div>
      </header>
      <div className="wayfinding">
        <div className="frame way-row">
          <nav className="section-nav" aria-label={place.trade ? "Secciones de Mercado" : "Secciones de Mi build"}>
            {tabs.map(({ key, label }) => {
              const Icon = icons[key] ?? Compass;
              return <a key={key} href={href(place.trade ? "comercio" : "monje", key)}
                aria-current={key === tab ? "location" : undefined}
                ref={el => {
                  if (!el || key !== tab || !el.parentElement) return;
                  const rail = el.parentElement;
                  if (el.offsetLeft < rail.scrollLeft || el.offsetLeft + el.offsetWidth > rail.scrollLeft + rail.clientWidth)
                    rail.scrollLeft = el.offsetLeft - 16;
                }}>
                <Icon size={17}/>{label}{key === "avisos" && unread.length > 0 && <span className="nav-count">{unread.length}</span>}
              </a>;
            })}
          </nav>
          {showLevel ? <div className="level-tools">
            <button type="button" className="profile-link" onClick={() => showProfile(true)} aria-haspopup="dialog">
              <ScrollText size={16}/>{monk.live ? "PoB2 automático" : build.sheet ? "Ficha de PoB2" : "Importar PoB2"}
              {monk.live && <i className="league-dot" data-tier={state.lost ? "late" : "fresh"}/>}
            </button>
            {monk.preview != null && monk.live ?
              <button className="preview-link" title="Volver al nivel de la ficha" onClick={() => monk.setLevel(monk.live!.level)}>Volver al {monk.live.level}</button> :
              <span>Nivel</span>}
            <Counter label="Nivel del monje" value={monk.level} min={1} max={100} set={monk.setLevel}/>
          </div> : <div className="feed-tools">
            <Freshness market={market} error={error} checkedAt={checkedAt}/>
            <button type="button" className="refresh" onClick={refresh} disabled={loading} title="Buscar precios nuevos" aria-label="Buscar precios nuevos">
              <RefreshCw size={16} className={loading ? "spinning" : ""}/>
            </button>
          </div>}
        </div>
      </div>
    </div>
    <main id="contenido" tabIndex={-1} className="frame stage-body">
      {place.trade && <FeedWarning market={market} error={error}/>}
      {monk.preview != null && monk.live && showLevel && <p className="preview-note" role="status">Vista previa de nivel {monk.level} · Ficha de nivel {monk.live.level} sin cambios.</p>}
      <ViewBoundary reset={place.trade + ":" + tab}>
        <Suspense fallback={<p className="loading-view" role="status">Cargando…</p>}>
          {place.trade ? tab === "patrimonio" ? <div className="portfolio-page">
            <PageHead title="Patrimonio y objetivos" eyebrow={"Mercado · " + data.market.league}>
              <TextLink href="#seguimiento">Ver seguimiento</TextLink>
            </PageHead>
            <div className="folio folio-pad"><Portfolio data={data}/></div>
          </div> :
            <TradeView data={data} tab={tab} hash={place.hash} alerts={alerts} seen={seen} hide={hide} restore={restore} build={build}/>
            : <MonkCampaign hash={place.hash} tab={tab} build={build}/>}
          <ScrollTo place={place}/>
        </Suspense>
      </ViewBoundary>
    </main>
    {build.profileOpen && <Profile build={build}/>}
    <footer className="site-footer"><div className="frame">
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
