import { scopedKey, profileId } from "./profiles.ts";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { LocalState } from "./types";

/** Browser marks. Same keys as before (`poe2-squad-<key>`), so existing marks survive.
 * Every hook reading a key sees the same value, also across open tabs. */
const PREFIX = "poe2-squad-";
const listeners = new Map<string, Set<() => void>>();
const memory = new Map<string, string | null>();

export const isPanel = () => typeof location !== "undefined" && location.hostname === "127.0.0.1"
  && typeof document !== "undefined" && document.querySelector('meta[name="panel-local"]') !== null;

function storage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

export function readRaw(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  let raw: string | null = null;
  try { raw = storage()?.getItem(PREFIX + key) ?? null; } catch { /* storage blocked */ }
  memory.set(key, raw);
  return raw;
}

export function writeRaw(key: string, raw: string) {
  if (memory.get(key) === raw) return;
  memory.set(key, raw);
  try { storage()?.setItem(PREFIX + key, raw); } catch { /* private browsing: keep it for this session */ }
  listeners.get(key)?.forEach(notify => notify());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", event => {
    if (!event.key?.startsWith(PREFIX)) return;
    const key = event.key.slice(PREFIX.length);
    memory.set(key, event.newValue);
    listeners.get(key)?.forEach(notify => notify());
  });
}

/** Parse a stored value; a corrupt or foreign value falls back to the default. */
export function decode<T>(raw: string | null, fallback: T, valid?: (value: unknown) => value is T): T {
  if (raw === null) return fallback;
  try {
    const value: unknown = JSON.parse(raw);
    return !valid || valid(value) ? value as T : fallback;
  } catch {
    return fallback;
  }
}

export const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 300 && value.every(v => typeof v === "string" && v.length <= 120);
export const isLevel = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 100;

type Update<T> = T | ((previous: T) => T);

export function useStored<T>(key: string, initial: T, valid?: (value: unknown) => value is T) {
  key = scopedKey(key, profileId);
  const fallback = useRef(initial).current;
  const subscribe = useCallback((notify: () => void) => {
    const set = listeners.get(key) ?? new Set();
    set.add(notify);
    listeners.set(key, set);
    return () => { set.delete(notify); };
  }, [key]);
  const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => null);
  const value = useMemo(() => decode(raw, fallback, valid), [raw, fallback, valid]);
  const set = useCallback((next: Update<T>) => {
    const current = decode(readRaw(key), fallback, valid);
    const value = typeof next === "function" ? (next as (previous: T) => T)(current) : next;
    writeRaw(key, JSON.stringify(value));
    return value;
  }, [key, fallback, valid]);
  return [value, set] as const;
}

const headers = { "X-Panel-Local": "1" };
const pending = new Map<string, number>();

/** Send a mark to the local panel, which shares it with the player's other PC.
 * Quick repeated changes (a level counter) travel once. */
function share(key: string, value: unknown, delay: number) {
  window.clearTimeout(pending.get(key));
  pending.set(key, window.setTimeout(() => {
    pending.delete(key);
    fetch("/ajustes", {
      method: "POST", credentials: "omit",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    }).catch(() => { /* The browser copy stays; the next change is sent again. */ });
  }, delay));
}

/** A mark kept in the browser and, in the local panel, shared with the player's other PC. */
export function useSynced<T>(key: string, initial: T, snapshot: LocalState | null,
  valid?: (value: unknown) => value is T, delay = 0) {
  const [value, setValue] = useStored<T>(key, initial, valid);
  const isolated = scopedKey(key, profileId) !== key;
  const remote = isolated ? undefined : snapshot?.settings?.[key];
  const incoming = remote === undefined || (valid && !valid(remote)) ? undefined : JSON.stringify(remote);
  const local = !isolated && isPanel();

  const save = useCallback((next: Update<T>) => {
    const value = setValue(next);
    if (local) share(key, value, delay);
  }, [setValue, local, key, delay]);

  // A newer value from the panel (this PC or the other one) replaces the browser copy.
  useEffect(() => { if (incoming !== undefined) writeRaw(key, incoming); }, [key, incoming]);
  // Marks made before the panel could share them.
  const connected = !!snapshot;
  useEffect(() => {
    if (!connected || incoming !== undefined || !local) return;
    const raw = readRaw(key);
    if (raw !== null && raw !== JSON.stringify(initial)) share(key, decode(raw, initial, valid), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);
  return [value, save] as const;
}
