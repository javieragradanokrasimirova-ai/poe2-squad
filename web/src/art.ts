/// <reference types="vite/client" />
// Same public artwork as the project's PoE2DB cards and market feed, also available offline.
const assets = import.meta.glob<string>("./art/icons/*.webp", { eager: true, import: "default", query: "?url" });
const extra = (name: string) => assets["./art/icons/" + name + ".webp"];
const existing = new Set([
  "Blackheart", "Close Combat II", "Concentrated Area", "Elemental Armament II", "Elemental Focus",
  "Eventide Petals", "Fragmentation Rounds", "Freeze", "Freezing Mark", "Greater Jeweller's Orb", "Greymake",
  "Herald of Ice", "Ice Bite II", "Magnified Area II", "Makeshift Crossbow", "Midnight Braid", "Painter's Servant",
  "Permafrost Bolts", "Rampart Raptor", "Rapid Attacks II", "Ricochet II", "Seven-League Step", "Shattering Palm",
  "Surefooted Sigil", "Tempest Bell", "The Wanderer", "Thrillsteel", "Uncut Skill Gem", "Uncut Spirit Gem", "Uncut Support Gem",
]);
const equipment: Record<string, string> = {
  "Prolonged Duration II": "prolonged-duration-ii", "Perfect Jeweller's Orb": "perfect-jewellers-orb",
  "Helmet": "helmet", "Gloves": "gloves", "Body Armour": "body", "Belt": "belt", "Boots": "boots",
  "Amulet": "amulet", "Ring": "ring", "Jewel": "sapphire", "Iron Rune": "iron-rune",
  "Chaos Orb": "chaos", "Divine Orb": "divine", "Exalted Orb": "exalted",
};
export function art(name: string) {
  if (existing.has(name)) return "./monk/" + name.replaceAll("'", "").replaceAll(" ", "_") + ".webp";
  if (Object.hasOwn(equipment, name)) return "./icons/" + equipment[name] + ".webp";
  return extra(name.toLowerCase().replaceAll("'", "").replace(/[^a-z0-9]+/g, "-"));
}
export function priceArt(id: string) {
  return id === "greater-jewellers-orb" ? art("Greater Jeweller's Orb") : extra("price-" + id);
}

/** GGG ships a temporary class glyph. Use the existing project crest at starts.
 * The separate ascendancy graph contains names and geometry, but no sprite offsets. */
export function nodeArt(kind: number, name: string, ascendancy = false) {
  if (kind === 5 || kind === 7) return "./sigil.svg";
  if (ascendancy) return art(kind === 0 ? "Martial Artist Node" : name);
  if (name === "Raw Power") return art(name);
  return undefined;
}
