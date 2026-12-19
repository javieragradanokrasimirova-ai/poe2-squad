import type { TreeData, TreeNode } from "../../types";
import { routeOrder, type MonkTreeData } from "../../monkEndgame";

/** Render the shared graph as a Monk. The compact graph ships with 23 replacements
 * near another start. Restore the base entries using the pinned GGG export, then apply
 * the Monk route. Frame references point at nodes with the same icon, not sprite offsets.
 * https://github.com/grindinggear/poe2-skilltree-export/tree/73854d1d */
export function forMonk(graph: TreeData, monk: MonkTreeData) {
  const nodes = { ...graph.nodes };
  const display = (ids: string, icon: string, name: string, ...stats: string[]) => {
    for (const id of ids.split(" ")) {
      const n = graph.nodes[id];
      if (n) nodes[id] = [n[0], n[1], n[2], graph.nodes[icon]?.[3] ?? -1, name, stats];
    }
  };
  if (graph.version === "1.0.0" && graph.nodes["51184"]?.[4] === "Raw Destruction") {
    display("4739 18845", "35356", "Spell Damage", "10% increased Spell Damage");
    display("1755 41965", "35356", "Spell Damage", "8% increased Spell Damage");
    display("51184", "", "Raw Power", "20% increased Spell Damage", "+10 to Intelligence");
    display("22314 60230", "53265", "Elemental Damage", "8% increased Elemental Damage");
    display("22821 10192", "53265", "Elemental Damage", "10% increased Elemental Damage");
    display("3823", "2344", "Elemental Force", "+3% to all Elemental Resistances", "20% increased Elemental Damage");
    display("51968 58362", "6660", "Elemental Ailment Chance", "20% increased Flammability Magnitude", "10% increased Freeze Buildup", "10% increased chance to Shock");
    display("51335", "48581", "Affliction Enforcer", "40% increased Flammability Magnitude", "20% increased Freeze Buildup", "20% increased chance to Shock");
    display("45522 55909", "50336", "Infused Spell Damage", "15% increased Spell Damage if you have consumed an Elemental Infusion Recently");
    display("64046", "38965", "Principal Infusion", "30% increased Elemental Infusion duration", "Remnants can be collected from 30% further away");
    display("55807 6686", "34717", "Mana Regeneration", "10% increased Mana Regeneration Rate");
    display("4748 22691 43736 29695", "8734", "Energy Shield Delay", "6% faster start of Energy Shield Recharge");
    display("17973", "4931", "Rapid Recharge", "12% increased Energy Shield Recharge Rate", "12% faster start of Energy Shield Recharge");
  }
  for (const id of ["7576", "33866", "10364", "42857"]) {
    const n = nodes[id];
    if (n && nodes["7251"]) nodes[id] = [n[0], n[1], n[2], nodes["7251"][3], n[4], n[5]];
  }
  for (const [id, [kind, name, stats]] of Object.entries(monk.info)) {
    const n = nodes[id];
    if (n) nodes[id] = [n[0], n[1], kind, n[3], name, stats];
  }
  return nodes;
}

