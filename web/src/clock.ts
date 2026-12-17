import { useEffect, useState } from "react";

/** Current time for relative labels. Ticks only while the page is visible and
 * catches up at once when it comes back, so a hidden tab does no work. */
export function useNow(step = 60_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      setNow(Date.now());
      timer = window.setTimeout(tick, step - (Date.now() % step) + 50);
    };
    timer = window.setTimeout(tick, step - (Date.now() % step) + 50);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", tick); };
  }, [step]);
  return now;
}

/** True while the document is visible. */
export function useVisible() {
  const [visible, setVisible] = useState(() => typeof document === "undefined" || document.visibilityState !== "hidden");
  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

/** Next instant at which one of the given dates starts or ends, after `now`. */
export function nextBoundary(dates: (string | undefined | null)[], now: number) {
  let next = Infinity;
  for (const date of dates) {
    const at = date ? Date.parse(date) : NaN;
    if (Number.isFinite(at) && at > now && at < next) next = at;
  }
  return next;
}
