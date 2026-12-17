import { useCallback, useEffect, useRef, useState } from "react";
import type { Dashboard, Guide, Route } from "./types";

export type Ready = Dashboard & { guide: Guide; route: Route };

/** How often the page asks for new prices while it is visible. The public data
 * changes every 20-30 minutes; the local panel refreshes its copy every 5. */
export const POLL = { panel: 2 * 60_000, web: 5 * 60_000 };
const TIMEOUT = 20_000;
const FIRST_RETRY = 15_000;

export function validDashboard(json: unknown): json is Ready {
  const d = json as Partial<Ready> | null;
  return !!d && typeof d === "object" && !!d.guide && !!d.route?.mapBuys && !!d.ladder?.groups
    && !!d.market?.history && Number.isFinite(d.market?.rates?.divineToExalted)
    && Array.isArray(d.watch) && Array.isArray(d.alerts);
}

/** Two downloads with the same signature render the same page. */
export function signature(d: Dashboard) {
  return [d.generatedAt, d.market.generatedAt, d.market.exchangeAt ?? "", d.alerts.map(a => a.id + (a.expiresAt ?? "")).join(",")].join("|");
}

/** Wait after a failed download: 15 s, 30 s, 60 s... never longer than a normal poll. */
export function retryDelay(failures: number, poll: number) {
  return failures > 0 ? Math.min(poll, FIRST_RETRY * 2 ** (failures - 1)) : poll;
}

/** Whether a page coming back into view should ask at once. */
export function dueOnReturn(lastAttempt: number | null, now: number, failures: number) {
  return lastAttempt === null || failures > 0 || now - lastAttempt >= 60_000;
}

export type Feed = {
  data: Ready | null; error: string; loading: boolean;
  /** Last time the page confirmed it holds the newest download (ms). */
  checkedAt: number | null;
  refresh: () => void;
};

/** Load dashboard.json, refresh it only while the page is visible and keep the
 * last good copy on screen when a download fails. */
export function useDashboard(panel: boolean): Feed {
  const [data, setData] = useState<Ready | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const live = useRef({ request: null as AbortController | null, timer: 0, failures: 0, attempt: null as number | null, sign: "" });
  const poll = panel ? POLL.panel : POLL.web;

  const load = useCallback(async () => {
    const s = live.current;
    window.clearTimeout(s.timer);
    s.timer = 0;
    s.request?.abort();
    const ctrl = new AbortController();
    s.request = ctrl;
    s.attempt = Date.now();
    setLoading(true);
    const timeout = window.setTimeout(() => ctrl.abort(), TIMEOUT);
    try {
      // The public copy goes through a CDN cache: ask for the newest one.
      const url = "./data/dashboard.json" + (panel ? "" : "?t=" + Date.now());
      const response = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const json: unknown = await response.json();
      if (!validDashboard(json)) throw new Error("datos incompletos");
      if (s.request !== ctrl) return;
      const sign = signature(json);
      if (sign !== s.sign) { s.sign = sign; setData(json); }
      s.failures = 0;
      setError("");
      setCheckedAt(Date.now());
    } catch (e) {
      if (s.request !== ctrl) return;
      s.failures += 1;
      setError(ctrl.signal.aborted ? "sin respuesta" : e instanceof Error && e.message ? e.message : "sin conexión");
    } finally {
      window.clearTimeout(timeout);
      if (s.request === ctrl) {
        s.request = null;
        setLoading(false);
        if (document.visibilityState !== "hidden") s.timer = window.setTimeout(load, retryDelay(s.failures, poll));
      }
    }
  }, [panel, poll]);

  useEffect(() => {
    const s = live.current;
    const wake = () => {
      window.clearTimeout(s.timer);
      s.timer = 0;
      if (document.visibilityState === "hidden" || s.request) return;
      const now = Date.now();
      if (dueOnReturn(s.attempt, now, s.failures)) load();
      else s.timer = window.setTimeout(load, Math.max(0, poll - (now - (s.attempt ?? now))));
    };
    const online = () => { if (s.failures && !s.request) load(); };
    load();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", online);
      window.clearTimeout(s.timer);
      s.request?.abort();
      s.request = null;
    };
  }, [load, poll]);

  return { data, error, loading, checkedAt, refresh: load };
}