export const passiveES: Record<string, string> = {
  "Attack Damage": "Daño de ataque", "Critical Damage": "Daño crítico", "Attribute": "Atributo", "Skill Speed": "Velocidad de habilidades",
  "Evasion and Energy Shield": "Evasión y escudo de energía", "Evasion": "Evasión", "Cold Damage": "Daño de hielo",
  "Freeze Buildup": "Acumulación de congelamiento", "Attack Speed": "Velocidad de ataque", "Physical Damage": "Daño físico",
  "Power Charge Duration": "Duración de cargas de poder", "Quarterstaff Speed": "Velocidad con bastón", "Cold Penetration": "Penetración de hielo",
  "Attack Area": "Área de ataque", "Dexterity": "Destreza", "Attack Area Damage and Area": "Daño y área de ataques de área",
  "Deflection and Energy Shield Delay": "Desvío y demora del escudo", "Mana Cost Efficiency": "Eficiencia del coste de maná",
  "Evasion Rating on Hit Recently": "Evasión tras golpear", "Quarterstaff Stun and Knockback": "Aturdimiento y empuje con bastón",
  "Critical Damage when consuming a Power Charge": "Daño crítico al consumir una carga", "Poison Damage": "Daño de veneno",
  "Area of Effect": "Área de efecto", "Attributes": "Atributos", "Martial Artist": "Artista marcial",
  "Chaos Inoculation": "Inoculación al caos", "Way of the Mountain": "Camino de la montaña", "SIX": "Inicio del Monje",
  "Elemental Damage": "Daño elemental", "Spell Damage": "Daño de hechizos", "Mana Regeneration": "Regeneración de maná",
  "Energy Shield Delay": "Demora del escudo de energía", "Jewel Socket": "Engarce de joya",
  "Martial Adept": "Adepto marcial", "Martial Master": "Maestro marcial",
  "Hollow Form Technique": "Técnica de la forma hueca", "Immobilisation Buildup": "Acumulación de inmovilización",
  "Additional Power Charge Chance": "Probabilidad de carga de poder adicional",
  "Raw Power": "Poder bruto", "Elemental Force": "Fuerza elemental", "Affliction Enforcer": "Ejecutor de aflicciones",
  "Principal Infusion": "Infusión principal", "Rapid Recharge": "Recarga rápida",
  "Elemental Ailment Chance": "Probabilidad de estados alterados elementales", "Infused Spell Damage": "Daño de hechizos con infusión",
};

export type Paint = "owned" | "next" | "stage" | "later" | "refund" | "other" | "blank";
export const labels: Record<Paint, string> = {
  owned: "Asignado", next: "Próximo", stage: "Etapa", later: "Ruta final",
  refund: "Revisar para quitar", other: "Asignado aparte", blank: "Fuera de la ruta",
};
export const colors: Record<Paint, string> = {
  owned: "#72d5be", next: "#ffda8b", stage: "#d0a15b", later: "#7ea5cf",
  refund: "#ff9081", other: "#bca6e3", blank: "#46505b",
};
export function compareRoute(monk: MonkTreeData, graph: Record<string, TreeNode>, stageIndex: number, done: number, actual?: string[]) {
  const order = routeOrder(monk);
  const target = order.slice(0, monk.stages[stageIndex].points);
  const taken = new Set(actual ?? order.slice(0, done));
  const owned = order.filter(id => taken.has(id));
  const need = target.filter(id => !taken.has(id));
  const next = need.slice(0, 5);
  const final = new Set(order);
  const extra = actual ? [...taken].filter(id => !final.has(id) && graph[id] && ![4,5,7].includes(graph[id][2])) : [];
  // A character may need attributes, sockets and the optional path. Never treat those as refunds.
  const optional = new Set(monk.chaosInoculation.nodes);
  const outside = extra.filter(id => !optional.has(id) && ![3,6].includes(graph[id][2]));
  const states: Record<string, Paint> = {};
  for (const id of order) states[id] = "later";
  for (const id of need) states[id] = "stage";
  for (const id of next) states[id] = "next";
  for (const id of extra) states[id] = "other";
  for (const id of outside) states[id] = "refund";
  for (const id of owned) states[id] = "owned";
  states[monk.start] = "owned";
  return { order, target, owned, need, next, outside, extra, states,
    complete: target.length - need.length, positions: new Map(order.map((id, i) => [id, i + 1])) };
}
export type Comparison = ReturnType<typeof compareRoute>;

/** At close range keep a group of consecutive neighbours in frame. A distant branch
 * must not push the next point off the centre or make the five icons unreadably small. */
export function vicinity(nodes: Record<string, TreeNode>, id: string, ids: string[], radius = 1500) {
  const n = nodes[id];
  if (!n) return [id];
  return [id, ...ids.filter(x => nodes[x] && Math.hypot(n[0] - nodes[x][0], n[1] - nodes[x][1]) <= radius)];
}

