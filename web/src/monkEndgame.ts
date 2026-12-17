/** Martial Artist Monk after the campaign: Shattering Palm + Eventide Petals in maps.
 * Sources: helper report of 17-dic-2026 with the manager's review (work/research/monje-endgame),
 * the 1.0 patch notes, GGG's 1.0.0 tree export (scripts/build_monk_tree.py) and PoE2DB.
 * Only types are imported, so the tests can load this file directly. */
import type { TradeQuery, TreeEdge, TreeNode } from "./types";

/** How sure a claim is (AGENTS.md §2). */
export type Proof = "confirmado" | "estimado" | "sin verificar";
export const proofLabel: Record<Proof, string> = { confirmado: "Confirmado", estimado: "Estimado", "sin verificar": "Sin verificar" };

/** Moment of the listings and prices quoted below. Never shown as current. */
export const OBSERVED = {
  trade: "2026-12-17T19:07:26Z",
  tradeText: "17 dic, 19:55–20:07 (Madrid)",
  scout: "2026-12-17T16:53:00Z",
  scoutText: "17 dic, lectura de las 17:53 (Madrid), poe2scout",
};

export const ENDGAME_LINKS = {
  tree: "https://github.com/grindinggear/poe2-skilltree-export/tree/1.0.0",
  notes: "https://poe2-notas.pages.dev/llms.txt",
  petals: "https://poe2db.tw/us/Eventide_Petals",
  zenith: "https://poe2db.tw/us/Midnight_Zenith",
  palm: "https://poe2db.tw/us/Shattering_Palm",
};

/* ------------------------------------------------------------------ stages */

export type StageId = "n55" | "n65" | "n80" | "n95";
export type EndgameStage = {
  id: StageId; level: number; short: string; title: string; goal: string;
  /** Notables of the stage, in the order they are taken, with the reason in Spanish. */
  notables: [id: string, en: string, why: string][];
};

export const ENDGAME_STAGES: EndgameStage[] = [
  { id: "n55", level: 55, short: "Transición", title: "Fin de campaña y prueba de palma",
    goal: "Velocidad, crítico y defensa híbrida de evasión y escudo. Cambia el árbol solo después de la prueba reversible.",
    notables: [
      ["49220", "Flow Like Water", "8 % de velocidad de habilidades y +5 Des e Int."],
      ["62984", "Mindful Awareness", "24 % de evasión y de escudo de energía."],
      ["48198", "Step Like Mist", "Movimiento, regeneración de maná y +5 Des e Int."],
      ["34233", "Flow State", "5 % de velocidad de habilidades y regeneración de maná."],
      ["34168", "Crashing Wave", "35 % de daño si has hecho un crítico en los últimos 8 s."],
      ["32683", "Essence of the Mountain", "5 % del daño como hielo extra."],
      ["1420", "Dizzying Sweep", "Daño y área de los ataques de área."],
      ["36931", "Concussive Attack", "25 % de daño de ataque y aturdimiento."],
      ["56453", "Killer Instinct", "40 % de daño de ataque con la vida llena."],
      ["2113", "Martial Artistry", "30 % de bonificación de crítico con bastón y +25 Des."],
      ["37514", "Whirling Assault", "8 % de velocidad de ataque con bastón."],
      ["25971", "Tenfold Attacks", "4 % de velocidad de ataque; 6 % más si te han golpeado."],
      ["49356", "First Principle of the Hollow", "Evasión, escudo y +5 % de resistencia a hielo y rayo."],
      ["34324", "Spectral Ward", "Escudo de energía según la evasión del torso."],
      ["53941", "Shimmering", "La recarga del escudo empieza antes y más evasión."],
      ["2254", "Pure Energy", "30 % de escudo de energía y +10 Int."],
      ["34300", "Conservative Casting", "Regeneración y eficiencia de maná."],
    ] },
  { id: "n65", level: 65, short: "Cargas", title: "Primeros mapas y cargas de poder",
    goal: "Cargas de poder para el crítico. Desde 65 ya puedes usar Campanas de Ailith (Ailith's Chimes) en la campana.",
    notables: [
      ["27176", "The Power Within", "40 % de bonificación de crítico si has ganado una carga de poder hace poco."],
      ["34316", "One with the River", "30 % de armadura, evasión y escudo con bastón."],
      ["56493", "Agile Succession", "6 % de velocidad de ataque y evasión tras golpear."],
      ["65204", "Overflowing Power", "+1 al máximo de cargas de poder."],
    ] },
  { id: "n80", level: 80, short: "Hielo", title: "Mapas medios",
    goal: "Daño contra congelados y penetración de hielo. Desde aquí la Inoculación al caos ya conecta, si cumples sus tres condiciones.",
    notables: [
      ["19722", "Thin Ice", "50 % de daño de impacto contra congelados."],
      ["4959", "Heavy Frost", "Los impactos ignoran las resistencias elementales no negativas de los congelados."],
      ["41811", "Shatter Palm", "30 % de bonificación de crítico."],
      ["55835", "Exposed to the Cosmos", "Penetra un 18 % de la resistencia al hielo."],
    ] },
  { id: "n95", level: 95, short: "Final", title: "Árbol completo",
    goal: "Velocidad, daño contra raros y únicos y desvío.",
    notables: [
      ["40166", "Deep Trance", "8 % de velocidad de ataque y eficiencia de coste."],
      ["53150", "Honed Blade", "50 % de daño de impacto contra raros y únicos."],
      ["58397", "Proficiency", "+25 Des. Va de paso."],
      ["51707", "Enhanced Reflexes", "Evasión y desvío según la evasión."],
    ] },
];

