// Community campaign estimate, not an official 1.0 XP formula.
// https://urgametips.com/poe-2-leveling-xp-penalty/
const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= 65;

export function campaignXp(level: number, area: number) {
  if (!valid(level) || !valid(area)) return null;
  const margin = 3 + Math.floor(level / 16);
  const excess = Math.max(0, Math.abs(area - level) - margin);
  const ratio = ((level + 5) / (level + 5 + excess ** 2.5)) ** 1.3;
  return {
    low: Math.max(1, level - margin), high: Math.min(65, level + margin),
    ratio, excess, direction: excess === 0 ? "ok" : area > level ? "high" : "low",
  };
}

export function combatArea(code: string | undefined) {
  return !!code && /^G[1-6]_\d/.test(code) && !/town|hideout|airlock|hub/i.test(code);
}
