import type { Alert, Currency, Dashboard, ElementKey, MapBuy, MarketItem, PriceSample, Profile, Rates, Route, TradeQuery } from "./types";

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
export function observedPrices(data: Dashboard, slot: string, wide: boolean, level: number) {
  const sample = data.ladder;
  const quotes = sample.prices[slot];
  if (!quotes || level !== sample.profile.level || sample.league !== data.market.targetLaunchLeague || stale(quotes.observedAt, 24 * 60)) return;
  return quotes[wide ? "wide" : "query"];
}
export function cheapest(prices: PriceSample | undefined, rates: Rates) {
  if (!prices) return;
  return currencies.flatMap((unit, i) => {
    const price = prices[i]?.price, div = convert(price, rates, unit, "divine");
    return price && div ? [{ price, unit, div }] : [];
  }).sort((a,b) => a.div - b.div)[0];
}

export type Resists = Record<ElementKey, number>;
export function replacement(profile: Profile, removed: Resists, next: Resists, runes: number) {
  return Object.fromEntries(elements.map(k => [k, profile[k] - removed[k] + next[k] + (k === "cold" ? 18 * runes : 0)])) as Resists;
}
export function elementalMinimums(profile: Profile, removed: Resists, runes: number, chaos: number): Resists {
  const withoutRing = replacement(profile, removed, { fire: 0, cold: 0, lightning: 0, chaos: 0 }, runes);
  return { fire: missing(withoutRing.fire), cold: missing(withoutRing.cold), lightning: missing(withoutRing.lightning), chaos };
}
export function runesNeeded(cold: number) {
  return Math.ceil(missing(cold) / 18);
}
export function mapGem(route: Route, level: number) {
  // Show the next milestone at the start of maps, including its level requirement.
  return route.gem!.levels.filter(([n,req]) => n === 17 || (n > 17 && req <= level)).at(-1)!;
}
export function supplies(route: Route, profile: Profile, done: string[]) {
  const [gem] = mapGem(route,profile.level);
  const items: [string,number,string][] = [
    ["greater-glacial-rune", runesNeeded(profile.cold), "runes"],
    ["uncut-skill-gem-" + gem, 2, "gems-" + gem],
    ["uncut-support-gem-5", 1, "perfect"],
    ["perfect-jewellers-orb", 1, "perfect"],
  ];
  return items.filter(([,n,key]) => n > 0 && !done.includes(key));
}
export function goldReturns(net: number, gold: number, minutes: number) {
  return { perHour: minutes > 0 ? net * 60 / minutes : null, perGold: gold > 0 ? net * 10000 / gold : null };
}

type Stat = { id: string; value: { min: number } };
type Group = { type: string; filters: Stat[]; value?: { min: number } };
const resistanceId = (e: ElementKey) => "pseudo.pseudo_total_" + e + "_resistance";
export function ringRolls(query: TradeQuery) {
  const stats = (query.stats as Group[]).find(g => g.type === "and")?.filters;
  return Object.fromEntries(elements.map(e => [e, stats?.find(s => s.id === resistanceId(e))?.value.min ?? 0])) as Resists;
}

export type Options = {
  wide: boolean;
  ring?: Resists;
  fee?: number;
  price?: number;
};

export function mapQuery(buy: MapBuy, unit: Currency, options: Options): TradeQuery {
  const base = options.wide ? buy.wide : buy.query;
  const stats = buy.slot === "ring" && options.ring
    ? [{ type: "and", filters: elements.flatMap(e => {
      const min = options.ring![e];
      return min > 0 ? [{ id: resistanceId(e), value: { min } }] : [];
    }) }]
    : base.stats;
  const price = { option: unit, ...(options.price && options.price > 0 ? { max: options.price } : {}) };
  const fee = options.fee && options.fee > 0 ? { fee: { max: options.fee } } : {};
  return { ...base, stats, filters: { ...base.filters, trade_filters: { filters: { price, ...fee } } } };
}
