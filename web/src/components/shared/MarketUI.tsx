import { catalogIcon } from "../../art/catalog";
import { priceArt } from "../../art";
import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, Copy, ExternalLink, Minus } from "lucide-react";
import { bestObserved, change, liveQuote, coinNames, currencies, mapQuery, units, type Options } from "../../market";
import type { Currency, MapBuy, MarketItem, Quote, Rates, TradeGroup } from "../../types";
import { tradeUrl, type RouteState } from "../../route";
import { ago, fmt, fmtDate, GameIcon } from "./ui";

export function CopyName({ name }: { name: string }) {
  const [copied, show] = useState(false);
  const [failed, fallback] = useState(false);
  return failed ? <input className="copy-fallback" aria-label="Nombre en inglés" readOnly value={name} onFocus={e => e.target.select()} autoFocus /> :
    <button className="icon-btn" type="button" aria-label={"Copiar " + name} title={copied ? "Nombre copiado" : "Copiar nombre en inglés"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(name);
          show(true);
          window.setTimeout(() => show(false),2000);
        } catch { fallback(true); }
      }}>
      {copied ? <Check size={16}/> : <Copy size={15}/>}
    </button>;
}

export function Coin({ unit, value, size = 22, label = true }: {
  unit: Currency; value?: number | null; size?: number; label?: boolean;
}) {
  return <span className="coin num" title={coinNames[unit]}>
    <GameIcon slug={unit} size={size} alt={label ? "" : coinNames[unit]} />
    {value !== undefined && fmt(value, 2)}{label && <span>{units[unit]}</span>}
  </span>;
}

const local = new Set(["divine", "chaos", "exalted", "greater-glacial-rune", "greater-iron-rune", "iron-rune",
  "greater-desert-rune", "greater-storm-rune", "perfect-jewellers-orb", "omen-of-light", "omen-of-abyssal-echoes"]);
export function itemIcon(id: string) {
  if (id.startsWith("uncut-skill-gem-")) return "uncut-skill-gem-17";
  if (id.startsWith("uncut-support-gem-")) return "uncut-support-gem-5";
  if (id === "soul-core-of-tacati") return "soul-core-tacati";
  if (local.has(id)) return id;
}
export function MarketIcon({ item, size = 38 }: { item: MarketItem; size?: number }) {
  const icon = itemIcon(item.id);
  const [unavailable, setUnavailable] = useState<string>();
  const source = priceArt(item.id);
  if (source) return <img loading="lazy" decoding="async" width={size} height={size} src={source} alt="" />;
  const tile = catalogIcon(item.id,size);
  if (tile) return <span aria-hidden="true" className="catalog-icon" style={tile}/>;
  if (icon || !item.iconUrl || unavailable === item.iconUrl) return <GameIcon slug={icon} size={size} />;
  return <img loading="lazy" decoding="async" width={size} height={size} src={item.iconUrl}
    onError={() => setUnavailable(item.iconUrl ?? undefined)} alt="" />;
}

export function Delta({ value }: { value: number | null }) {
  if (value == null) return <span className="muted" title="No hay una lectura comparable">—</span>;
  const direction = Math.abs(value) < .05 ? 0 : Math.sign(value);
  const Icon = direction > 0 ? ArrowUpRight : direction < 0 ? ArrowDownRight : Minus;
  return <span className={"delta num " + (direction > 0 ? "up" : direction < 0 ? "down" : "muted")}>
    <Icon size={16} aria-hidden />{direction > 0 ? "+" : ""}{fmt(direction ? value : 0, 1)} %
  </span>;
}

export function Spark({ values, large = false }: { values: (number | null)[]; large?: boolean }) {
  const numbers = values.filter((x): x is number => x !== null && Number.isFinite(x));
  if (numbers.length < 2) return null;
  const min = Math.min(...numbers), max = Math.max(...numbers);
  const w = large ? 340 : 100, h = large ? 74 : 32;
  const at = (i: number) => i * (w - 6) / (values.length - 1) + 3;
  const scale = (v: number) => max === min ? h / 2 : h - 4 - ((v - min) / (max - min)) * (h - 8);
  const paths: string[] = [];
  values.forEach((v, i) => {
    if (v == null) return;
    if (values[i - 1] == null) paths.push("");
    paths[paths.length - 1] += at(i).toFixed(1) + "," + scale(v).toFixed(1) + " ";
  });
  const last = values.at(-1), diff = change(values);
  return <svg className={"spark " + (large ? "large" : diff === null || diff === 0 ? "" : diff > 0 ? "up" : "down")}
    viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
    {large && [1,2,3].map(i => <line key={i} x1={0} x2={w} y1={i*h/4} y2={i*h/4} stroke="currentColor" opacity=".18" strokeDasharray="3 4" />)}
    {paths.map((path,i) => <polyline key={i} points={path} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke"
      strokeWidth={large ? 2 : 1.6} strokeLinejoin="round" strokeLinecap="round" />)}
    {last != null && <circle cx={w - 3} cy={scale(last)} r={large ? 3 : 2.2} fill="currentColor" />}
  </svg>;
}

export function BuyLinks({ buy, state, league, options, quote, caps, rates, ranking, samples }: {
  buy: MapBuy; state: RouteState; league: string; options: Options; quote?: Quote | null; rates: Rates; caps?: (number | null)[]; ranking?: TradeGroup;
  samples?: Quote[];
}) {
  return <div className="buy-links">
    {currencies.map((unit, i) => {
      const max = caps?.[i];
      const query = mapQuery(buy, unit, { ...options, price: max ?? undefined });
      const disabled = max === 0;
      const listing = bestObserved(samples ?? (quote ? [quote] : []), rates, unit);
      const title = buy.title + " · " + coinNames[unit] + " · trade2";
      return <a key={unit} className="buy-link" title={disabled ? "El tope es demasiado bajo" : title}
        href={!disabled ? tradeUrl(league, state.lang, query, state.level, ranking) : undefined}
        aria-disabled={disabled || undefined} target="_blank" rel="noreferrer">
        <span><GameIcon slug={unit} size={24} />{["Exaltados","Caos","Divinos"][i]}<ExternalLink size={12} /></span>
        {listing && <>
          <small>{max && listing.price > max ? "Supera el tope · " : "Visto a "}{fmt(listing.price,2)} {units[unit]}</small>
          {listing.gold != null && <small>+ {fmt(listing.gold,0)} Oro</small>}
        </>}
        {max != null && <small>Hasta {fmt(max, 2)} {units[unit]}</small>}
      </a>;
    })}
  </div>;
}

export function QuoteNote({ quote }: { quote: Quote | null }) {
  const valid = liveQuote(quote);
  if (!valid) return <small className="muted">Sin lectura reciente para estos filtros.</small>;
  const message = valid.error || (valid.total === 0 ? "Sin ofertas" : !valid.sample.length
    ? "Sin precios comparables en la muestra" : "Muestra de " + valid.sample.length + " de " + fmt(valid.total,0) + " anuncios");
  return <small className="muted" title={fmtDate(valid.observedAt)}>{message} · {ago(valid.observedAt)}</small>;
}
