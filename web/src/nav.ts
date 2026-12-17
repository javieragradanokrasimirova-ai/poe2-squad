export type Tab = { key: string; label: string };
export const ROUTES = [{ key: "monje", name: "Monje", build: "De ballesta a Palma fragmentadora", home: "monje" }];
export const monkTabs: Tab[] = [
  { key: "monje", label: "Ahora" }, { key: "monje-equipo", label: "Campaña" }, { key: "monje-mapas", label: "Palma y mapas" },
];
export const tradeTabs: Tab[] = [
  { key: "precios", label: "Mercado" }, { key: "comprar", label: "Compras" },
  { key: "tasas", label: "Calculadora" }, { key: "avisos", label: "Avisos" },
];
const legacy = new Map(Object.entries({
  equipo:"monje-equipo", unicos:"monje-equipo", defensa:"monje-equipo", gemas:"monje-gemas",
  combate:"monje-gemas", mapas:"monje-mapas", arbol:"monje-mapas-arbol",
  ascendencia:"monje-mapas-arbol", susurros:"monje-mapas-arbol",
}));
export function parsePlace(search: string, rawHash: string, _previous?: string) {
  const trade = new URLSearchParams(search).get("vista") === "comercio";
  let hash = rawHash.replace(/^#/, "");
  try { hash = decodeURIComponent(hash); } catch { hash = ""; }
  if (trade) {
    if (hash === "partido") hash = "vender";
    const tab = tradeTabs.find(t => t.key === hash)?.key ??
      (!hash || hash === "movimientos" || hash === "vender" || hash.startsWith("precio-") ? "precios" : "comprar");
    return { trade, route: "monje", tab, hash, explicit: true };
  }
  hash = legacy.get(hash) ?? (/^pasiva-\d+$/.test(hash) ? "monje-mapas-arbol" : hash);
  const tab = /^monje-mapas(?:-|$)/.test(hash) ? "monje-mapas"
    : /^monje-(equipo|gemas)(?:-|$)/.test(hash) ? "monje-equipo" : "monje";
  return { trade, route: "monje", tab, hash, explicit: true };
}
export type Place = ReturnType<typeof parsePlace>;
export function href(view: "monje" | "comercio", key?: string) {
  return "?vista=" + view + (key ? "#" + key : "");
}
export function pageTitle(place: Place) {
  const title = (place.trade ? tradeTabs : monkTabs).find(t => t.key === place.tab)?.label;
  return title + (place.trade ? " · Comercio" : " · Monje") + " · PoE2 Squad";
}
// Never return the browser's scroll promise as a React effect cleanup.
export function scrollPage(target: Element | null): void {
  if (target) target.scrollIntoView({ block: "start", behavior: "instant" });
  else window.scrollTo({ top: 0, behavior: "instant" });
}
