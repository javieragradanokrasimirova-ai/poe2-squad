import { art } from "../../art";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

/** Compact PoE2DB card produced by scripts/build_tooltips.py (keys are lower-case English names). */
export type TooltipCard = {
  slug: string;
  nameEn: string;
  nameEs: string;
  typeLineEs: string | null;
  category: string;
  categoryLabelEs: string | null;
  iconUrl: string | null;
  properties: string[];
  requirements: string[];
  grants: string | null;
  implicits: string[];
  explicits: string[];
  description: string | null;
  flavourEs: string | null;
  poe2dbUrl: string;
  changes?: string[];
};

type Active = { key: string; rect: DOMRect } | null;
type Ctx = { cards: Record<string, TooltipCard>; show: (el: HTMLElement, en: string) => void; hide: () => void };

const TooltipContext = createContext<Ctx>({ cards: {}, show: () => {}, hide: () => {} });

export function TooltipProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<Record<string, TooltipCard>>({});
  const [active, setActive] = useState<Active>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    // Cards are extra detail: fetch them once the first screen is drawn.
    let alive = true;
    const load = () => fetch("./data/tooltips.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : {}))
      .then((data: Record<string, TooltipCard>) => { if (alive) setCards(data && typeof data === "object" ? data : {}); })
      .catch(() => {});
    const idle = window.requestIdleCallback?.(load, { timeout: 2500 });
    const timer = idle === undefined ? window.setTimeout(load, 1200) : 0;
    return () => { alive = false; if (idle !== undefined) window.cancelIdleCallback(idle); window.clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const close = () => { if (timer.current) window.clearTimeout(timer.current); setActive(null); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("scroll", close, { passive: true, capture: true });
    window.addEventListener("resize", close);
    window.addEventListener("pointerdown",close,true);
    window.addEventListener("popstate",close);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("pointerdown",close,true);
      window.removeEventListener("popstate",close);
      if (timer.current) window.clearTimeout(timer.current); window.removeEventListener("resize", close); window.removeEventListener("keydown", escape);
    };
  }, []);

  const show = useCallback((el: HTMLElement, en: string) => {
    if (timer.current) window.clearTimeout(timer.current);
    const key = en.toLowerCase();
    timer.current = window.setTimeout(() => { if (el.isConnected) setActive({ key, rect: el.getBoundingClientRect() }); }, 140);
  }, []);
  const hide = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    setActive(null);
  }, []);

  const value = useMemo(() => ({ cards, show, hide }), [cards, show, hide]);
  const card = active ? cards[active.key] : undefined;

  return (
    <TooltipContext.Provider value={value}>
      {children}
      {active && card && <FloatingCard card={card} rect={active.rect} />}
    </TooltipContext.Provider>
  );
}

export function useTooltipCards() {
  return useContext(TooltipContext).cards;
}

/** Wraps any element so hovering or focusing it shows the PoE2DB card for `en`. */
export function Hover({ en, children, className, as: Tag = "span", childFocusable }: { en: string; children: ReactNode; className?: string; as?: "span" | "div"; childFocusable?: boolean }) {
  const { cards, show, hide } = useContext(TooltipContext);
  if (!cards[en.toLowerCase()]) return Tag === "div" ? <div className={className}>{children}</div> : <span className={className}>{children}</span>;
  const props = {
    className: `has-card${className ? ` ${className}` : ""}`,
    tabIndex: childFocusable ? undefined : 0,
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => show(e.currentTarget, en),
    onMouseLeave: hide,
    onFocus: (e: React.FocusEvent<HTMLElement>) => show(e.currentTarget, en),
    onBlur: hide,
  };
  return Tag === "div" ? <div {...props}>{children}</div> : <span {...props}>{children}</span>;
}

const RARITY: Record<string, string> = {
  unique: "r-unique", skill: "r-gem", support: "r-gem", passive: "r-passive", ascendancy: "r-passive", base: "r-base", currency: "r-base",
};

export function Line({ text }: { text: string }) {
  return <>{text.split(/(\{\{v\|[^}]*\}\})/g).map((part, i) => {
    const m = part.match(/^\{\{v\|([^}]*)\}\}$/);
    return m ? <span key={i} className="v">{m[1]}</span> : part;
  })}</>;
}

function FloatingCard({ card, rect }: { card: TooltipCard; rect: DOMRect }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, gap = 12;
    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
    const fitsRight = rect.right + gap + w <= vw - 8;
    const fitsLeft = rect.left - gap - w >= 8;
    if (fitsRight || fitsLeft) {
      setPos({ left: fitsRight ? rect.right + gap : rect.left - w - gap, top: clamp(rect.top + rect.height / 2 - h / 2, 8, vh - h - 8) });
    } else {
      const below = rect.bottom + gap + h <= vh - 8;
      setPos({ left: clamp(rect.left, 8, vw - w - 8), top: clamp(below ? rect.bottom + gap : rect.top - h - gap, 8, vh - h - 8) });
    }
  }, [card, rect]);

  const group = (lines: string[], cls = "") => lines.length > 0 && (
    <div className={`ic-group ${cls}`}>{lines.map((line, i) => <div key={i}><Line text={line} /></div>)}</div>
  );

  return (
    <div
      ref={ref}
      className={`item-card ${RARITY[card.category] ?? "r-base"}`}
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
      role="tooltip"
    >
      <header>
        <strong>{card.nameEs}</strong>
        {card.typeLineEs && <span className="type">{card.typeLineEs}</span>}
        <small>{card.nameEn}{card.categoryLabelEs ? ` · ${card.categoryLabelEs}` : ""}</small>
      </header>
      <div className="ic-body">
        {card.changes && card.changes.length > 0 && (
          <div className="ic-changes">
            <span className="label">Cambios 1.0 · mandan sobre los valores de abajo</span>
            {card.changes.map((c, i) => <p key={i}>{c}</p>)}
          </div>
        )}
        {art(card.nameEn) && <img className="ic-art" src={art(card.nameEn)} alt="" />}
        {group(card.properties, "props")}
        {group(card.requirements, "reqs")}
        {card.grants && group([card.grants], "grants")}
        {group(card.implicits, "mods")}
        {group(card.explicits, "mods")}
        {card.description && group([card.description], "desc")}
        {card.flavourEs && <p className="flavour">{card.flavourEs}</p>}
      </div>
      <footer>Ficha de PoE2DB{card.changes?.length ? " · valores previos a los cambios 1.0" : ""}</footer>
    </div>
  );
}
