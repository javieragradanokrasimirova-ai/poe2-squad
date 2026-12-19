import { profileId } from "./profiles";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LocalState, Route, Stage } from "./types";
import { stale, type TradeLang } from "./market";
import { isLevel, isPanel, isStringList, useStored, useSynced } from "./store";
import { clampLevel, knownMarks } from "./monk";

export { useStored, useSynced } from "./store";
export { tradeUrl, type TradeLang } from "./market";

export const LOCAL_URL = "http://127.0.0.1:47811/";
export const local = isPanel();
const headers = { "X-Panel-Local": "1" };
/** The panel keeps reading sources while a page asks for its state (IDLE = 180 s). */
const POLL_VISIBLE = 4000, POLL_HIDDEN = 60_000;

export async function importCode(code: string) {
  if (!local) return false;
  const response = await fetch("/importar", { method: "POST", headers, body: code.trim(), credentials: "omit" });
  return response.ok;
}

const isLang = (value: unknown): value is TradeLang => value === "en" || value === "es";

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

/** State of the local panel: asks every 4 s while the page is visible and once a
 * minute while it is hidden, so the panel stays awake without busy polling. */
export function usePanelState() {
  const [snapshot, setSnapshot] = useState<LocalState | null>(null);
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (!local) return;
    let alive = true, busy = false, timer = 0, previous = "", startedAt = "";
    async function poll() {
      window.clearTimeout(timer);
      if (busy) return;
      busy = true;
      try {
        const response = await fetch("/estado", { headers, cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(6000) });
        if (!response.ok) throw new Error();
        const raw = await response.text();
        if (!alive) return;
        if (previous !== raw) {
          const value: LocalState = JSON.parse(raw);
          if (value.app !== "poe2-squad") throw new Error();
          // The panel updated itself and restarted: load its new page.
          if (startedAt && value.startedAt !== startedAt) return window.location.reload();
          startedAt = value.startedAt;
          if (profileId) { delete value.monk; value.detector = { ...value.detector, area: null }; }
          setSnapshot(value);
          previous = raw;
        }
        setLost(false);
      } catch {
        if (alive) setLost(true);
      } finally {
        busy = false;
        if (alive) timer = window.setTimeout(poll, document.visibilityState === "hidden" ? POLL_HIDDEN : POLL_VISIBLE);
      }
    }
    const wake = () => { if (document.visibilityState !== "hidden") poll(); };
    poll();
    document.addEventListener("visibilitychange", wake);
    return () => { alive = false; window.clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return { snapshot, lost };
}

/** Lich route state. The game zone only moves the Lich's stage while the Lich is
 * the active route: the log does not say which character entered the zone. */
export function useRoute(route: Route, followZone = true) {
  const example = route.gem?.levels.find(([gem]) => gem === 18)?.[1] ?? 65;
  // The example level is kept in this browser, so the guide opens where it was left.
  const [manualLevel, setManualLevel] = useStored("liche-nivel", example, isLevel);
  const { snapshot, lost } = usePanelState();
  const [lang, setLang] = useSynced<TradeLang>("trade-lang", "en", snapshot, isLang);
  const [picked, setPicked] = useState<string | null>(null);

  const level = snapshot?.level ?? manualLevel;
  const area = followZone ? snapshot?.detector.area : null;
  const current = (area && !stale(area.at, 90) ? stageByArea(route.stages, area.code, level) : undefined)
    ?? stageByLevel(route.stages, level);
  const viewed = route.stages.find(s => s.id === picked) ?? current;
  useEffect(() => { setPicked(null); }, [current.id]);
  const setLevel = useCallback((value: number) => { setManualLevel(Math.min(100, Math.max(1, Math.round(value) || 1))); }, [setManualLevel]);
  const automatic = !!snapshot?.level;
  return useMemo(() => ({
    level, snapshot, lost, automatic, setLevel, lang, setLang, current, viewed, view: setPicked,
  }), [level, snapshot, lost, automatic, setLevel, lang, setLang, current, viewed]);
}

export type RouteState = ReturnType<typeof useRoute>;

/** Monk campaign progress. Kept in the browser and, with the local panel, shared
 * with the player's other PC. Never mixed with the Lich's level or marks. */
export function useMonkProgress(snapshot: LocalState | null) {
  const [manualLevel, saveLevel] = useSynced("monk-level", 1, snapshot, isLevel, 800);
  const [manual, setManual] = useStored("monk-manual-view", false);
  const auto = profileId ? undefined : snapshot?.monk;
  const live = !manual ? auto?.sheet : undefined;
  const [preview, setPreview] = useState<number | null>(null);
  const level = live ? preview ?? live.level : manualLevel;
  const [marks, saveMarks] = useSynced<string[]>("monk-gear", [], snapshot, isStringList);
  const owned = useMemo(() => knownMarks(marks), [marks]);
  const setLevel = useCallback((value: number) => {
    if (live) setPreview(value === live.level ? null : clampLevel(value));
    else saveLevel(clampLevel(value));
  }, [live, saveLevel]);
  const toggle = useCallback((key: string) =>
    saveMarks(previous => previous.includes(key) ? previous.filter(k => k !== key) : [...previous, key]), [saveMarks]);
  const showManual = useCallback((value: boolean, importedLevel?: number) => {
    setPreview(null);
    if (value && importedLevel !== undefined) saveLevel(clampLevel(importedLevel));
    setManual(value);
  }, [setManual, saveLevel]);
  return useMemo(() => ({ level, setLevel, owned, toggle, live, auto, showManual, preview }),
    [level, setLevel, owned, toggle, live, auto, showManual, preview]);
}

export type MonkProgress = ReturnType<typeof useMonkProgress>;
