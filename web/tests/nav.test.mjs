import { test } from "node:test";
import assert from "node:assert/strict";
import { href, monkTabs, tradeTabs, pageTitle, parsePlace, scrollPage } from "../src/nav.ts";

test("every primary link opens its own section and title", () => {
  for (const [view, tabs] of [["monje", monkTabs], ["comercio", tradeTabs]]) {
    for (const {key, label} of tabs) {
      const url = new URL(href(view, key), "https://example.org/");
      const place = parsePlace(url.search, url.hash, "liche");
      assert.equal(place.tab, key);
      assert.ok(pageTitle(place).startsWith(label));
    }
  }
});
test("archived links lead to the corresponding Monk section", () => {
  for (const [hash, tab] of Object.entries({arbol:"monje-mapas", "pasiva-12":"monje-mapas", gemas:"monje-equipo", "monje-gemas":"monje-equipo", "%zz":"monje", "monje-mapas-compra-staff":"monje-mapas"})) {
    assert.equal(parsePlace("?vista=liche", "#"+hash).tab, tab);
  }
  for (const hash of ["vender","partido","precio-x","movimientos"]) {
    assert.equal(parsePlace("?vista=comercio", "#"+hash).tab, "precios");
  }
});
test("scroll promises never escape as React effect cleanup", () => {
  const previous = globalThis.window;
  let calls = 0;
  const scroll = async () => { calls++; };
  try {
    globalThis.window = { scrollTo: scroll };
    assert.equal(scrollPage(null), undefined);
    assert.equal(scrollPage({scrollIntoView: scroll}), undefined);
    assert.equal(calls, 2);
  } finally { globalThis.window = previous; }
});
