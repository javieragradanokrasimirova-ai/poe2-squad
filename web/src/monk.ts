/** Monk campaign route (crossbow, freeze and shatter). Content adapted from the
 * Redviles guide already integrated in the web; the logic only orders it by level. */
import type { TradeQuery } from "./types";

export const MONK_LINKS = {
  guide: "https://mobalytics.gg/poe-2/profile/redviles-imzuh6/builds/1-0-new-fastest-twink-campaign-setup",
  tree: "https://poe.ninja/poe2/pob/2e322",
  video: "https://youtu.be/5dKsjYox07U",
  items: "https://poe2db.tw/us/Rampart_Raptor",
  freeze: "https://poe2-notas.pages.dev/ai/04-cambios-al-jugador.md",
};

export type GearKind = "core" | "optional" | "transition";
export type MonkGear = {
  /** Mark key. Same as the earlier page (`base ?? en`), so saved marks still apply. */
  key: string;
  level: number; es: string; en: string; note: string;
  /** Base type of a crossbow; the trade search uses it instead of a unique name. */
  base?: string;
  variant?: string;
  kind: GearKind;
  /** Level at which a later piece of the same route replaces it. */
  until?: number;
  replacedBy?: string;
};

type Row = [number, string, string, string, Partial<Omit<MonkGear, "level" | "es" | "en" | "note" | "key">>?];
const rows: Row[] = [
  [1, "Ballesta improvisada", "Makeshift Crossbow", "Para los primeros cuatro niveles. Aprovecha una del alijo si ya tienes una.",
    { base: "Makeshift Crossbow", variant: "Inicio", until: 5, replacedBy: "Tense Crossbow" }],
  [1, "Paso de siete leguas", "Seven-League Step", "40 % de velocidad de movimiento. Si se dispara el precio, usa las botas más rápidas que puedas llevar."],
  [1, "El errante", "The Wanderer", "Experiencia extra y sin penalización de movimiento por armadura. Activa los transportadores de paso para ganar defensas."],
  [1, "Corazón negro ×2", "Blackheart", "Compra dos. Daño añadido a los ataques y regeneración desde el primer pueblo."],
  [1, "Trenza de medianoche", "Midnight Braid", "Prioriza recuperación de maná y resistencias. Actualiza el frasco de maná en cada acto."],
  [1, "Sirviente del pintor", "Painter's Servant", "Opcional. Si tardas más en congelar por la conversión, usa guantes con daño de hielo añadido.",
    { kind: "optional" }],
  [5, "Rompemurallas", "Rampart Raptor", "Normal · 9 Fue / 9 Des. Busca cerca del 40 % de velocidad de ataque.",
    { base: "Tense Crossbow", variant: "Normal", until: 38, replacedBy: "Runeforged Tense Crossbow" }],
  [5, "Marca gris", "Greymake", "7 Fue / 7 Des. Elige atributos altos. Pierde un punto de cada atributo por nivel.",
    { until: 27, replacedBy: "Thrillsteel" }],
  [8, "Sello firme", "Surefooted Sigil", "Vida, destreza y un metro más al rodar. Opcional si ya cubres atributos.",
    { kind: "optional" }],
  [27, "Emoción de acero", "Thrillsteel", "40 Fue sin Marca gris. Aporta ímpetu (Onslaught). Retrasa el cambio si desactiva gemas."],
  [38, "Rompemurallas", "Rampart Raptor", "Forjada · 39 Fue / 39 Des. Comprueba la base antes de pagar.",
    { base: "Runeforged Tense Crossbow", variant: "Forjada", until: 55, replacedBy: "Runemastered Tense Crossbow" }],
  [55, "Rompemurallas", "Rampart Raptor", "Perfeccionada · 54 Fue / 54 Des. Para acabar la campaña con ballesta.",
    { base: "Runemastered Tense Crossbow", variant: "Perfeccionada" }],
  [55, "Pétalos del anochecer", "Eventide Petals", "Solo para el cambio a palma. Busca crítico alto. La versión normal ya concede Cénit de medianoche (Midnight Zenith).",
    { kind: "transition", variant: "Transición" }],
];

export const MONK_GEAR: MonkGear[] = rows.map(([level, es, en, note, extra = {}]) =>
  ({ key: extra.base ?? en, level, es, en, note, kind: "core", ...extra }));

