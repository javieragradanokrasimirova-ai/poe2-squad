import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ROUTE, ROUTES, href, isRouteKey, lichShopAnchor, pageTitle, parsePlace, tabsFor } from "../src/nav.ts";

const guide = (hash, active = "liche") => parsePlace("?vista=liche", hash, active);
const trade = (hash, active = "liche") => parsePlace("?vista=comercio", hash, active);

test("old guide links open the same Lich sections and make the Lich the route to resume", () => {
  const cases = {
    "#hoy": "hoy", "#resumen": "hoy", "#combate": "combate", "#mapas": "combate", "#gemas": "gemas",
    "#arbol": "arbol", "#ascendencia": "arbol", "#susurros": "arbol", "#pasiva-51169": "arbol",
    "#equipo": "equipo", "#defensa": "equipo", "#unicos": "equipo", "#etapa": "etapa", "#faq": "faq", "#cambios": "faq",
  };
  for (const [hash, tab] of Object.entries(cases)) {
    for (const active of ["monje", "liche"]) {
      const place = guide(hash, active);
      assert.deepEqual([place.trade, place.route, place.tab, place.explicit], [false, "liche", tab, true], hash + " from " + active);
      assert.equal(place.hash, hash.slice(1));
    }
  }
});

test("monk links open the monk route and keep unknown monk sections on its first tab", () => {
  assert.deepEqual([guide("#monje").route, guide("#monje").tab, guide("#monje").explicit], ["monje", "monje", true]);
  assert.equal(guide("#monje-equipo").tab, "monje-equipo");
  assert.equal(guide("#monje-gemas").tab, "monje-gemas");
  assert.equal(guide("#monje-otra").tab, "monje");
  assert.equal(guide("#monje-mapas").tab, "monje-mapas");
  for (const hash of ["#monje-mapas-arbol", "#monje-mapas-compras", "#monje-mapas-compra-staff", "#monje-mapas-transicion"]) {
    assert.deepEqual([guide(hash).route, guide(hash).tab, guide(hash).explicit], ["monje", "monje-mapas", true], hash);
  }
  // Anchors of other monk tabs keep their tab; a lookalike prefix does not count.
  assert.equal(guide("#monje-equipo-x").tab, "monje-equipo");
  assert.equal(guide("#monje-mapasx").tab, "monje");
});

test("an address without a known section resumes the active route at its first tab", () => {
  for (const route of ROUTES) {
    for (const hash of ["", "#", "#contenido", "#desconocido"]) {
      const place = guide(hash, route.key);
      assert.deepEqual([place.route, place.tab, place.explicit], [route.key, route.home, false]);
    }
  }
  assert.equal(parsePlace("", "", "monje").tab, "monje");
  assert.equal(DEFAULT_ROUTE, "monje");
});

test("trade links keep their tabs; slot anchors pick the right character's purchases", () => {
  assert.equal(trade("#precio-divine").tab, "precios");
  assert.equal(trade("#movimientos").tab, "precios");
  assert.equal(trade("#piezas").tab, "comprar");
  assert.equal(trade("#partido").tab, "vender");
  assert.equal(trade("#tasas").tab, "tasas");
  assert.equal(trade("#avisos").tab, "avisos");
  for (const hash of ["#ring", "#ring1", "#belt", "#jewel", "#t12-belt", "#t12-topes", "#filtros"]) {
    const place = trade(hash, "monje");
    assert.deepEqual([place.tab, place.route, place.explicit], ["comprar", "liche", true], hash);
  }
  const monk = trade("#monje", "liche");
  assert.deepEqual([monk.tab, monk.route, monk.explicit], ["comprar", "monje", true]);
  for (const active of ["monje", "liche"]) {
    const plain = trade("#comprar", active);
    assert.deepEqual([plain.tab, plain.route, plain.explicit], ["comprar", active, false]);
    assert.equal(trade("", active).tab, "comprar");
    assert.equal(trade("#precios", active).explicit, false);
  }
});

test("encoded anchors are decoded and malformed ones do not break navigation", () => {
  assert.equal(guide("#pasiva-%35%31%31%36%39").tab, "arbol");
  assert.equal(guide("#%E0%A4%A").tab, "hoy");
});

test("tabs, links and titles follow the view and the route", () => {
  assert.deepEqual(tabsFor({ trade: false, route: "monje" }).map(t => t.key), ["monje", "monje-equipo", "monje-gemas", "monje-mapas"]);
  assert.equal(tabsFor({ trade: false, route: "liche" })[0].key, "hoy");
  assert.equal(tabsFor({ trade: true, route: "monje" })[0].key, "comprar");
  assert.equal(href("liche", "monje"), "?vista=liche#monje");
  assert.equal(href("comercio"), "?vista=comercio");
  assert.equal(pageTitle(guide("#monje")), "Campaña del monje · PoE2 Squad");
  assert.equal(pageTitle(guide("#monje-mapas-arbol")), "Palma y mapas del monje · PoE2 Squad");
  assert.equal(pageTitle(guide("#hoy")), "Mi Liche · PoE2 Squad");
  assert.equal(pageTitle(trade("#avisos")), "Comercio · PoE2 Squad");
  assert.equal(isRouteKey("monje") && isRouteKey("liche"), true);
  assert.equal(isRouteKey("bruja") || isRouteKey(null), false);
  assert.equal(lichShopAnchor("monje"), false);
});
