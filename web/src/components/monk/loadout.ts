import { MONK_GEMS, MONK_SKILLS, type MonkGear } from "../../monk";
import { activeSupports, GEAR_SLOTS, SKILL_SETUPS, SUPPORTS, type SkillSetup } from "../../monkEndgame";
import { slotItem, type Journey } from "./journey";

export type Setup = SkillSetup & { level: number };
const campaign: Setup[] = [
  ...MONK_GEMS.map((gem, i): Setup => ({
    ...gem, id: ["freeze", "rounds", "ice"][i], kind: i === 2 ? "spirit" : "button",
    supports: gem.links.map(link => link.slice(0, -1).split(" (")[1]),
    note: [
      "Dispara en movimiento hasta congelar. Guarda la otra munición para rematar al objetivo.",
      "Cambia a estas saetas cuando el objetivo esté congelado. Concentración elemental (Elemental Focus) impide congelar con la habilidad asistida.",
      MONK_SKILLS[0].note,
    ][i],
  })),
  { ...MONK_SKILLS[1], kind: "button", role: "Antes de congelar al jefe", id: "mark", supports: [] },
];
const maps: Setup[] = SKILL_SETUPS.map(g => ({ ...g, level: g.id === "palm" ? 41 : 55 }));
const campaignSupports = Object.fromEntries(MONK_GEMS.flatMap(gem => gem.links.map(link => {
  const [es, en] = link.slice(0, -1).split(" (");
  return [en, { es, en }];
})));
export function setups(palm: boolean, boss: boolean, level: number) {
  const selected = palm ? maps : campaign;
  return selected.map(g => ({
    ...g, links: activeSupports(g, boss, level).map(en => SUPPORTS[en] ?? campaignSupports[en]),
  }));
}

export type SlotSpec = {
  key: string; label: string; group: string; campaign: string[]; image: string; goal: string; en: string;
  buy?: string;
};
export const slots: SlotSpec[] = [
  { key: "Weapon 1", label: "Arma", group: "weapon", campaign: ["Makeshift Crossbow", "Rampart Raptor"],
    image: "Sinister Quarterstaff", goal: "Bastón siniestro", en: "Sinister Quarterstaff", buy: "staff" },
  { key: "Helmet", label: "Casco", group: "boots", campaign: ["Greymake", "Thrillsteel"],
    image: "Helmet", goal: "Casco de evasión y escudo", en: "Helmet" },
  { key: "Body Armour", label: "Torso", group: "chest", campaign: ["The Wanderer"],
    image: "Body Armour", goal: "Torso de evasión y escudo", en: "Body Armour", buy: "chest" },
  { key: "Amulet", label: "Amuleto", group: "amulet", campaign: ["Surefooted Sigil"],
    image: "Eventide Petals", goal: "Pétalos del anochecer", en: "Eventide Petals", buy: "petals" },
  { key: "Gloves", label: "Guantes", group: "gloves", campaign: ["Painter's Servant"],
    image: "Fists of Stone", goal: "Guantes para Camino de la piedra", en: "Way of the Stonefist", buy: "gloves" },
  { key: "Ring 1", label: "Anillos", group: "rings", campaign: ["Blackheart"],
    image: "Ring", goal: "Anillos con resistencias", en: "Ring", buy: "ring" },
  { key: "Belt", label: "Cinturón", group: "rings", campaign: ["Midnight Braid"],
    image: "Belt", goal: "Cinturón con resistencias", en: "Belt" },
  { key: "Boots", label: "Botas", group: "boots", campaign: ["Seven-League Step"],
    image: "Boots", goal: "Botas de movimiento", en: "Boots", buy: "boots" },
];

export function outfit(build: Journey, palm: boolean) {
  return slots.map(slot => {
    const { level, monk, sheet, progress, mark } = build;
    const piece: MonkGear | undefined = palm ? undefined : slotItem(slot.campaign, level);
    const group = GEAR_SLOTS.find(g => g.id === slot.group)!;
    const actual = slot.key === "Ring 1"
      ? [sheet?.items["Ring 1"], sheet?.items["Ring 2"]].filter(Boolean).join(" · ") : sheet?.items[slot.key];
    return { ...slot, actual, groupData: group, piece, name: palm ? slot.goal : piece?.es ?? "Sin pieza obligatoria",
      english: palm ? slot.en : piece?.en, icon: palm ? slot.image : piece?.en,
      marked: palm ? progress.gear.includes(group.id) : !!piece && monk.owned.includes(piece.key),
      toggle: palm ? () => mark("gear", group.id) : piece ? () => monk.toggle(piece.key) : undefined,
    };
  });
}
export type Outfit = ReturnType<typeof outfit>;
