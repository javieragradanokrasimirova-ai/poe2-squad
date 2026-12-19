export type Tab = { key: string; label: string };
export const ROUTES = [{ key: "monje", name: "Monje", build: "De ballesta a Palma fragmentadora", home: "monje" }];
export const monkTabs: Tab[] = [
  { key: "monje", label: "Ahora" }, { key: "monje-arbol", label: "Árbol" },
  { key: "monje-habilidades", label: "Gemas" }, { key: "monje-armamento", label: "Equipo" },
  { key: "monje-compras", label: "Compras" }, { key: "monje-guia", label: "Guía" },
];
export const tradeTabs: Tab[] = [
  { key: "precios", label: "Precios" }, { key: "seguimiento", label: "Seguimiento" },
  { key: "patrimonio", label: "Patrimonio" }, { key: "senales", label: "Señales" },
  { key: "comprar", label: "Compras" }, { key: "tablillas", label: "Tablillas" },
  { key: "tasas", label: "Calculadora" }, { key: "avisos", label: "Avisos" },
];
const legacy = new Map(Object.entries({
  equipo:"monje-equipo", unicos:"monje-equipo", defensa:"monje-equipo", gemas:"monje-gemas",
  combate:"monje-gemas", mapas:"monje-mapas", arbol:"monje-mapas-arbol",
  ascendencia:"monje-mapas-ascendencia", susurros:"monje-mapas-arbol",
  campana:"monje-guia-campana", guia:"monje-guia", ahora:"monje",
}));

/** 'tab' preserves the public parser contract. 'section' is the selected page in the new navigation. */
export function parsePlace(search: string, rawHash: string, _previous?: string) {
  const view = new URLSearchParams(search).get("vista");
  const trade = view === "comercio" || view === "mercado";
  let hash = rawHash.replace(/^#/, "");
  try { hash = decodeURIComponent(hash); } catch { hash = ""; }
  if (trade) {
    if (hash === "partido") hash = "vender";
    const tab = tradeTabs.find(t => t.key === hash)?.key ??
      (!hash || hash === "movimientos" || hash === "vender" || hash.startsWith("precio-") ? "precios" :
        hash.startsWith("seguimiento-") ? "seguimiento" : hash === "oportunidades" ? "patrimonio" : "comprar");
    const section = hash === "movimientos" || hash === "vender" ? "senales" : tab;
    return { trade, route: "monje", tab, section, hash, explicit: true };
  }
  hash = legacy.get(hash) ?? hash;
  const passive = /^pasiva-\d+$/.test(hash);
  const tab = monkTabs.find(t => t.key === hash)?.key ??
    (passive || /^monje-mapas(?:-|$)/.test(hash) ? "monje-mapas"
      : /^monje-(equipo|gemas)(?:-|$)/.test(hash) ? "monje-equipo"
      : hash.startsWith("monje-guia-") ? "monje-guia" : "monje");
  let section = tab;
  if (tab === "monje-mapas" || tab === "monje-equipo") {
    section = passive || /-(arbol|ascendencia)(?:-|$)/.test(hash) ? "monje-arbol"
      : /-gemas(?:-|$)/.test(hash) ? "monje-habilidades"
      : /-compras?(?:-|$)/.test(hash) ? "monje-compras"
      : /-equipo(?:-|$)/.test(hash) ? "monje-armamento" : "monje-guia";
  }
  return { trade, route: "monje", tab, section, hash, explicit: true };
}
export type Place = ReturnType<typeof parsePlace>;
export function href(view: "monje" | "comercio", key?: string) {
  return "?vista=" + view + (key ? "#" + key : "");
}
export function pageTitle(place: Place) {
  const title = (place.trade ? tradeTabs : monkTabs).find(t => t.key === place.section)?.label;
  return title + (place.trade ? " · Mercado" : " · Mi build") + " · PoE2 Squad";
}
export function scrollPage(target: Element | null): void {
  if (target) target.scrollIntoView({ block: "start", behavior: "instant" });
  else window.scrollTo({ top: 0, behavior: "instant" });
}