/** Stage of the tree for a level: the last one reached, or the first while still in the campaign. */
export function stageForLevel(level: number): EndgameStage {
  let stage = ENDGAME_STAGES[0];
  for (const s of ENDGAME_STAGES) if (s.level <= level) stage = s;
  return stage;
}

/** Passive points a character of this level has, with the quest points assumed by the route. */
export function pointsAtLevel(level: number) {
  const lvl = Math.min(100, Math.max(1, Math.trunc(level) || 1));
  // 24 quest points after the campaign (ladder); 16 at level 55 is the route's estimate.
  const quest = lvl >= 65 ? 24 : lvl >= 55 ? 16 : null;
  return quest === null ? null : lvl - 1 + quest;
}

export const ASCENDANCY: { id: string; via: string; es: string; en: string; what: string; proof: Proof }[] = [
  { id: "19370", via: "34081", es: "Técnica de la concentración hueca", en: "Hollow Focus Technique",
    what: "Otorga Concentración hueca (Hollow Focus): crea un objetivo cerca de ti cada 3 s y los impactos contra él son siempre críticos.", proof: "confirmado" },
  { id: "39595", via: "52295", es: "Camino de la piedra", en: "Way of the Stonefist",
    what: "Los guantes pasan a ser Puño de piedra (Fists of Stone) e ignoran sus requisitos. En 1.0, crítico base hasta +2 % y área hasta 22 %. Si ya tienes buenos guantes, cógelo primero.", proof: "confirmado" },
  { id: "17356", via: "57449", es: "Técnica de la resonancia hueca", en: "Hollow Resonance Technique",
    what: "Los críticos de otras habilidades la hacen sonar: 60 % del daño de ataque y 0,5 s de enfriamiento.", proof: "confirmado" },
  { id: "39552", via: "20437", es: "Meridianos rúnicos", en: "Runic Meridians",
    what: "Cinco huecos solo para runas: 1 en casco, 2 en torso, 1 en guantes y 1 en botas. Ya no admiten runas del Legado de Aldur (Aldur's Legacy).", proof: "confirmado" },
];
export const ASCENDANCY_NOTE = "Mientras juegues con ballesta, conserva Camino de la montaña (Way of the Mountain). Cámbialo al pasar a palma.";

export const CI_CRITERIA = [
  "El escudo de energía sin efectos temporales supera 4.500 con Inoculación al caos.",
  "El caos es tu hueco real en la hoja de personaje.",
  "Tienes cubiertos el maná y la recarga del escudo sin regeneración de vida.",
];
export const CI_NOTE = "Inoculación al caos (Chaos Inoculation) cuesta 2 puntos más y es opcional: 2 de 19 y 11 de 30 fichas de la ladder la llevan. Sin las tres condiciones, sigue en híbrido.";

/* -------------------------------------------------------------- transition */

export type TestStep = { id: string; text: string };
export const TRANSITION_STEPS: TestStep[] = [
  { id: "set2", text: "Pon el bastón y Palma fragmentadora (Shattering Palm) en el segundo juego de armas. Pide 41 Des y 41 Int. No toques el árbol." },
  { id: "petals", text: "Equipa Pétalos del anochecer (Eventide Petals) desde el nivel 55 y activa Cénit de medianoche (Midnight Zenith). Comprueba que te llega el espíritu." },
  { id: "sheet", text: "Apunta de la hoja de la palma el crítico y los ataques por segundo." },
  { id: "groups", text: "Limpia tres grupos con cada arma y cronometra ambos tiempos." },
  { id: "boss", text: "Mata el mismo jefe con cada arma, sin beneficios robados. Las tandas de cinco cristales son del Cénit, no de la palma." },
];
export const TRANSITION_NOTE = "Es reversible: el árbol no cambia hasta que decides. Si la palma falla con el árbol de ballesta, revisa los nodos exclusivos de proyectiles antes de descartarla. El coste en Oro del reembolso de pasivas está sin verificar.";

export type TransitionInput = { crossGroups?: number | null; palmGroups?: number | null; crossBoss?: number | null; palmBoss?: number | null };
export type Verdict = { state: "missing" | "go" | "wait" | "mixed"; title: string; text: string };

