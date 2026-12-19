import type { Dashboard } from "./types";
import { freshness } from "./market.ts";

/** Built by scripts/market_signals.py. Prices in divines. */
export type SignalRisk = "lecturas" | "volumen" | "salto" | "sinIntercambio" | "indiceDistinto" | "barato";
export type SignalRow = {
  id: string; name: string; nameEs: string | null; category: string | null; source: string | null;
  priceDivine: number; startDivine: number; movePct: number; readings: number; volumeDivine: number;
  largestJumpPct: number; exchange: { units: number; priceDivine: number; gapPct: number } | null;
  risks: SignalRisk[]; confidence: "media" | "baja";
};
export type MarketSignals = {
  status: "ok" | "caducada"; reason: string | null;
  marketAt: string; exchangeAt: string | null; from: string | null; hours: number;
  scanned?: number; rising: SignalRow[]; falling: SignalRow[]; discarded: Record<string, number>;
  hourPattern: { available: boolean; reason: string };
  exchangeWindow: string;
  rules: { minReadings: number; minVolumeDivine: number; minMovePct: number; minPriceDivine: number; maxExchangeAgeHours: number };
};

export const riskText: Record<SignalRisk, string> = {
  lecturas: "Pocas lecturas horarias",
  volumen: "Volumen justo",
  salto: "Salto brusco en una hora",
  sinIntercambio: "Sin intercambio real que lo confirme",
  indiceDistinto: "El índice no cuadra con el intercambio",
  barato: "Precio bajo: el Oro de cada orden pesa",
};

export const discardText: Record<string, string> = {
  sinTraduccion: "sin nombre español verificado", pocoVolumen: "poco volumen", precioBajo: "precio bajo", muestraPequena: "muestra pequeña",
  sinMovimiento: "sin cambio claro", noSostenido: "subida o bajada que no se mantiene",
  saltoSinConfirmar: "salto sin intercambio que lo confirme", sinLectura: "sin lectura actual",
};

const madrid = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});
/** Date and hour in Madrid, whatever the device's time zone. */
export function madridTime(iso: string | null | undefined) {
  const at = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(at) ? madrid.format(at) : "—";
}

export type SignalView =
  | { state: "ok"; rising: SignalRow[]; falling: SignalRow[]; signals: MarketSignals }
  | { state: "off"; reason: string; signals?: MarketSignals };

/** Signals only from the same download as the prices on screen and only while the
 * exchange photo is fresh. Each item appears once. */
export function signalView(data: Pick<Dashboard, "market"> & { signals?: MarketSignals | null }, now: number): SignalView {
  const signals = data.signals;
  if (!signals) return { state: "off", reason: "Aún no hay señales calculadas." };
  if (signals.status !== "ok") return { state: "off", reason: signals.reason ?? "Fuente caducada.", signals };
  if (signals.marketAt !== data.market.generatedAt || !signals.exchangeAt
    || signals.exchangeAt !== data.market.exchangeAt || !Number.isFinite(Date.parse(signals.exchangeAt))
    || Date.parse(signals.exchangeAt) > Date.parse(signals.marketAt)) {
    return { state: "off", reason: "Las señales no corresponden a la última descarga de precios.", signals };
  }
  const fresh = freshness(data.market, now);
  if (fresh !== "fresh") {
    return { state: "off", signals, reason: fresh === "other" ? "Los precios no son de la liga actual."
      : "Fuente caducada: la última foto del intercambio es del " + madridTime(signals.exchangeAt ?? data.market.generatedAt)
        + ". Sin señales hasta la próxima lectura." };
  }
  const seen = new Set<string>();
  const once = (rows: SignalRow[]) => rows.filter(r => !seen.has(r.id) && !!seen.add(r.id));
  return { state: "ok", signals, rising: once(signals.rising), falling: once(signals.falling) };
}
