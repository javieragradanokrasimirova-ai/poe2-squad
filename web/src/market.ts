import type { Alert, Currency, Dashboard, ElementKey, Listing, MapBuy, MarketItem, Plan, Quote, Rates, TradeGroup, TradeQuery, Upgrade, Variant } from "./types";

export const currencies = ["exalted", "chaos", "divine"] as const;
export const units = { exalted: "ex", chaos: "caos", divine: "div" };
export const coinNames = {
  exalted: "Orbe exaltado (Exalted Orb)", chaos: "Orbe de caos (Chaos Orb)", divine: "Orbe divino (Divine Orb)",
};
export const elements: ElementKey[] = ["fire", "cold", "lightning", "chaos"];
export const elementName = { fire: "Fuego", cold: "Frío", lightning: "Rayo", chaos: "Caos" };
export const upper = 75;
export const missing = (n: number) => Math.max(0, upper - n);

export function isCurrent(market: Dashboard["market"]) {
  return !market.isPreLaunchFallback && market.league === market.targetLaunchLeague;
}
export function stale(at: string, minutes = 60) {
  const age = Date.now() - Date.parse(at);
  return !Number.isFinite(age) || age < -300000 || age > minutes * 60000;
}
export function activeAlerts(alerts: Alert[], now: number) {
  return alerts.filter(a => (!a.expiresAt || Date.parse(a.expiresAt) > now) && (!a.createdAt || Date.parse(a.createdAt) <= now));
}
export function rate(rates: Rates | null, unit: Currency) {
  if (!rates) return null;
  const n = unit === "divine" ? 1 : unit === "exalted" ? rates.divineToExalted : rates.divineToChaos;
  return n && n > 0 && Number.isFinite(n) ? n : null;
}
export function convert(value: number | null | undefined, rates: Rates, from: Currency, to: Currency) {
  if (value == null || !Number.isFinite(value)) return null;
  if (from === to) return value;
  const a = rate(rates, from), b = rate(rates, to);
  return a && b ? value * b / a : null;
}
export function change(values: (number | null)[]) {
  const first = values[0], last = values.at(-1);
  return first && last && first > 0 && last > 0 ? (last / first - 1) * 100 : null;
}
export function trend(item: MarketItem, market: Dashboard["market"], unit: Currency) {
  return item.history.map((v, i) => {
    const factor = rate(market.history[i], unit);
    return v && factor ? (item.id === unit ? 1 : v * factor) : null;
  });
}
export function findItem(data: Dashboard, id: string) {
  return isCurrent(data.market) ? data.watch.find(i => i.id === id) : undefined;
}
export function opportunities(data: Dashboard) {
  if (!isCurrent(data.market) || stale(data.market.generatedAt)) return [];
  // Compare liquid items in the same numeraire; a rise in exalteds may be currency drift.
  return data.watch.filter(item => {
    const pct = change(item.history);
    return pct != null && !currencies.some(c => c === item.id)
      && item.volumeExalted >= 10 * data.market.rates.divineToExalted
      && (item.valueDivine ?? 0) >= .01;
  });
}
/** A search returns at most ten prices across all currencies. Missing prices in
 * one currency are not proof that there are no listings in that currency. */
export function liveQuote(quote: Quote | null) {
  return quote && !stale(quote.observedAt, 40) ? quote : null;
}

export function bestListing(quote: Quote | null, rates: Rates, unit?: Currency) {
  const valid = liveQuote(quote);
  if (!valid || valid.error) return;
  return valid.sample.flatMap(item => {
    if (unit && item.unit !== unit) return [];
    const amount = unit ? item.price : convert(item.price, rates, item.unit, "divine");
    return amount && amount > 0 ? [{ ...item, amount }] : [];
  }).sort((a,b) => a.amount - b.amount || (a.gold ?? Infinity) - (b.gold ?? Infinity))[0];
}

export function bestVariant(item: Upgrade) {
  if (item.mapping) return item.goal;
  const goal = liveQuote(item.goal.quote), wide = liveQuote(item.wide.quote);
  return (!goal || goal.total === 0) && wide?.sample.length ? item.wide : item.goal;
}

/** Comparisons use each sample's own expiry. The same offer can appear in
 * multiple searches, so we count searches, never sum listing counts. */