const positive = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** Switch when the palm clears groups at least as fast and the boss does not take longer (manager's review). */
export function transitionVerdict(input: TransitionInput, level = 55): Verdict {
  if (level < 41) return { state: "wait", title: "Sigue con ballesta",
    text: "Desde el nivel 41 podrás probar la palma con bastón en el segundo juego de armas." };
  if (level < 55) return { state: "wait", title: "Prueba sin cambiar el árbol",
    text: "Conserva la ballesta. Al nivel 55 repite las mediciones con Pétalos del anochecer (Eventide Petals) antes de reasignar puntos." };
  const { crossGroups, palmGroups, crossBoss, palmBoss } = input;
  if (![crossGroups, palmGroups, crossBoss, palmBoss].every(positive))
    return { state: "missing", title: "Faltan tiempos", text: "Anota los cuatro tiempos en segundos para comparar." };
  const groups = palmGroups! <= crossGroups!, boss = palmBoss! <= crossBoss!;
  if (groups && boss) return { state: "go", title: "Cambia a palma",
    text: "Limpia igual o más rápido y el jefe no tarda más. Si mediste con el amuleto y el maná aguanta, empieza por la ruta de nivel 55." };
  if (!groups && !boss) return { state: "wait", title: "Sigue con ballesta",
    text: "Vuelve al primer juego de armas. Repite la prueba cuando mejores el bastón o los guantes." };
  return { state: "mixed", title: groups ? "Grupos sí, jefe no" : "Jefe sí, grupos no",
    text: "No cumple las dos condiciones. Mejora " + (groups ? "el crítico (bastón, guantes, Pétalos con 45 % o más)" : "el daño por impacto (bastón)") + " y repite." };
}

export type FieldInput = { jumps?: number | null; waves?: number | null; manaEmpty?: boolean };

/** Ten-minute field test in a white or yellow map (helper report, section 10). Ranges are estimates. */
export function fieldVerdict(input: FieldInput): Verdict & { advice: string[] } {
  const { jumps, waves, manaEmpty } = input;
  if (!positive(jumps) || !positive(waves))
    return { state: "missing", title: "Faltan datos", text: "Anota los saltos por grupo y los segundos entre tandas de cristales contra el jefe.", advice: [] };
  const advice: string[] = [];
  if (manaEmpty) advice.push("Si el maná se vacía, quita Combate cercano II (Close Combat II) de la palma antes que la velocidad.");
  if (jumps >= 3) advice.push("Falta daño por impacto: bastón primero. Ferocidad de Rigwald (Rigwald's Ferocity) no lo arregla.");
  if (waves > 8) advice.push("El crítico es el problema: bastón, guantes y Pétalos con 45 % de crítico o más.");
  if (jumps <= 2 && waves <= 5)
    return { state: "go", title: "La build funciona", text: "El grupo cae en dos saltos o menos y el jefe saca tandas cada 5 s o menos. Invierte en el bastón.", advice };
  if (jumps >= 3 || waves > 8)
    return { state: "wait", title: "Falta equipo", text: "Sigue el orden de compras de abajo y repite la prueba.", advice };
  return { state: "mixed", title: "Zona intermedia", text: "Entre 5 y 8 s por tanda. El informe no fija regla: sigue el orden de compras y repite la prueba.", advice };
}

/* ------------------------------------------------------------------- gems */

export type Support = { es: string; en: string; categories: string[]; lineage?: boolean; level?: number; categoryProof: Proof };
/** Support categories from PoE2DB (English page) and the 1.0 notes. Two of the same category never share a skill;
 * a lineage support is used once in the whole build. */
export const SUPPORTS: Record<string, Support> = {
  "Rapid Attacks II": { es: "Ataques rápidos II", en: "Rapid Attacks II", categories: ["Rapid Attacks"], categoryProof: "confirmado" },
  "Rigwald's Ferocity": { es: "Ferocidad de Rigwald", en: "Rigwald's Ferocity", categories: ["Rapid Attacks"], lineage: true, categoryProof: "confirmado" },
  "Magnified Area II": { es: "Área magnificada II", en: "Magnified Area II", categories: ["Increased Area of Effect"], categoryProof: "confirmado" },
  "Vorana's Siege": { es: "Asedio de Vorana", en: "Vorana's Siege", categories: ["Increased Area of Effect", "Concentrated Area"], lineage: true, level: 65, categoryProof: "confirmado" },
  "Elemental Armament II": { es: "Armamento elemental II", en: "Elemental Armament II", categories: ["Elemental Armament"], categoryProof: "confirmado" },
  "Ancestral Call II": { es: "Llamado ancestral II", en: "Ancestral Call II", categories: ["Boosted Strike"], categoryProof: "confirmado" },
  "Close Combat II": { es: "Combate cercano II", en: "Close Combat II", categories: ["Close Combat"], categoryProof: "confirmado" },
  "Culmination II": { es: "Culminación II", en: "Culmination II", categories: ["Culmination"], categoryProof: "confirmado" },
  "Ailith's Chimes": { es: "Campanas de Ailith", en: "Ailith's Chimes", categories: ["Ailith's Chimes"], lineage: true, level: 65, categoryProof: "confirmado" },
  "Prolonged Duration II": { es: "Duración prolongada II", en: "Prolonged Duration II", categories: ["Prolonged Duration"], categoryProof: "confirmado" },
  "Culling Strike II": { es: "Golpe de gracia II", en: "Culling Strike II", categories: ["Culling Strike"], categoryProof: "confirmado" },
  "Ice Bite II": { es: "Mordida de hielo II", en: "Ice Bite II", categories: ["Ice Bite"], categoryProof: "confirmado" },
  "Cold Mastery": { es: "Maestría de hielo", en: "Cold Mastery", categories: ["Mastery"], categoryProof: "confirmado" },
  "Crystalline Shards": { es: "Esquirlas cristalinas", en: "Crystalline Shards", categories: ["Crystalline Shards"], categoryProof: "confirmado" },
  "Freeze": { es: "Congelamiento", en: "Freeze", categories: ["Freeze"], categoryProof: "confirmado" },
  "Cooldown Recovery II": { es: "Recuperación de enfriamiento II", en: "Cooldown Recovery II", categories: ["Cooldown Recovery"], categoryProof: "confirmado" },
  "Elemental Focus": { es: "Concentración elemental", en: "Elemental Focus", categories: ["Elemental Focus"], categoryProof: "confirmado" },
};

export type SkillSetup = {
  id: string; es: string; en: string; kind: "button" | "optional" | "spirit" | "granted";
  role: string; supports: string[]; note?: string;
  /** Boss swap: same slot, same category. */
  swap?: { from: string; to: string; note: string };
};

export const SKILL_SETUPS: SkillSetup[] = [
  { id: "palm", es: "Palma fragmentadora", en: "Shattering Palm", kind: "button", role: "Movilidad y daño",
    supports: ["Rapid Attacks II", "Elemental Armament II", "Magnified Area II", "Ancestral Call II", "Close Combat II"],
    note: "Las cinco más repetidas en la ladder. Si te falta maná, prueba sin Combate cercano II (Close Combat II) y comprueba el coste por uso.",
    swap: { from: "Magnified Area II", to: "Vorana's Siege", note: "Desde nivel 65, un 25 % más de daño con impactos contra objetivos aislados. Si hay esbirros, compara los tiempos antes de cambiar." } },
  { id: "bell", es: "Campana de tempestad", en: "Tempest Bell", kind: "button", role: "Cargas de poder",
    supports: ["Ailith's Chimes", "Ancestral Call II", "Elemental Armament II", "Close Combat II", "Magnified Area II"],
    note: "Pide 4 de combo y en 1.0 se rompe tras 5 impactos. Campanas de Ailith requiere nivel 65 y da una carga de poder al gastar combo." },
  { id: "staff", es: "Báculo cargado", en: "Charged Staff", kind: "button", role: "Gasta las cargas en mapas",
    supports: ["Prolonged Duration II", "Culling Strike II"],
    note: "Consume todas las cargas de poder. Desde 1.0 no lo afectan los modificadores cuerpo a cuerpo." },
  { id: "thunder", es: "Rayo atronador", en: "Falling Thunder", kind: "button", role: "Gasta las cargas en jefes",
    supports: ["Elemental Armament II", "Ice Bite II", "Culmination II"],
    note: "Comparte cargas con Báculo cargado. Evita usarlos seguidos. Proyectiles de nova I (Nova Projectiles I) queda fuera hasta confirmar su compatibilidad." },
  { id: "ice-strike", es: "Golpe de hielo", en: "Ice Strike", kind: "optional", role: "Quinto botón, opcional",
    supports: [],
    note: "Muchas fichas de la ladder lo usan como habilidad principal. Ya es otra build: decide tú si quieres un quinto botón." },
  { id: "zenith", es: "Cénit de medianoche", en: "Midnight Zenith", kind: "spirit", role: "Del amuleto · cristales",
    supports: ["Magnified Area II", "Cold Mastery", "Crystalline Shards", "Freeze"],
    note: "Nada de Armamento elemental: el Cénit no es un ataque. Sus propios críticos no dan pétalos. Reserva de espíritu sin verificar." },
  { id: "focus", es: "Concentración hueca", en: "Hollow Focus", kind: "granted", role: "Ascendencia",
    supports: ["Cooldown Recovery II", "Magnified Area II", "Close Combat II"] },
  { id: "resonance", es: "Resonancia hueca", en: "Hollow Resonance", kind: "granted", role: "Ascendencia",
    supports: ["Cooldown Recovery II", "Magnified Area II", "Freeze"] },
  { id: "herald", es: "Heraldo de hielo", en: "Herald of Ice", kind: "spirit", role: "Espíritu",
    supports: ["Magnified Area II", "Elemental Armament II", "Elemental Focus"],
    note: "Si falta espíritu, es el primero que sale." },
  { id: "regulation", es: "Regulación de cargas", en: "Charge Regulation", kind: "spirit", role: "Espíritu",
    supports: [], note: "27–30 % de crítico aumentado con una carga de poder. Gasta una cada 10 s: sin calidad si te faltan cargas." },
];
export const SPIRIT_NOTE = "Muchas fichas de nivel 85 o más tienen 100 de espíritu. Una lleva Concentración hueca, Cénit, Heraldo de hielo y Regulación de cargas con 10 libres. La reserva exacta del Cénit está sin verificar.";
export const MAX_BUTTONS = 5;

export type GemIssue = { skill: string; problem: string };
/** Legality of the gem plan: at most five supports, one per category, each lineage support once. */
export function activeSupports(skill: SkillSetup, boss: boolean, level: number) {
  const swap = skill.swap;
  if (!boss || !swap || level < (SUPPORTS[swap.to].level ?? 1)) return skill.supports;
  return skill.supports.map(name => name === swap.from ? swap.to : name);
}

export function gemIssues(setups: SkillSetup[] = SKILL_SETUPS): GemIssue[] {
  const issues: GemIssue[] = [];
  const lineage = new Map<string, string>();
  for (const setup of setups) {
    if (setup.supports.length > 5) issues.push({ skill: setup.en, problem: "más de cinco asistencias" });
    const variants = [setup.supports, ...(setup.swap ? [setup.supports.map(s => s === setup.swap!.from ? setup.swap!.to : s)] : [])];
    for (const list of variants) {
      const seen = new Map<string, string>();
      for (const name of list) {
        const support = SUPPORTS[name];
        if (!support) { issues.push({ skill: setup.en, problem: "asistencia desconocida: " + name }); continue; }
        for (const category of support.categories) {
          const other = seen.get(category);
          if (other && other !== name) issues.push({ skill: setup.en, problem: name + " y " + other + " comparten categoría" });
          seen.set(category, name);
        }
        if (new Set(list).size !== list.length) issues.push({ skill: setup.en, problem: "asistencia repetida" });
      }
    }
    if (setup.swap && !setup.supports.includes(setup.swap.from)) issues.push({ skill: setup.en, problem: "el cambio no sustituye nada" });
    // Lineage supports: once in the whole build, counting the boss swap as the same slot.
    for (const name of new Set([...setup.supports, ...(setup.swap ? [setup.swap.to] : [])])) {
      if (!SUPPORTS[name]?.lineage) continue;
      const other = lineage.get(name);
      if (other && other !== setup.id) issues.push({ skill: setup.en, problem: name + " ya está en otra habilidad" });
      lineage.set(name, setup.id);
    }
  }
  const buttons = setups.filter(s => s.kind === "button" || s.kind === "optional").length;
  if (buttons > MAX_BUTTONS) issues.push({ skill: "barra", problem: "más de " + MAX_BUTTONS + " botones" });
  return issues;
}

export const LINEAGE_ADVICE: { en: string; es: string; verdict: string; proof: Proof }[] = [
  { en: "Rigwald's Ferocity", es: "Ferocidad de Rigwald", proof: "estimado",
    verdict: "No por ahora. Ocupa el hueco de Ataques rápidos II. Set I: más usos pero un 9–10 % menos de daño sostenido. Set II: algo más de daño pero un 20 % menos de saltos y pétalos. Compara tiempos antes de gastar." },
  { en: "Vorana's Siege", es: "Asedio de Vorana", proof: "estimado",
    verdict: "Prueba en jefes en lugar de Área magnificada II. Para grupos priorizamos el área. Sin verificar si los cristales cercanos le quitan el estado de aislado." },
  { en: "Rakiata's Flow", es: "Flujo de Rakiata", proof: "confirmado",
    verdict: "No sirve: solo asiste ataques potenciados y la palma no lo es." },
  { en: "Garukhan's Resolve", es: "Resolución de Garukhan", proof: "confirmado",
    verdict: "No en la palma: limita el crítico al 50 % y pide 12 de combo, y la palma es tu movilidad." },
];

/* --------------------------------------------------------------- rotation */

export const ROTATIONS: { id: "maps" | "boss"; label: string; steps: string[] }[] = [
  { id: "maps", label: "Mapas", steps: [
    "Palma al grupo siguiente. Si el objetivo muere mientras te desplazas, también explota.",
    "Con 4 de combo y un raro delante, Campana de tempestad: una carga de poder.",
    "Con 3 o 4 cargas, Báculo cargado y sigue saltando.",
    "Los cristales salen solos cerca del último objetivo. No los persigas.",
  ] },
  { id: "boss", label: "Jefes", steps: [
    "Báculo cargado antes de entrar. Si usas Vorana, cámbiala ahora.",
    "Campana junto al jefe.",
    "Palma al jefe una y otra vez. También golpea la campana.",
    "Con 3 cargas o más, Rayo atronador.",
    "Repite la campana cada vez que tengas 4 de combo.",
  ] },
];

/* ------------------------------------------------------------------- gear */

export type GearSlot = { id: string; es: string; steps: [StageId, string][]; buy?: string };
export const GEAR_SLOTS: GearSlot[] = [
  { id: "weapon", es: "Arma · Bastón siniestro (Sinister Quarterstaff)", buy: "staff", steps: [
    ["n55", "Raro con daño físico y crítico local. Entrada: 300 pDPS y 18 % de crítico mostrado."],
    ["n65", "Objetivo: 380 pDPS y 20 % mostrado, que pide un 54 % de crítico local o más."],
    ["n80", "Si aparece, «+X a las habilidades de ataque» o velocidad. Sin filtro verificado."],
  ] },
  { id: "gloves", es: "Guantes · cualquier base", buy: "gloves", steps: [
    ["n55", "Velocidad de ataque y resistencias. Con Camino de la piedra se transforman los afijos y se ignoran los requisitos."],
    ["n80", "Mejores tiradas de daño añadido o crítico. La transformación no se ve en el anuncio."],
  ] },
  { id: "amulet", es: "Amuleto · Pétalos del anochecer (Eventide Petals)", buy: "petals", steps: [
    ["n55", "La versión normal ya da el Cénit. Busca un 45 % de crítico aumentado o más."],
    ["n65", "Con +1 o +2 a las habilidades de hielo (implícito). La forja lo lista desde 65, sin garantía."],
  ] },
  { id: "chest", es: "Torso", buy: "chest", steps: [
    ["n55", "Base de evasión y escudo con mucha evasión: Spectral Ward la convierte en escudo. Resistencias y vida."],
    ["n80", "Evasión y escudo altos para mapas de nivel alto y para preparar la Inoculación al caos."],
  ] },
  { id: "boots", es: "Casco y botas", buy: "boots", steps: [
    ["n55", "Resistencias, escudo y evasión. Botas con velocidad de movimiento."],
    ["n65", "Botas con 30 % de movimiento (requisito de nivel 52 en adelante)."],
  ] },
  { id: "rings", es: "Anillos y cinturón", buy: "ring", steps: [
    ["n55", "Resistencias hasta el 75 %, rayo incluido. Caos si no vas a Inoculación. Atributos, maná y precisión."],
  ] },
  { id: "runes", es: "Runas tatuadas · Meridianos rúnicos", steps: [
    ["n65", "Runas de resistencia en los cinco huecos para tapar lo que falte."],
  ] },
  { id: "jewels", es: "Joyas", steps: [
    ["n80", "Bonificación de crítico. La probabilidad de crítico ya no sale en joyas. Sin filtro verificado."],
  ] },
];

/* -------------------------------------------------------------- purchases */

export type Budget = { id: string; label: string; div: number; note: string };
export const BUDGETS: Budget[] = [
  { id: "b1", label: "Menos de 1 div", div: 1, note: "Lo imprescindible para probar." },
  { id: "b10", label: "10 div", div: 10, note: "Casi toda la lista; el resto, a resistencias." },
  { id: "b30", label: "30 div", div: 30, note: "Torso y botas buenos, gema de palma 20/21." },
  { id: "b60", label: "60 div", div: 60, note: "Joyas y escudo para preparar la Inoculación al caos." },
  { id: "b100", label: "100 div o más", div: 100, note: "Gama alta para mapas de nivel alto. Ferocidad de Rigwald solo aquí, y opcional." },
];

export type Observed = { at: string; text: string; total?: number; price: string; gold?: string };
export type Variant = { id: string; label: string; query: TradeQuery; observed?: Observed };
export type Purchase = {
  id: string; es: string; en: string; slot: string; why: string; tier: number; level: number; proof: Proof;
  /** "exchange": Currency Exchange, no trade2 search. "advice": no verified filter yet. */
  where: "trade" | "exchange" | "advice";
  variants: Variant[]; observed?: Observed; watchId?: string; avoid?: boolean;
};

const securable = { status: { option: "securable" } } as const;
const stat = (id: string, min: number) => ({ id, value: { min } });
const and = (...filters: ReturnType<typeof stat>[]) => [{ type: "and", filters }];
const typeFilters = (category: string) => ({ type_filters: { filters: { category: { option: category }, rarity: { option: "nonunique" } } } });

/** Stat ids accepted by the trade2 API in the searches of 17-dic or listed in knowledge/trade2.md. */
export const VERIFIED_STATS = new Set([
  "explicit.stat_587431675", // Eventide Petals: increased critical hit chance
  "implicit.stat_1078455967", // +levels to cold skills (implicit of the reforged Petals)
  "explicit.stat_681332047", // increased attack speed (gloves)
  "pseudo.pseudo_total_elemental_resistance",
  "pseudo.pseudo_total_chaos_resistance",
  "pseudo.pseudo_increased_movement_speed",
  "pseudo.pseudo_total_life",
]);

export const PURCHASES: Purchase[] = [
  { id: "ailith", es: "Campanas de Ailith", en: "Ailith's Chimes", slot: "Gema de linaje", tier: 1, level: 65, proof: "confirmado", where: "exchange",
    why: "Una carga de poder al gastar combo con la campana: alimenta The Power Within, Regulación de cargas y Báculo cargado.",
    variants: [], observed: { at: OBSERVED.scout, text: OBSERVED.scoutText, price: "≈7 ex" } },
  { id: "petals", es: "Pétalos del anochecer", en: "Eventide Petals", slot: "Amuleto", tier: 1, level: 55, proof: "confirmado", where: "trade",
    why: "Crítico, y con él más daño y más pétalos. La versión normal ya concede el Cénit.",
    variants: [
      { id: "petals-45", label: "Crítico 45 % o más", query: { ...securable, name: "Eventide Petals", type: "Veridical Chain", stats: and(stat("explicit.stat_587431675", 45)) },
        observed: { at: "2026-12-17T18:57:43Z", text: OBSERVED.tradeText, total: 451, price: "4–9 caos, uno a 43 ex", gold: "≈20.700" } },
      { id: "petals-any", label: "La más barata", query: { ...securable, name: "Eventide Petals", type: "Veridical Chain", stats: [] } },
    ] },
  { id: "staff", es: "Bastón siniestro", en: "Sinister Quarterstaff", slot: "Arma", tier: 1, level: 55, proof: "confirmado", where: "trade",
    why: "La mayor subida de daño y de pétalos. El filtro de crítico mira el crítico final del arma: con 13 % de base el techo ronda el 21,6 %, por eso 22 % o más no da resultados.",
    variants: [
      { id: "staff-300", label: "Entrada · 300 pDPS / 18 %", query: { ...securable, stats: [], filters: { ...typeFilters("weapon.warstaff"), equipment_filters: { filters: { pdps: { min: 300 }, crit: { min: 18 } } } } },
        observed: { at: "2026-12-17T19:01:00Z", text: OBSERVED.tradeText, total: 253, price: "1 caos – 4 ex", gold: "38.000–58.000" } },
      { id: "staff-380", label: "Objetivo · 380 pDPS / 20 %", query: { ...securable, stats: [], filters: { ...typeFilters("weapon.warstaff"), equipment_filters: { filters: { pdps: { min: 380 }, crit: { min: 20 } } } } },
        observed: { at: "2026-12-17T19:06:25Z", text: OBSERVED.tradeText, total: 24, price: "1–7 div", gold: "46.000–88.000" } },
    ] },
  { id: "gloves", es: "Guantes para Puño de piedra", en: "Fists of Stone", slot: "Guantes", tier: 1, level: 55, proof: "confirmado", where: "trade",
    why: "Daño y crítico. La base da igual: Puño de piedra transforma los afijos y eso no se ve en el anuncio.",
    variants: [
      { id: "gloves-8-40", label: "Velocidad 8 % + 40 % de resistencias", query: { ...securable, stats: and(stat("explicit.stat_681332047", 8), stat("pseudo.pseudo_total_elemental_resistance", 40)), filters: typeFilters("armour.gloves") },
        observed: { at: "2026-12-17T19:03:09Z", text: OBSERVED.tradeText, total: 9386, price: "1–2 ex", gold: "9.000–23.000" } },
      { id: "gloves-10-60", label: "Velocidad 10 % + 60 % de resistencias", query: { ...securable, stats: and(stat("explicit.stat_681332047", 10), stat("pseudo.pseudo_total_elemental_resistance", 60)), filters: typeFilters("armour.gloves") } },
    ] },
  { id: "maligaro", es: "El virtuosismo de Maligaro", en: "Maligaro's Virtuosity", slot: "Guantes · alternativa", tier: 1, level: 1, proof: "confirmado", where: "trade",
    why: "Con Puño de piedra fija el crítico de ataques en 25–30 %. Barato y estable. Compáralo por tiempo de limpieza, no por un umbral de crítico.",
    variants: [
      { id: "maligaro", label: "La más barata", query: { ...securable, name: "Maligaro's Virtuosity", type: "Fine Bracers", stats: [] },
        observed: { at: "2026-12-17T18:59:53Z", text: OBSERVED.tradeText, total: 1543, price: "2 caos", gold: "19.000–22.800" } },
    ] },
  { id: "ring", es: "Anillos con resistencias", en: "Ring", slot: "Anillos y cinturón", tier: 10, level: 55, proof: "sin verificar", where: "trade",
    why: "Resistencias al 75 %, rayo incluido. Sin cotizar para esta build.",
    variants: [
      { id: "ring-60", label: "60 % de resistencias", query: { ...securable, stats: and(stat("pseudo.pseudo_total_elemental_resistance", 60)), filters: typeFilters("accessory.ring") } },
      { id: "ring-60-chaos", label: "60 % + 15 % de caos", query: { ...securable, stats: and(stat("pseudo.pseudo_total_elemental_resistance", 60), stat("pseudo.pseudo_total_chaos_resistance", 15)), filters: typeFilters("accessory.ring") } },
    ] },
  { id: "petals-cold", es: "Pétalos con +1 o +2 a hielo", en: "Eventide Petals", slot: "Amuleto", tier: 10, level: 65, proof: "confirmado", where: "trade",
    why: "Sube el nivel del Cénit, del heraldo y de los cristales. Usa el implícito: con el explícito no sale nada.",
    variants: [
      { id: "petals-cold-1", label: "+1 o más", query: { ...securable, name: "Eventide Petals", stats: and(stat("implicit.stat_1078455967", 1)) },
        observed: { at: "2026-12-17T19:05:21Z", text: OBSERVED.tradeText, total: 73, price: "60 caos, luego 2–3 div", gold: "≈18.400" } },
      { id: "petals-cold-2", label: "+2", query: { ...securable, name: "Eventide Petals", stats: and(stat("implicit.stat_1078455967", 2)) },
        observed: { at: "2026-12-17T18:10:00Z", text: "17 dic, 19:10 (Madrid), revisión del gestor con otra búsqueda", total: 39, price: "desde 4 div" } },
    ] },
  { id: "jeweller", es: "Orbe de joyero perfecto", en: "Perfect Jeweller's Orb", slot: "Gema de palma", tier: 10, level: 55, proof: "confirmado", where: "exchange", watchId: "perfect-jewellers-orb",
    why: "Quinto engarce para la palma. Cada nivel de palma da un 5 % más de daño; la gema 20/21 sale de una Gema de habilidad sin tallar (Uncut Skill Gem) del Mercado de divisas.",
    variants: [], observed: { at: OBSERVED.scout, text: OBSERVED.scoutText, price: "221 ex ≈ 0,85 div" } },
  { id: "boots", es: "Botas con 30 % de movimiento", en: "Boots", slot: "Botas", tier: 30, level: 52, proof: "sin verificar", where: "trade",
    why: "Movimiento y resistencias. Sin cotizar para esta build.",
    variants: [
      { id: "boots-30", label: "30 % + 40 % de resistencias", query: { ...securable, stats: and(stat("pseudo.pseudo_increased_movement_speed", 30), stat("pseudo.pseudo_total_elemental_resistance", 40)), filters: typeFilters("armour.boots") } },
      { id: "boots-25", label: "25 % + 40 % de resistencias", query: { ...securable, stats: and(stat("pseudo.pseudo_increased_movement_speed", 25), stat("pseudo.pseudo_total_elemental_resistance", 40)), filters: typeFilters("armour.boots") } },
    ] },
  { id: "chest", es: "Torso de evasión y escudo", en: "Body Armour", slot: "Torso", tier: 30, level: 55, proof: "sin verificar", where: "trade",
    why: "Mucha evasión, que Spectral Ward convierte en escudo. Ordena por evasión en la web y compara. Sin cotizar.",
    variants: [
      { id: "chest-res", label: "50 % de resistencias + 50 de vida", query: { ...securable, stats: and(stat("pseudo.pseudo_total_elemental_resistance", 50), stat("pseudo.pseudo_total_life", 50)), filters: typeFilters("armour.chest") } },
    ] },
  { id: "staff-skills", es: "Bastón con +X a habilidades de ataque", en: "Sinister Quarterstaff", slot: "Arma", tier: 30, level: 65, proof: "sin verificar", where: "advice",
    why: "Si aparece, mejora el bastón objetivo. Falta el id del modificador: búscalo a mano en la web.", variants: [] },
  { id: "jewels", es: "Joyas con bonificación de daño crítico", en: "Jewel", slot: "Joyas", tier: 60, level: 65, proof: "sin verificar", where: "advice",
    why: "La probabilidad de crítico ya no sale en joyas. La bonificación sí. Falta el filtro verificado.", variants: [] },
  { id: "rigwald", es: "Ferocidad de Rigwald", en: "Rigwald's Ferocity", slot: "Gema de linaje", tier: 100, level: 65, proof: "estimado", where: "exchange", avoid: true,
    why: "No es una mejora para saltar de grupo en grupo. Solo como comodidad en el set I si la palma ya mata de un golpe y sobran 30 div.",
    variants: [], observed: { at: OBSERVED.scout, text: OBSERVED.scoutText, price: "≈30,3 div tras subir un 73 % en tres días" } },
];

/** What a budget can buy, priority first; pieces above the level go last, marked. */
export function purchasesFor(budgetDiv: number, level: number, done: readonly string[] = []) {
  const fits = PURCHASES.filter(p => p.tier <= budgetDiv);
  const rank = (p: Purchase) => (done.includes(p.id) ? 2 : 0) + (p.level > level ? 1 : 0) + (p.avoid ? 3 : 0);
  return fits.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map(x => x.p);
}

/** Next thing to buy: in budget, usable now, not done and not discouraged. */
export function nextPurchase(budgetDiv: number, level: number, done: readonly string[]) {
  return purchasesFor(budgetDiv, level, done).find(p => !done.includes(p.id) && p.level <= level && !p.avoid) ?? null;
}

/** Adds the player's limits to a search: price in exalted equivalent (no currency option, so chaos
 * and exalted listings stay) and the buyer's Gold fee. Level goes through tradeUrl. */
export function limitQuery(query: TradeQuery, opts: { maxDiv?: number | null; divineToExalted?: number | null; maxGold?: number | null }): TradeQuery {
  const price = opts.maxDiv && opts.maxDiv > 0 && opts.divineToExalted && opts.divineToExalted > 0
    ? { price: { max: Math.floor(opts.maxDiv * opts.divineToExalted) } } : {};
  const fee = opts.maxGold && opts.maxGold > 0 ? { fee: { max: Math.round(opts.maxGold) } } : {};
  if (!("price" in price) && !("fee" in fee)) return query;
  return { ...query, filters: { ...query.filters, trade_filters: { filters: { ...query.filters?.trade_filters?.filters, ...price, ...fee } } } };
}

/* --------------------------------------------------------------- progress */

export type FieldRecord = { jumps: number | null; waves: number | null; manaEmpty: boolean; magnified: number | null; vorana: number | null };
export type EndgameProgress = {
  v: 1;
  /** Route points allocated in order (0–117). The game is not read: the player sets it. */
  points: number;
  ascendancy: number;
  ci: boolean[];
  gear: string[];
  buys: string[];
  steps: string[];
  transition: { crossGroups: number | null; palmGroups: number | null; crossBoss: number | null; palmBoss: number | null };
  field: FieldRecord;
  decision: "ballesta" | "palma" | null;
  budget: string;
};

export const TOTAL_POINTS = 117;
export const emptyProgress = (): EndgameProgress => ({
  v: 1, points: 0, ascendancy: 0, ci: [false, false, false], gear: [], buys: [], steps: [],
  transition: { crossGroups: null, palmGroups: null, crossBoss: null, palmBoss: null },
  field: { jumps: null, waves: null, manaEmpty: false, magnified: null, vorana: null },
  decision: null, budget: "b10",
});

const num = (value: unknown, max = 3600) => typeof value === "number" && Number.isFinite(value) && value > 0 && value <= max ? Math.round(value * 10) / 10 : null;
const ids = (value: unknown, known: readonly string[]) => Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string" && known.includes(v)))] : [];
const int = (value: unknown, max: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.trunc(value))) : 0;

