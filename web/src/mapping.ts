import type { Character, MappingBuy, Plan, Route, TradeQuery, Upgrade } from "./types";

export type MaterialStep = {
  title: string; why: string; cap: number; items: [string, number][]; optional?: boolean;
};

const wisdom = "hedgewitch-assandras-rune-of-wisdom";

export type GearLine = { template: MappingBuy; option?: Upgrade };
export type Split = { slot: "belt" | "ring"; fire: string; cold: string };
const resist = { fire: "pseudo.pseudo_total_fire_resistance", cold: "pseudo.pseudo_total_cold_resistance" };
const labels = { fire: "fuego", cold: "frío" };
const keys = ["fire", "cold"] as const;
const source = (row: GearLine) => row.option?.goal ?? row.template;

export function minima(row: GearLine) {
  const and = source(row).query.stats?.[0];
  const value = (id: string) => and?.filters.find(s => s.id === id)?.value?.min ?? 0;
  return { fire: value(resist.fire), cold: value(resist.cold) };
}

/** Reallocate only the fire/cold minima of a two-slot plan. The selected
 * offer must still meet the other criteria. Never re-use its old quotation. */
export function splitOffers(pair: GearLine[], input: Split) {
  const first = pair.find(b => b.template.slot === input.slot);
  const second = pair.find(b => b.template.slot !== input.slot);
  if (!first || !second || pair.length !== 2) return null;
  const left = minima(first), right = minima(second);
  if (keys.some(k => !left[k] || !right[k])) return null;
  const next = { ...left }, other = { ...right };
  for (const k of keys) {
    if (input[k] === "") continue;
    next[k] = Number(input[k]);
    other[k] += left[k] - next[k];
    if (!Number.isInteger(next[k]) || next[k] < 1 || other[k] < 1) return null;
  }
  const changes = new Map<string, { query: TradeQuery; asks: string[] }>();
  const apply = (line: GearLine, values: typeof left) => {
    const { query, asks } = source(line);
    if (!query.stats?.length || query.stats[0].type !== "and") return;
    const [and, ...rest] = query.stats;
    const text = [...asks];
    const filters = and.filters.map((s, i) => {
      const k = keys.find(k => s.id === resist[k]);
      if (!k) return s;
      text[i] = "resistencia al " + labels[k] + " " + values[k] + " % o más";
      return { ...s, value: { ...s.value, min: values[k] } };
    });
    changes.set(line.template.slot, { asks: text, query: { ...query, stats: [{ ...and, filters }, ...rest] } });
  };
  if (keys.some(k => next[k] !== left[k])) {
    apply(first, next);
    apply(second, other);
  }
  return { left, other, changes };
}

/** Reference prices are for a complete shopping step, in divines.
 * The local plan supplies the missing pieces. Never infer ownership from a price. */
export function materials(route: Route, level: number, profile?: Character | null, plan?: Plan | null) {
  const wants = (id: string) => !plan || !!plan.supplies[id];
  const result: MaterialStep[] = [];
  const contagion = profile?.skills.find(s => s.name === "Contagion");
  const ed = profile?.skills.find(s => s.name === "Essence Drain");
  if (wants("uncut-support-gem-4")) {
    result.push({
      title: "Lanzamiento rápido II (Rapid Casting II)",
      why: "Añade un 20 % de velocidad de lanzamiento a Contagio (Contagion). Conserva Área magnificada II (Magnified Area II) y Descarga (Unleash). Si tienes otra asistencia de grado 4 que te sobra, compara el coste de remodelarla con el Encapuchado (The Hooded One).",
      cap: .05, items: [["uncut-support-gem-4", 1]],
    });
    if (!contagion || contagion.supports.length === 3) result.push({
      title: "Solo si falta el cuarto hueco",
      why: "Cuenta los huecos abiertos en el juego. Puedes probar la velocidad gratis quitando Congelamiento caótico (Chaotic Freeze) si ya tienes la asistencia. Abre el cuarto para conservar ambas.",
      cap: .13, items: [["greater-jewellers-orb", 1]], optional: true,
    });
  }
  const int = profile?.metrics.int;
  const next = route.gem?.levels.find(([gem]) => gem === (ed?.level ?? 17) + 1);
  const target = Object.keys(plan?.supplies ?? {}).find(k => k.startsWith("uncut-skill-gem-"));
  const gem = target ? Number(target.split("-").pop()) : next?.[0];
  const req = route.gem?.levels.find(([g]) => g === gem);
  if (req && gem && (target || (gem <= 18 && (!profile || (ed && level < req[1]))))) {
    const effigy = profile?.skills.find(s => s.name === "Dark Effigy");
    const n = target && plan ? plan.supplies[target] : !profile || (effigy && effigy.level < gem) ? 2 : 1;
    const later = level < req[1] || (int != null && int < req[2]);
    const effigyOnly = ed && ed.level >= gem;
    result.push({
      title: (later ? "Al cumplir los requisitos · " : "") + "Gema de nivel " + gem,
      why: (effigyOnly ? "Efigie oscura (Dark Effigy)." : "Primero Drenar esencia (Essence Drain)." +
        (n > 1 ? " La segunda es para Efigie oscura (Dark Effigy)." : "")) +
        " Requiere nivel " + req[1] + " y " + req[2] + " de Inteligencia. Comprueba el nivel base y el maná.",
      cap: n * (gem === 20 ? 1 : gem === 19 ? .18 : .04), items: [["uncut-skill-gem-" + gem, n]],
    });
  }
  if (wants(wisdom)) result.push({
    title: "Un nivel más en el báculo (Staff)",
    why: "En un arma compatible sustituye una sola Runa de hierro (Iron Rune) normal o usa un hueco libre. +1 a todos los hechizos. Límite de una. Revisa el resultado y el maná antes de confirmar.",
    cap: .25, items: [[wisdom, 1]],
  });
  if (profile && plan && wants("liquid-paranoia") && !profile.nodes.some(n => n === "2999" || n === "55048")
      && !profile.items.some(i => i.unique === "Coward's Legacy")) result.push({
    title: "Barrera aceleradora (Hastening Barrier)",
    why: "Solo si conservas el amuleto y sueles tener la vida llena. Usa Paranoia, Codicia diluida y Paranoia, en ese orden. Con vida baja (Low Life) solo aporta un 5 % de velocidad y pierdes el 10 % adicional.",
    cap: .42, items: [["liquid-paranoia", 2], ["diluted-liquid-greed", 1]], optional: true,
  });
  if (wants("greater-iron-rune")) result.push({
    title: "Segundo engarce del báculo (Staff)",
    why: "Solo tras colocar la runa de nivel. La mayor pasa del 40 al 50 % de daño de hechizos aumentado frente a la normal. Es una mejora pequeña.",
    cap: .14, items: [["greater-iron-rune", 1]], optional: true,
  });
  return result;
}