// Short ES readings of the exact small-passive values in the pinned 1.0.0 export.
// Never substitute a stat when its English source line changes.
const exact: Record<string,string> = {
  "+5 to any Attribute": "+5 a un atributo a elegir",
  "+5 to all Attributes": "+5 a todos los atributos",
  "+8 to Dexterity": "+8 de destreza",
  "+10 to Intelligence": "+10 de inteligencia",
  "6% increased Area of Effect for Attacks": "Área de efecto de los ataques aumentada un 6 %",
  "6% increased Attack Area Damage": "Daño de área de ataques aumentado un 6 %",
  "4% increased Area of Effect for Attacks": "Área de efecto de los ataques aumentada un 4 %",
  "10% increased Attack Damage": "Daño de ataque aumentado un 10 %",
  "3% increased Attack Speed": "Velocidad de ataque aumentada un 3 %",
  "12% increased Cold Damage": "Daño de hielo aumentado un 12 %",
  "Damage Penetrates 6% Cold Resistance": "El daño penetra un 6 % de resistencia al hielo",
  "15% increased Critical Damage Bonus": "Bonificación de daño crítico aumentada un 15 %",
  "20% increased Critical Damage Bonus if you've consumed a Power Charge in the past 8 seconds": "Bonificación de daño crítico aumentada un 20 % si has consumido una carga de poder en los últimos 8 s",
  "Gain Deflection Rating equal to 5% of Evasion Rating": "Ganas desvío equivalente al 5 % de la evasión",
  "4% faster start of Energy Shield Recharge": "La recarga del escudo de energía empieza un 4 % más rápido",
  "15% increased Evasion Rating": "Evasión aumentada un 15 %",
  "20% increased Evasion Rating if you have Hit an Enemy Recently": "Evasión aumentada un 20 % si has golpeado a un enemigo recientemente",
  "12% increased Evasion Rating": "Evasión aumentada un 12 %",
  "12% increased maximum Energy Shield": "Escudo de energía máximo aumentado un 12 %",
  "15% increased Freeze Buildup": "Acumulación de congelamiento aumentada un 15 %",
  "8% increased Mana Cost Efficiency": "Eficiencia del coste de maná aumentada un 8 %",
  "12% increased Physical Damage": "Daño físico aumentado un 12 %",
  "20% increased Power Charge Duration": "Duración de las cargas de poder aumentada un 20 %",
  "3% increased Attack Speed with Quarterstaves": "Velocidad de ataque con bastones aumentada un 3 %",
  "20% increased Knockback Distance": "Distancia de empuje aumentada un 20 %",
  "20% increased Stun Buildup with Quarterstaves": "Acumulación de aturdimiento con bastones aumentada un 20 %",
  "3% increased Skill Speed": "Velocidad de habilidades aumentada un 3 %",
  "4% increased Attack Speed": "Velocidad de ataque aumentada un 4 %",
  "15% increased maximum Energy Shield": "Escudo de energía máximo aumentado un 15 %",
  "8% increased Area of Effect": "Área de efecto aumentada un 8 %",
  "10% chance when you gain a Power Charge to gain an additional Power Charge": "10 % de probabilidad de ganar una carga de poder adicional al obtener una",
  "20% increased Immobilisation Buildup": "Acumulación de inmovilización aumentada un 20 %",
  "Grants Skill: Hollow Form": "Otorga Forma hueca (Hollow Form)",
  "When you gain Combo, gain an additional Combo": "Ganas un punto adicional de combo al obtener combo",
  "-0.2 seconds to current Energy Shield Recharge delay per Combo expended when using Skills": "Por cada punto de combo gastado al usar habilidades, se restan 0,2 s a la demora actual de recarga del escudo",
  "Skills can build and retain Combo regardless of Weapon Set": "Las habilidades acumulan y mantienen el combo en cualquier juego de armas",
  "Gain Combo from all Attack Hits": "Ganas combo con todos los impactos de ataque",
  "20% increased Spell Damage": "Daño de hechizos aumentado un 20 %",
};
export function readStats(stats: string[]) {
  return stats.map(line => Object.hasOwn(exact,line) ? exact[line] : line).join(" · ");
}