/** Stored progress, repaired: wrong types fall back, unknown ids are dropped, counts are clamped. */
export function normalizeProgress(raw: unknown): EndgameProgress {
  const base = emptyProgress();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const t = (r.transition && typeof r.transition === "object" ? r.transition : {}) as Record<string, unknown>;
  const f = (r.field && typeof r.field === "object" ? r.field : {}) as Record<string, unknown>;
  return {
    v: 1,
    points: int(r.points, TOTAL_POINTS),
    ascendancy: int(r.ascendancy, ASCENDANCY.length * 2),
    ci: CI_CRITERIA.map((_, i) => Array.isArray(r.ci) && r.ci[i] === true),
    gear: ids(r.gear, GEAR_SLOTS.map(g => g.id)),
    buys: ids(r.buys, PURCHASES.map(p => p.id)),
    steps: ids(r.steps, TRANSITION_STEPS.map(s => s.id)),
    transition: { crossGroups: num(t.crossGroups), palmGroups: num(t.palmGroups), crossBoss: num(t.crossBoss), palmBoss: num(t.palmBoss) },
    field: { jumps: num(f.jumps, 50), waves: num(f.waves, 120), manaEmpty: f.manaEmpty === true, magnified: num(f.magnified), vorana: num(f.vorana) },
    decision: r.decision === "ballesta" || r.decision === "palma" ? r.decision : null,
    budget: BUDGETS.some(b => b.id === r.budget) ? r.budget as string : base.budget,
  };
}

