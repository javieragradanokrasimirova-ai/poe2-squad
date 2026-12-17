import { Hover, useTooltipCards } from "./ItemTooltip";
import type { KeyboardEvent, ReactNode } from "react";

const formats = new Map<number, Intl.NumberFormat>();
function nf(digits: number) {
  if (!formats.has(digits)) formats.set(digits, new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: digits, minimumFractionDigits: 0, useGrouping: true,
  }));
  return formats.get(digits)!;
}

export function fmt(value: number | null | undefined, digits = 1) {
  if (value == null || !Number.isFinite(value)) return "—";
  if (digits === 0) return nf(0).format(value);
  if (Math.abs(value) >= 1000) return nf(0).format(value);
  if (Math.abs(value) >= 1) return nf(digits).format(value);
  return nf(Math.abs(value) < .01 ? 4 : 3).format(value);
}

export function fmtDate(iso: string | undefined, withTime = true) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("es-ES", withTime
    ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", year: "numeric" });
}

export function ago(iso: string | undefined | null, now = Date.now()) {
  if (!iso) return "";
  const minutes = Math.round((now - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} días`;
}

/** Time left until a date: "en 25 min", "en 3 h", "en 2 días". */
export function until(iso: string | undefined | null, now = Date.now()) {
  if (!iso) return "";
  const minutes = Math.round((new Date(iso).getTime() - now) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return "";
  if (minutes < 60) return `en ${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `en ${hours} h`;
  return `en ${Math.round(hours / 24)} días`;
}

/** Arrow keys, Home and End move between the buttons of a tab list or a button group. */
export function onArrows(event: KeyboardEvent<HTMLElement>) {
  const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
  if (!keys.includes(event.key)) return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), [role=tab]")]
    .filter(el => el.closest("[data-arrows]") === event.currentTarget);
  const index = items.indexOf(document.activeElement as HTMLElement);
  if (index < 0 || !items.length) return;
  event.preventDefault();
  const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + step + items.length) % items.length;
  items[next].focus();
  items[next].click();
}

export const iconSrc = (slug: string) => `./icons/${slug}.webp`;

export function GameIcon({ slug, alt = "", size, className }: { slug: string | null | undefined; alt?: string; size?: number; className?: string }) {
  if (!slug) return <span className={`gem-ph ${className ?? ""}`} style={size ? { width: size, height: size } : undefined} aria-hidden="true" />;
  return <img src={iconSrc(slug)} alt={alt} width={size} height={size} className={className} loading="lazy" decoding="async" />;
}

export function SectionHead({ id, kicker, title, children }: { id?: string; kicker?: string; title: string; children?: ReactNode }) {
  return (
    <div className="section-head" id={id}>
      <div>
        {kicker && <p className="kicker" style={{ marginBottom: 6 }}>{kicker}</p>}
        <h2>{title}</h2>
      </div>
      {children && <div className="muted" style={{ maxWidth: "62ch", textAlign: "right" }}>{children}</div>}
    </div>
  );
}

/** Renders "Nombre (English)" strings with the English part dimmed; names with a PoE2DB card get a hover card. */
export function Bilingual({ text }: { text: string }) {
  const cards = useTooltipCards();
  const parts = text.split(/(\([^()]*\))/g);
  return <>{parts.map((part, i) => {
    if (!(part.startsWith("(") && part.endsWith(")") && /[A-Za-z]/.test(part))) return part;
    const names = part.slice(1, -1).split(/\s*(?:\+|\/|,)\s*/);
    if (names.length === 1 && cards[names[0].toLowerCase()]) return <Hover key={i} en={names[0]} className="en">{part}</Hover>;
    if (names.length > 1 && names.some((n) => cards[n.toLowerCase()])) {
      return <span key={i} className="en">({names.map((n, j) => <span key={j}>{j > 0 && " + "}{cards[n.toLowerCase()] ? <Hover en={n}>{n}</Hover> : n}</span>)})</span>;
    }
    return <span key={i} className="en">{part}</span>;
  })}</>;
}
