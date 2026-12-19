import { PURCHASES, type Purchase, type Variant } from "../../monkEndgame";
import type { Outfit } from "./loadout";

type Lane = readonly [title: string, reason: string, variant?: string];
export const tiers = ["Económica", "Media", "Final"];
// Presentation only. Exact thresholds and queries are the existing ones from PURCHASES.
// Empty variant = manual comparison in the game. Never fabricate a price or a filter.
const options: Record<string, readonly Lane[]> = {
  "Weapon 1": [
    ["300 pDPS · 18 % de crítico", "Prueba el daño por impacto con la menor inversión.", "staff-300"],
    ["380 pDPS · 20 % de crítico", "Compara el crítico mostrado en el arma y la frecuencia de los cristales.", "staff-380"],
    ["Niveles de ataque o velocidad", "Parte del bastón objetivo. Comprueba el modificador a mano y repite la prueba de jefe."],
  ],
  "Amulet": [
    ["Versión normal", "Ya concede Cénit de medianoche (Midnight Zenith). Comprueba el espíritu.", "petals-any"],
    ["45 % de crítico o más", "Busca una tirada alta antes de pagar por un implícito.", "petals-45"],
    ["+1 o +2 a hielo", "Desde el nivel 65, compara el implícito y el crítico de ambas piezas.", "petals-cold-2"],
  ],
  "Gloves": [
    ["8 % de velocidad · 40 % de resistencias", "Revisa las tiradas transformadas dentro del juego.", "gloves-8-40"],
    ["10 % de velocidad · 60 % de resistencias", "Prioriza las resistencias que aún falten.", "gloves-10-60"],
    ["Daño añadido o crítico", "El anuncio no muestra la transformación. Comprueba el resultado en tu ficha."],
  ],
  "Body Armour": [
    ["Conserva el torso si te protege", "Compara vida, evasión y escudo antes de cambiarlo."],
    ["50 % de resistencias · 50 de vida", "Ordena por evasión y comprueba el escudo de la pieza.", "chest-res"],
    ["Evasión y escudo altos", "Prueba la defensa sin efectos temporales antes de pasar a Inoculación al caos (Chaos Inoculation)."],
  ],
  "Boots": [
    ["Mantén el movimiento", "Usa las botas más rápidas que ya cubran tus atributos."],
    ["25 % de movimiento", "Suma al menos un 40 % de resistencias.", "boots-25"],
    ["30 % de movimiento", "Compara el movimiento sin perder resistencias.", "boots-30"],
  ],
  "Ring 1": [
    ["Reutiliza tus dos anillos", "Mira cuánto aporta cada uno a tus resistencias antes de sustituirlo."],
    ["60 % de resistencias", "Cubre primero el elemento que más te falte.", "ring-60"],
    ["60 % elemental · 15 % de caos", "Busca caos si mantienes la defensa híbrida.", "ring-60-chaos"],
  ],
  "Helmet": [
    ["Aprovecha tu casco", "Verifica los requisitos al quitarlo."],
    ["Evasión y escudo", "Compara las dos defensas de la ficha."],
    ["Defensas y resistencias", "Ajusta los huecos que aún falten tras cambiar torso y botas."],
  ],
  "Belt": [
    ["Conserva la recuperación de maná", "Comprueba el coste de la rotación antes de sustituir el cinturón."],
    ["Atributos y resistencias", "Revisa los requisitos de gemas y bastón."],
    ["Ajuste de resistencias", "Completa lo que siga faltando tras revisar los anillos."],
  ],
};
export function alternatives(slot: Outfit[number]) {
  return options[slot.key].map(([title, reason, id], index) => {
    const purchase = id ? PURCHASES.find(p => p.variants.some(v => v.id === id)) : undefined;
    const variant = purchase?.variants.find(v => v.id === id);
    return { title, reason, tier: tiers[index], purchase, variant };
  });
}
export function tierForVariant(v: Variant) {
  const match = Object.values(options).map(group => group.findIndex(([, , id]) => id === v.id)).find(i => i >= 0);
  return match == null ? null : tiers[match];
}
export function buyImage(p: Purchase) {
  return p.id === "jewels" ? "Diamond" : p.en;
}