export const toggle = (list: readonly string[], id: string) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];

/** Same boss, time to half life with each support (seconds). */
export function voranaVerdict(magnified: number | null, vorana: number | null) {
  if (!positive(magnified) || !positive(vorana)) return null;
  if (vorana < magnified) return "Asedio de Vorana gana contra este jefe: úsala antes de entrar. Anota si el icono de aislado desaparece con cristales cerca.";
  return "Área magnificada II no pierde contra este jefe: no hace falta cambiarla.";
}

/* -------------------------------------------------------- generated tree */

/** web/public/data/monk-tree-1.0.json, written by scripts/build_monk_tree.py. */
export type MonkTreeData = {
  version: string; source: string; class: string; start: string;
  stages: { id: StageId; level: number; label: string; questPoints: number; budget: number; points: number; nodes: string[] }[];
  chaosInoculation: { nodes: string[]; after: StageId };
  /** kind, official name and stats (Monk overrides applied). */
  info: Record<string, [kind: number, name: string, stats: string[]]>;
  ascendancy: { id: string; name: string; start: string; order: string[]; nodes: Record<string, TreeNode>; edges: TreeEdge[] };
  checks: string[];
};

export const routeOrder = (tree: MonkTreeData) => tree.stages.flatMap(s => s.nodes);

/** Where the player's pointer is: points done, the next ones and the stage they belong to. */
export function routeProgress(tree: MonkTreeData, points: number, ahead = 5) {
  const order = routeOrder(tree);
  const done = Math.min(order.length, Math.max(0, Math.trunc(points)));
  const stage = tree.stages.find(s => done < s.points) ?? null;
  return { order, done, total: order.length, next: order.slice(done, done + ahead), stage };
}

/* ---------------------------------------------------------------- anchors */

export const SECTIONS = [
  { id: "monje-mapas-transicion", label: "Transición" },
  { id: "monje-mapas-arbol", label: "Árbol" },
  { id: "monje-mapas-equipo", label: "Equipo" },
  { id: "monje-mapas-compras", label: "Compras" },
  { id: "monje-mapas-gemas", label: "Gemas" },
  { id: "monje-mapas-jefes", label: "Mapas y jefes" },
] as const;
