import { useEffect, useState } from "react";
import type { LocalState, Route, Stage, TradeQuery } from "./types";
import { stale } from "./market";

export const LOCAL_URL = "http://127.0.0.1:47811/";
export const local = location.hostname === "127.0.0.1" && document.querySelector('meta[name="panel-local"]') !== null;
const headers = { "X-Panel-Local": "1" };

export async function importCode(code: string) {
  if (!local) return false;
  const response = await fetch("/importar", { method: "POST", headers, body: code.trim(), credentials: "omit" });
  return response.ok;
}

export type TradeLang = "en" | "es";

export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(`poe2-squad-${key}`);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { window.localStorage.setItem(`poe2-squad-${key}`, JSON.stringify(value)); }
    catch { /* Private browsing can limit storage. Keep this session usable. */ }
  }, [key, value]);
  return [value, setValue] as const;
}

function stageByLevel(stages: Stage[], level: number) {
  return stages.find((s) => level >= s.levels[0] && level <= s.levels[1]) ?? stages[stages.length - 1];
}

function stageByArea(stages: Stage[], code: string, level: number) {
  const act = /^G([1-6])_/.exec(code);
  if (act) return stages.find((s) => s.area === `G${act[1]}`);
  if (/^(Map|G_Endgame)/.test(code)) {
    const maps = stages.filter((s) => s.area === "Map");
    return maps.find((s) => level <= s.levels[1]) ?? maps[maps.length - 1];
  }
  return undefined;
}

export function useRoute(route: Route) {
  const [manualLevel, setManualLevel] = useState(route.stages.find(s => s.area === "Map")?.levels[0] ?? 1);
  const [lang, setLang] = useStored<TradeLang>("trade-lang", "en");
  const [snapshot, setSnapshot] = useState<LocalState | null>(null);
  const [lost, setLost] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (!local) return;
    let alive = true;
    let timer = 0;
    let previous = "";
    async function poll() {
      try {
        const response = await fetch("/estado", { headers, cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(6000) });
        if (!response.ok) throw new Error();
        const raw = await response.text();
        if (!alive) return;
        if (previous !== raw) {
          const value: LocalState = JSON.parse(raw);
          if (value.app !== "poe2-squad") throw new Error();
          setSnapshot(value);
          previous = raw;
        }
        setLost(false);
      } catch {
        if (alive) setLost(true);
      } finally {
        if (alive) timer = window.setTimeout(poll, 4000);
      }
    }
    poll();
    return () => { alive = false; window.clearTimeout(timer); };
  }, []);

  const level = snapshot?.level ?? manualLevel;
  const area = snapshot?.detector.area;
  const current = (area && !stale(area.at, 90) ? stageByArea(route.stages, area.code, level) : undefined)
    ?? stageByLevel(route.stages, level);
  const viewed = route.stages.find(s => s.id === picked) ?? current;
  useEffect(() => { setPicked(null); }, [current.id]);
  return {
    level, snapshot, lost, automatic: !!snapshot?.level,
    setLevel: (value: number) => setManualLevel(Math.min(100, Math.max(1, Math.round(value) || 1))),
    lang, setLang, current, viewed, view: setPicked,
  };
}

export type RouteState = ReturnType<typeof useRoute>;

/** trade2 link with the character's level as the highest requirement the item may have. */
export function tradeUrl(league: string, lang: TradeLang, query: TradeQuery, maxLevel?: number) {
  const host = lang === "es" ? "https://es.pathofexile.com" : "https://www.pathofexile.com";
  const finalQuery = maxLevel
    ? { ...query, filters: { ...query.filters, req_filters: { filters: { lvl: { max: maxLevel } } } } }
    : query;
  const q = encodeURIComponent(JSON.stringify({ query: finalQuery, sort: { price: "asc" } }));
  return `${host}/trade2/search/poe2/${encodeURIComponent(league)}?q=${q}`;
}