export type MonkStage = { level: number; short: string; title: string; text: string };
export const MONK_STAGES: MonkStage[] = [
  { level: 1, short: "Salida", title: "Del río al primer pueblo", text: "Usa el arma inicial hasta abrir el alijo. Equipa una ballesta de nivel 1 preparada con daño añadido y talla las dos municiones de grado 1. Pon ambas en la barra y deja accesible el disparo de ballesta." },
  { level: 5, short: "Ballesta", title: "Dispara en movimiento", text: "Equipa Rompemurallas y Marca gris. Tras recargar tienes una ventana sin consumo de munición. Barre los grupos hacia la salida y sigue corriendo. Reserva la detonación para enemigos que sobrevivan." },
  { level: 8, short: "Amuleto", title: "Más alcance al rodar", text: "Equipa Sello firme si necesitas destreza. Guarda una gema de espíritu de grado 4 para el heraldo y activa los transportadores de paso." },
  { level: 10, short: "Heraldo", title: "Encadena explosiones", text: "Activa Heraldo de hielo cuando tengas 30 de espíritu y una gema de espíritu de grado 4 o superior. Requiere 13 Des y 13 Int al inicio. Mata enemigos congelados para hacerlos añicos." },
  { level: 22, short: "Señal", title: "Acelera los jefes", text: "Añade Señal congelante (Freezing Mark), grado 7, con 24 Des y 24 Int. Úsala antes de congelar. Espera a que termine el beneficio antes de volver a marcar. Revisa los anillos por daño de hielo y rayo añadido a ataques." },
  { level: 27, short: "Ímpetu", title: "Cambia el casco", text: "Comprueba tus atributos sin Marca gris antes de equipar Emoción de acero. Si falta fuerza, corrige primero los nodos de atributo. Mantén las gemas a un nivel que puedas usar." },
  { level: 38, short: "Forja", title: "Segunda ballesta", text: "Equipa la versión forjada de Rompemurallas. Comprueba resistencias y renueva los frascos. Al nivel 41 ya puedes probar Palma fragmentadora (Shattering Palm) con bastón, pero aún falta el amuleto." },
  { level: 55, short: "Palma", title: "Último tramo y transición", text: "Equipa la ballesta perfeccionada si vas a terminar a distancia. Para probar palma reúne antes el amuleto, un bastón con buen daño físico y crítico, y Campana de tempestad (Tempest Bell). Prueba un grupo y un jefe antes de devolver los puntos de proyectiles. Conserva el heraldo." },
];

export type MonkSkill = { level: number; en: string; es: string; note: string; kind: GearKind };
/** Skills that join the bar after the start (both ammunitions are there from level 1). */
export const MONK_SKILLS: MonkSkill[] = [
  { level: 10, en: "Herald of Ice", es: "Heraldo de hielo", note: "30 de espíritu y una gema de espíritu de grado 4 o superior. Requiere 13 Des y 13 Int.", kind: "core" },
  { level: 22, en: "Freezing Mark", es: "Señal congelante", note: "24 Des · 24 Int. Espera al final del beneficio para volver a marcar.", kind: "core" },
  { level: 41, en: "Shattering Palm", es: "Palma fragmentadora", note: "Con bastón. Prueba los saltos antes de cambiar todo el árbol.", kind: "transition" },
  { level: 55, en: "Tempest Bell", es: "Campana de tempestad", note: "Para la transición a bastón. Pruébala con el amuleto contra un jefe.", kind: "transition" },
];

export const MONK_GEMS: { es: string; en: string; role: string; level: number; links: string[] }[] = [
  { es: "Saetas de escarcha permanente", en: "Permafrost Bolts", role: "Congelar", level: 1, links: [
    "Ataques rápidos II (Rapid Attacks II)", "Armamento elemental II (Elemental Armament II)", "Congelamiento (Freeze)", "Rebote II (Ricochet II)", "Mordida de hielo II (Ice Bite II)"] },
  { es: "Saetas de fragmentación", en: "Fragmentation Rounds", role: "Detonar", level: 1, links: [
    "Armamento elemental II (Elemental Armament II)", "Concentración elemental (Elemental Focus)", "Área concentrada (Concentrated Area)", "Combate cercano II (Close Combat II)", "Ataques rápidos II (Rapid Attacks II)"] },
  { es: "Heraldo de hielo", en: "Herald of Ice", role: "30 de espíritu", level: 10, links: [
    "Área magnificada II (Magnified Area II)", "Armamento elemental II (Elemental Armament II)"] },
];

