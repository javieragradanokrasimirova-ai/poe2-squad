/** Views, character routes and tabs. Old links keep working: `?vista=liche#…`
 * and `?vista=comercio#…` open the same sections as before. */
export type RouteKey = "monje" | "liche";
export type Tab = { key: string; label: string };

export const ROUTES: { key: RouteKey; name: string; build: string; home: string }[] = [
  { key: "monje", name: "Monje", build: "De ballesta a Palma fragmentadora", home: "monje" },
  { key: "liche", name: "Liche", build: "Drenar esencia y Contagio · mapas", home: "hoy" },
];
/** The route a device opens with until the player picks one. */
export const DEFAULT_ROUTE: RouteKey = "monje";

export const lichTabs: Tab[] = [
  { key: "hoy", label: "Hoy" }, { key: "combate", label: "Combate" }, { key: "gemas", label: "Gemas" },
  { key: "arbol", label: "Árbol" }, { key: "equipo", label: "Equipo" }, { key: "etapa", label: "Etapas" },
  { key: "faq", label: "Guía" },
];
export const monkTabs: Tab[] = [
  { key: "monje", label: "Ahora" }, { key: "monje-equipo", label: "Equipo" }, { key: "monje-gemas", label: "Gemas y pasivas" },
  { key: "monje-mapas", label: "Palma y mapas" },
];
export const tradeTabs: Tab[] = [
  { key: "comprar", label: "Comprar" }, { key: "vender", label: "Vender" }, { key: "precios", label: "Precios" },
  { key: "tasas", label: "Conversor" }, { key: "avisos", label: "Avisos" },
];

const aliases: Record<string, string> = {
  resumen: "hoy", mapas: "combate", defensa: "equipo", unicos: "equipo", ascendencia: "arbol", susurros: "arbol",
  cambios: "faq", movimientos: "precios", piezas: "comprar", partido: "vender",
};

export const isRouteKey = (value: unknown): value is RouteKey => value === "monje" || value === "liche";

export type Place = {
  trade: boolean; route: RouteKey; tab: string; hash: string;
  /** The address names the route, so it becomes the one to resume. */
  explicit: boolean;
};

const isMonkHash = (hash: string) => hash === "monje" || hash.startsWith("monje-");
/** A monk tab, or an anchor inside one (`#monje-mapas-arbol` opens Palma y mapas). */
const monkTab = (hash: string) =>
  monkTabs.find(t => t.key !== "monje" && (hash === t.key || hash.startsWith(t.key + "-")))?.key ?? "monje";

function cleanHash(raw: string) {
  const hash = raw.replace(/^#/, "");
  try { return decodeURIComponent(hash); } catch { return hash; }
}

export function parsePlace(search: string, rawHash: string, active: RouteKey): Place {
  const trade = new URLSearchParams(search).get("vista") === "comercio";
  const hash = cleanHash(rawHash);
  if (trade) {
    const section = hash.startsWith("precio-") ? "precios" : aliases[hash] ?? hash;
    // Slot and filter anchors (#ring, #t12-belt, #filtros) belong to Comprar.
    const tab = tradeTabs.find(t => t.key === section)?.key ?? "comprar";
    // #monje… opens the monk's purchases; the Lich's slots open the Lich's.
    if (tab === "comprar" && isMonkHash(hash)) return { trade, route: "monje", tab, hash, explicit: true };
    if (tab === "comprar" && lichShopAnchor(hash)) return { trade, route: "liche", tab, hash, explicit: true };
    return { trade, route: active, tab, hash, explicit: false };
  }
  if (isMonkHash(hash)) {
    return { trade, route: "monje", tab: monkTab(hash), hash, explicit: true };
  }
  const section = /^pasiva-\d+$/.test(hash) ? "arbol" : aliases[hash] ?? hash;
  const lich = lichTabs.find(t => t.key === section);
  if (lich) return { trade, route: "liche", tab: lich.key, hash, explicit: true };
  const home = ROUTES.find(r => r.key === active)!.home;
  return { trade, route: active, tab: home, hash, explicit: false };
}

export function tabsFor(place: Pick<Place, "trade" | "route">) {
  return place.trade ? tradeTabs : place.route === "monje" ? monkTabs : lichTabs;
}

export function href(view: "liche" | "comercio", key?: string) {
  return "?vista=" + view + (key ? "#" + key : "");
}

/** Lich anchors in Comercio that must open the Lich purchases whatever route is active. */
export function lichShopAnchor(hash: string) {
  return /^(t12-|filtros$|ring\d?$|belt$|jewel$|boots$|helmet$|chest$|gloves$|amulet$|focus$|wand$|staff$|main$|off$)/.test(hash);
}

export function pageTitle(place: Place) {
  return (place.trade ? "Comercio" : place.route === "monje" ? place.tab === "monje-mapas" ? "Palma y mapas del monje" : "Campaña del monje"
    : "Mi Liche") + " · PoE2 Squad";
}
