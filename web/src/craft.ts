/** Crafting maths for the Comercio calculator. Everything the player types stays in the browser.
 * Amounts in divines, chance in percent. It is an expectation over many attempts, never a promise. */
export type CraftInput = {
  base: number;          // price of one base item
  perTry: number;        // materials spent on each attempt
  chance: number;        // success per attempt, %
  sale: number;          // expected sale price of a success
  discount: number;      // % below that price to sell quickly
  salvage: number;       // what a failed item still sells for (only when a failure ruins the base)
  consumesBase: boolean; // a failure leaves the base unusable: each attempt needs a new one
  goldPerTry: number;
  goldPerBase: number;
  minutesPerTry: number;
  budget: number;
};

export type CraftResult =
  | { ok: false; missing: string[] }
  | {
    ok: true;
    tries: number; bases: number; attemptCost: number; costPerSuccess: number; failCost: number;
    netSale: number; net: number; margin: number | null;
    breakEvenSale: number; breakEvenChance: number | null;
    gold: number; perGold: number | null; perHour: number | null;
    budgetTries: number | null; chanceInBudget: number | null; loseAll: number | null;
    tries90: number; cost90: number;
  };

const clean = (n: number) => Number.isFinite(n) && n > 0 ? n : 0;

export function craftPlan(raw: CraftInput): CraftResult {
  const i = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === "number" ? clean(v) : v])) as CraftInput;
  const missing: string[] = [];
  if (!(i.chance > 0 && i.chance <= 100)) missing.push("la probabilidad de éxito (entre 0 y 100 %)");
  if (!(i.sale > 0)) missing.push("el precio de venta del objeto terminado");
  if (!(i.base + i.perTry > 0)) missing.push("algún coste (base o materiales)");
  if (i.discount >= 100) missing.push("una rebaja de venta menor del 100 %");
  if (missing.length) return { ok: false, missing };

  const p = i.chance / 100;
  const tries = 1 / p;
  const netSale = i.sale * (1 - i.discount / 100);
  const ruin = i.consumesBase;
  const salvage = ruin ? Math.min(i.salvage, i.base + i.perTry) : 0;
  const attemptCost = ruin ? i.base + i.perTry : i.perTry;
  // Ruined base: every attempt buys a base; failures give back their salvage.
  // Kept base: one base, attempts repeat on it until one succeeds.
  const costPerSuccess = ruin ? (i.base + i.perTry) * tries - salvage * (tries - 1) : i.base + i.perTry * tries;
  const failCost = ruin ? (i.base + i.perTry - salvage) * (tries - 1) : i.perTry * (tries - 1);
  const net = netSale - costPerSuccess;
  const gold = ruin ? (i.goldPerBase + i.goldPerTry) * tries : i.goldPerBase + i.goldPerTry * tries;

  let breakEvenChance: number | null = null;
  if (ruin && netSale > salvage) breakEvenChance = (i.base + i.perTry - salvage) / (netSale - salvage) * 100;
  if (!ruin && netSale > i.base) breakEvenChance = i.perTry > 0 ? i.perTry / (netSale - i.base) * 100 : 0;
  if (breakEvenChance != null && breakEvenChance > 100) breakEvenChance = null;

  const budgetLeft = ruin ? i.budget : i.budget - i.base;
  const budgetTries = i.budget > 0 && attemptCost > 0 ? Math.max(0, Math.floor(budgetLeft / attemptCost + 1e-9)) : null;
  const loseAll = budgetTries != null ? Math.pow(1 - p, budgetTries) : null;
  const tries90 = p >= 1 ? 1 : Math.ceil(Math.log(0.1) / Math.log1p(-p) - 1e-9);
  const cost90 = ruin ? tries90 * (i.base + i.perTry) : i.base + tries90 * i.perTry;
  const minutes = i.minutesPerTry * tries;

  return {
    ok: true, tries, bases: ruin ? tries : 1, attemptCost, costPerSuccess, failCost, netSale, net,
    margin: costPerSuccess > 0 ? net / costPerSuccess * 100 : null,
    breakEvenSale: costPerSuccess / (1 - i.discount / 100),
    breakEvenChance,
    gold, perGold: gold > 0 ? net * 10000 / gold : null, perHour: minutes > 0 ? net * 60 / minutes : null,
    budgetTries, chanceInBudget: loseAll != null ? 1 - loseAll : null, loseAll,
    tries90, cost90,
  };
}

export const emptyCraft: CraftInput = {
  base: 0, perTry: 0, chance: 0, sale: 0, discount: 10, salvage: 0, consumesBase: true,
  goldPerTry: 0, goldPerBase: 0, minutesPerTry: 0, budget: 0,
};