export function recentSearches(variant?: Variant) {
  const samples = [variant?.quote, ...Object.values(variant?.byCurrency ?? {})];
  return samples.filter((q): q is Quote => !!q && !q.error && !!liveQuote(q));
}

export function bestObserved(samples: Quote[], rates: Rates, unit?: Currency) {
  const matches = samples.flatMap(q => {
    const price = bestListing(q, rates, unit);
    return price ? [price] : [];
  });
  return matches.sort((a,b) => a.amount - b.amount || (a.gold ?? Infinity) - (b.gold ?? Infinity))[0];
}

export function suggest(plan: Plan, market: Dashboard["market"]) {
  const pair = plan.buys.filter(b => b.mapping && b.slot !== "jewel");
  const offers = (pair.length ? pair : plan.buys.filter(b => b.slot !== "jewel")).map(buy => {
    const variant = bestVariant(buy);
    const price = isCurrent(market) && !stale(market.generatedAt) ? bestObserved(recentSearches(variant), market.rates) : undefined;
    return { buy, variant, price };
  });
  const pending = offers.filter(v => !liveQuote(v.variant.quote));
  const priced = offers.filter(v => v.price && v.variant.gain > 0);
  // Only rank resistance improvements. Never infer currency balances or a sale from a listing.
  return priced.sort((a,b) => a.price!.amount / a.variant.gain - b.price!.amount / b.variant.gain
    || (a.price!.gold ?? Infinity) - (b.price!.gold ?? Infinity))[0] ?? pending[0] ?? offers[0];
}

export function comparable(quote: Quote | null): Listing[] {
  const sample = liveQuote(quote)?.sample;
  return sample && sample.length >= 5 ? sample.slice(2, 5) : [];
}

export function toMapBuy(buy: Upgrade): MapBuy {
  return { slot: buy.slot, icon: buy.icon, title: buy.title, why: "",
    asks: buy.goal.asks, wideAsks: buy.wide.asks, query: buy.goal.query, wide: buy.wide.query };
}

export function summaryGains(variant: Variant, current: Resists) {
  if (!variant.after) return [];
  return elements.flatMap(key => {
    const delta = Math.min(upper, variant.after![key]) - Math.min(upper, current[key]);
    return delta > 0 ? [elementName[key] + " +" + delta + " %"] : [];
  });
}

export type Resists = Record<ElementKey, number>;

export function goldReturns(net: number, gold: number, minutes: number) {
  return { perHour: minutes > 0 ? net * 60 / minutes : null, perGold: gold > 0 ? net * 10000 / gold : null };
}

export type Options = {
  wide: boolean;
  fee?: number;
  price?: number;
};

export function mapQuery(buy: MapBuy, unit: Currency, options: Options): TradeQuery {
  const base = options.wide ? buy.wide : buy.query;
  const price = { option: unit, ...(options.price && options.price > 0 ? { max: options.price } : {}) };
  const fee = options.fee && options.fee > 0 ? { fee: { max: options.fee } } : {};
  return { ...base, filters: { ...base.filters, trade_filters: {
    filters: { ...base.filters?.trade_filters?.filters, price, ...fee },
  } } };
}

/** Unfiltered by currency keeps the same fee and level. Only the browser gets the ranking group. */
export function tradePayload(query: TradeQuery, maxLevel?: number, ranking?: TradeGroup) {
  const filters = query.filters;
  const stats = query.stats ?? [];
  const limited = maxLevel ? { ...query, filters: { ...filters, req_filters: {
    filters: { ...filters?.req_filters?.filters, lvl: { max: maxLevel } },
  } } } : query;
  return ranking
    ? { query: { ...limited, stats: [...stats, ranking] }, sort: { ["statgroup." + stats.length]: "desc" } }
    : { query: limited, sort: { price: "asc" } };
}

export function priceCaps(maxDiv: number, market: Dashboard["market"]) {
  const current = isCurrent(market) && !stale(market.generatedAt);
  return currencies.map(unit => {
    const n = unit === "divine" ? maxDiv : current ? convert(maxDiv, market.rates, "divine", unit) : null;
    return n && n > 0 ? Math.floor(n * 100 + 1e-8) / 100 : 0;
  });
}
