import { useCallback, useEffect, useMemo, useState } from "react";
import { useStored } from "../../store";
import { gaps, type Sheet } from "../../monkProfile";
import type { Dashboard, LocalState, MarketItem } from "../../types";
import { isCurrent } from "../../market";
import type { MonkProgress } from "../../route";
import { MONK_GEAR, gearPlan, type MonkGear } from "../../monk";
import {
  BUDGETS, normalizeProgress, purchasesFor, toggle,
  type EndgameProgress, type MonkTreeData,
} from "../../monkEndgame";

/** Only existing storage keys here. Never mix a PoB export, a manual counter and a stash mark. */
export function useEndgameProgress() {
  const [raw, setRaw] = useStored<unknown>("monk-endgame", null);
  const progress = useMemo(() => normalizeProgress(raw), [raw]);
  const update = useCallback((change: (p: EndgameProgress) => EndgameProgress) =>
    setRaw((previous: unknown) => change(normalizeProgress(previous))), [setRaw]);
  return [progress, update] as const;
}

function isSheet(sheet: unknown): sheet is Sheet | null {
  if (sheet === null) return true;
  if (!sheet || typeof sheet !== "object") return false;
  const s = sheet as Sheet;
  const strings = (arr: unknown, max: number) => Array.isArray(arr) && arr.length <= max && arr.every(x => typeof x === "string");
  return Number.isInteger(s.level) && s.level > 0 && s.level <= 100 && strings(s.nodes, 400) && strings(s.skills, 100)
    && !!s.stats && typeof s.stats === "object" && Object.values(s.stats).every(Number.isFinite)
    && !!s.items && typeof s.items === "object" && Object.values(s.items).every(x => typeof x === "string");
}

export function useJourney(monk: MonkProgress, data: Dashboard, area: LocalState["detector"]["area"], lost: boolean) {
  const [manual, saveSheet] = useStored<Sheet | null>("monk-sheet-v1", null, isSheet);
  const [progress, update] = useEndgameProgress();
  const [boss, setBoss] = useState(false);
  const [profileOpen, showProfile] = useState(false);
  const sheet = monk.live && isSheet(monk.live) ? monk.live : manual;
  const level = monk.level;
  const palm = level >= 41 && progress.decision === "palma";
  const budget = BUDGETS.find(b => b.id === progress.budget) ?? BUDGETS[1];
  const missing = gaps(sheet?.stats ?? {});
  const plan = gearPlan(level, monk.owned);
  const list = purchasesFor(budget.div, level, progress.buys);
  // A known amulet or gem in the export is a reason to compare, not evidence of its modifiers or of a sale.
  const detected = (id: string) => id === "petals" ? /^Eventide Petals$/i.test(sheet?.items.Amulet ?? "") :
    id === "ailith" ? !!sheet?.skills.includes("Ailith's Chimes") : false;
  const nextBuy = list.find(p => p.level <= level && !p.avoid && !progress.buys.includes(p.id) && !detected(p.id)
    && !(p.id === "maligaro" && progress.buys.includes("gloves")) && !(p.id === "gloves" && progress.buys.includes("maligaro")));
  const mark = (list: "steps" | "buys" | "gear", id: string) =>
    update(p => ({ ...p, [list]: toggle(p[list], id) }));
  return {
    monk, level, data, area, lost, sheet, manual, saveSheet, progress, update, mark, palm, budget, missing,
    plan, list, nextBuy, detected, boss, setBoss, profileOpen, showProfile, league: data.market.targetLaunchLeague,
  };
}
export type Journey = ReturnType<typeof useJourney>;
export type WithBuild = { build: Journey };

let cache: MonkTreeData | null = null;
let loading: Promise<MonkTreeData> | null = null;
export function useMonkTree() {
  const [tree, setTree] = useState(cache);
  const [error, setError] = useState(false);
  const [tryNumber, retry] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(false);
    loading ??= fetch("./data/monk-tree-1.0.json", { cache: "no-cache" })
      .then(r => r.ok ? r.json() as Promise<MonkTreeData> : Promise.reject(Error("HTTP " + r.status)))
      .then(data => {
        if (data.class !== "Monk" || !data.stages?.length || !data.info) throw Error("Falta la ruta");
        return cache = data;
      }).catch(e => { loading = null; throw e; });
    loading.then(x => { if (alive) setTree(x); }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [tryNumber]);
  return { tree, error, retry: () => retry(x => x + 1) };
}

export function slotItem(names: readonly string[], level: number): MonkGear | undefined {
  return MONK_GEAR.find(g => names.includes(g.en) && level >= g.level && (!g.until || level < g.until));
}
export function modeFor(hash: string, palm: boolean) {
  if (hash.startsWith("monje-mapas")) return true;
  if (hash.startsWith("monje-equipo") || hash.startsWith("monje-gemas")) return false;
  return palm;
}
/** Only exact name/id matches in this league. A variant with a similar name is a different item. */
export function priceFor(data: Dashboard & { catalog?: MarketItem[] }, en: string, id?: string) {
  if (!isCurrent(data.market)) return undefined;
  const match = (i: MarketItem) => id ? i.id === id : i.name === en;
  return data.watch.find(match) ?? data.catalog?.find(match);
}
export function itemLink(id: string) { return "?vista=monje#monje-mapas-compra-" + id; }
export function sectionLink(maps: boolean, type: "gemas" | "equipo" | "compras", item?: string) {
  const page = maps ? "monje-mapas-" + type : type === "compras" ? "monje-equipo-compras" : "monje-" + type;
  return "?vista=monje#" + page + (item ? "-" + item : "");
}
export const external = { target: "_blank", rel: "noreferrer" };
export function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
