/** Which stage the character is in: from the local detector when connected, otherwise by hand. */
import { useEffect, useState } from "react";
import type { Route, Stage, TradeQuery } from "./types";

export const DETECTOR_URL = "http://127.0.0.1:47811/estado";

export type Character = { name: string; class: string; level: number; at: string };
type Snapshot = { app: string; characters: Character[]; area: { code: string; level: number } | null };
export type Link = "off" | "waiting" | "on" | "lost";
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

export function useRoute(route: Route, defaultLevel: number) {
  const [manualLevel, setManualLevel] = useStored("map-level", initialLevel(defaultLevel));
  const [auto, setAuto] = useStored("auto", false);
  const [preferred, setPreferred] = useStored("character", "");
  const [lang, setLang] = useStored<TradeLang>("trade-lang", "en");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [link, setLink] = useState<Link>("off");
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (!auto) {
      setLink("off");
      setSnapshot(null);
      return;
    }
    let alive = true;
    let timer = 0;
    setLink("waiting");
    const poll = () => {
      fetch(DETECTOR_URL, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((data: Snapshot) => {
          if (!alive) return;
          setSnapshot(data);
          setLink("on");
        })
        .catch(() => alive && setLink("lost"))
        .finally(() => {
          if (alive) timer = window.setTimeout(poll, 4000);
        });
    };
    poll();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [auto]);

  const characters = snapshot?.characters ?? [];
  const character = characters.find((c) => c.name === preferred) ?? characters[0];

  // Remember the detected level so it survives closing the detector.
  useEffect(() => {
    if (character) setManualLevel(character.level);
  }, [character?.name, character?.level]);

  const level = character?.level ?? manualLevel;
  const area = snapshot?.area;
  const current = (area ? stageByArea(route.stages, area.code, level) : undefined) ?? stageByLevel(route.stages, level);
  const viewed = route.stages.find((s) => s.id === picked) ?? current;

  // Moving to a new stage brings the view back to it.
  useEffect(() => {
    setPicked(null);
  }, [current.id]);

  return {
    level,
    setLevel: (value: number) => setManualLevel(Math.min(100, Math.max(1, Math.round(value) || 1))),
    auto,
    setAuto,
    link,
    character,
    characters,
    selectedCharacter: characters.indexOf(character),
    selectCharacter: (index: number) => {
      if (characters[index]) setPreferred(characters[index].name);
    },
    lang,
    setLang,
    current,
    viewed,
    view: setPicked,
  };
}

export type RouteState = ReturnType<typeof useRoute>;

function initialLevel(base: number) {
  try {
    const level = Number(window.localStorage.getItem("poe2-squad-level"));
    return Number.isInteger(level) && level > base && level <= 100 ? level : base;
  } catch { return base; }
}

/** trade2 link with the character's level as the highest requirement the item may have. */
export function tradeUrl(league: string, lang: TradeLang, query: TradeQuery, maxLevel?: number) {
  const host = lang === "es" ? "https://es.pathofexile.com" : "https://www.pathofexile.com";
  const finalQuery = maxLevel
    ? { ...query, filters: { ...query.filters, req_filters: { filters: { lvl: { max: maxLevel } } } } }
    : query;
  const q = encodeURIComponent(JSON.stringify({ query: finalQuery, sort: { price: "asc" } }));
  return `${host}/trade2/search/poe2/${encodeURIComponent(league)}?q=${q}`;
}