/** `es` is the short label the page already used; priced rows take the Spanish name from the market list. */
export const MONK_SUPPLIES: { en: string; es: string; amount: string; id: string | null; count: number | null }[] = [
  { en: "Uncut Skill Gem", es: "Habilidad", amount: "2 × nivel 1 · 1 × nivel 7", id: null, count: null },
  { en: "Uncut Spirit Gem", es: "Espíritu", amount: "1 × nivel 4", id: null, count: null },
  { en: "Uncut Support Gem", es: "Asistencia", amount: "12 × nivel 5", id: "uncut-support-gem-5", count: 12 },
  { en: "Greater Jeweller's Orb", es: "Joyero superior", amount: "2 × cuatro huecos", id: "greater-jewellers-orb", count: 2 },
];

export const MAX_LEVEL = 100;
export const clampLevel = (value: number) => Math.min(MAX_LEVEL, Math.max(1, Math.trunc(value) || 1));

export function stageIndex(level: number) {
  let index = 0;
  MONK_STAGES.forEach((stage, i) => { if (stage.level <= level) index = i; });
  return index;
}

export type GearStatus = "owned" | "now" | "next" | "later" | "past";

/** Where a piece stands for this level. A replaced piece leaves the list even if it was marked. */
export function gearStatus(item: MonkGear, level: number, owned: readonly string[], next: number | null): GearStatus {
  if (item.until !== undefined && level >= item.until) return "past";
  if (owned.includes(item.key)) return "owned";
  if (item.level <= level) return "now";
  return next !== null && item.level <= next ? "next" : "later";
}

export type Change = { level: number; stage: MonkStage | null; gear: MonkGear[]; skills: MonkSkill[]; replaces: MonkGear[] };

export function changeAt(level: number): Change {
  const gear = MONK_GEAR.filter(g => g.level === level);
  return {
    level,
    stage: MONK_STAGES.find(s => s.level === level) ?? null,
    gear,
    skills: MONK_SKILLS.filter(s => s.level === level),
    replaces: MONK_GEAR.filter(g => g.until === level),
  };
}

/** First level above the current one where gear, skills or the stage change. */
export function nextChange(level: number): Change | null {
  const levels = [...MONK_STAGES.map(s => s.level), ...MONK_GEAR.map(g => g.level), ...MONK_SKILLS.map(s => s.level)]
    .filter(n => n > level);
  return levels.length ? changeAt(Math.min(...levels)) : null;
}

export type GearPlan = Record<GearStatus, MonkGear[]>;

/** Pieces grouped by what the player should do with them, priority first. */
export function gearPlan(level: number, owned: readonly string[]): GearPlan {
  const next = nextChange(level)?.level ?? null;
  const plan: GearPlan = { now: [], next: [], later: [], owned: [], past: [] };
  for (const item of MONK_GEAR) plan[gearStatus(item, level, owned, next)].push(item);
  const rank = (g: MonkGear) => (g.kind === "core" ? 0 : g.kind === "optional" ? 1 : 2);
  for (const list of Object.values(plan)) list.sort((a, b) => rank(a) - rank(b) || a.level - b.level);
  return plan;
}

/** Marks for pieces that no longer exist are dropped, everything else is kept. */
export function knownMarks(owned: readonly string[]) {
  const keys = new Set(MONK_GEAR.map(g => g.key));
  return owned.filter(key => keys.has(key));
}

/** Instant-buyout search for the piece itself, limited to its own level requirement,
 * never to the Lich's. Unique pieces by name, crossbows by base type. */
export function monkQuery(item: MonkGear): TradeQuery {
  const start = item.base === "Makeshift Crossbow";
  return {
    status: { option: "securable" },
    ...(start ? {} : { name: item.en }),
    ...(item.base ? { type: item.base } : {}),
    stats: [],
  };
}

export function kindLabel(kind: GearKind) {
  return kind === "optional" ? "Opcional" : kind === "transition" ? "Transición" : "Prioritario";
}

/** Campaign area from the local panel (any character): act and monster level. */
export function campaignArea(area: { code: string; at: string; level: number } | null | undefined, now: number) {
  if (!area) return null;
  const act = /^G([1-6])_/.exec(area.code);
  const age = now - Date.parse(area.at);
  if (!act || !Number.isFinite(age) || age < -300_000 || age > 90 * 60_000 || !(area.level >= 1 && area.level <= 100)) return null;
  return { act: Number(act[1]), level: area.level };
}

export function icon(name: string) {
  return "./monk/" + name.replaceAll("'", "").replaceAll(" ", "_") + ".webp";
}
