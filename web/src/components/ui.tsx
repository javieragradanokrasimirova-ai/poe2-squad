import type { ReactNode } from "react";

const nf = (digits: number) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export function fmt(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (Math.abs(value) >= 100) return nf(0).format(value);
  if (Math.abs(value) >= 1) return nf(digits).format(value);
  return nf(3).format(value);
}

export function fmtDate(iso: string | undefined, withTime = true) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("es-ES", withTime
    ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", year: "numeric" });
}

export function ago(iso: string | undefined) {
  if (!iso) return "";
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} días`;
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

/** Renders "Nombre (English)" strings with the English part dimmed. */
export function Bilingual({ text }: { text: string }) {
  const parts = text.split(/(\([^()]*\))/g);
  return <>{parts.map((part, i) => (part.startsWith("(") && part.endsWith(")") && /[A-Za-z]/.test(part) ? <span key={i} className="en">{part}</span> : part))}</>;
}
