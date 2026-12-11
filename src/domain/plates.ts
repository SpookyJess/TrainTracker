/** Standard plate sizes in kg, largest first. */
export const STANDARD_PLATES_KG: readonly number[] = [25, 20, 15, 10, 5, 2.5, 1.25];
/** Standard plate sizes in lb, largest first. */
export const STANDARD_PLATES_LB: readonly number[] = [45, 35, 25, 10, 5, 2.5];
/** Default bar weight in kg. */
export const DEFAULT_BAR_KG = 20;
/** Default bar weight in lb. */
export const DEFAULT_BAR_LB = 45;

/** `count` plates of size `plate` on each side. */
export interface PlateGroup {
  plate: number;
  count: number;
}

/** How to load the bar. All weights are in the unit the caller passed in. */
export interface PlateLoad {
  /** Plates on EACH side, largest first, one entry per plate (e.g. [25, 5, 1.25]). */
  plates: number[];
  /** The same plates grouped by size, largest first (e.g. [{ plate: 25, count: 2 }]). */
  groups: PlateGroup[];
  /** Bar plus both sides. Equals the bar when `belowBar`. */
  achievedTotal: number;
  /** Target minus `achievedTotal` (≥ 0); 0 when exact or `belowBar`. */
  shortfall: number;
  /** The target is reached exactly. */
  exact: boolean;
  /** The target is lighter than the bar: nothing to load. */
  belowBar: boolean;
}

/** Hundredths of a unit, rounded: drops float noise (and kg↔lb conversion noise). */
function toCents(value: number): number {
  return Math.round(value * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

/** Largest search table, in gcd steps per side; far beyond any real load. */
const MAX_STEPS = 1_000_000;

function gcd(a: number, b: number): number {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

function group(plates: number[]): PlateGroup[] {
  const groups: PlateGroup[] = [];
  for (const plate of plates) {
    const last = groups[groups.length - 1];
    if (last && last.plate === plate) last.count++;
    else groups.push({ plate, count: 1 });
  }
  return groups;
}

/**
 * The plates to load on each side of the bar for `targetTotal` (bar included). Works in a single
 * unit: the caller passes the target, bar and plates all in kg or all in lb. Each available size
 * is assumed to come in unlimited pairs. Values are handled in whole hundredths.
 *
 * Exact search (dynamic programming, not greedy): the heaviest load not over the target, using
 * the fewest plates; ties go to larger plates first. When the target is below the bar, the load
 * is empty and `belowBar` is set. Throws a RangeError for a non-finite target or bar, or a
 * target absurdly heavy for the plate sizes (over a million of the smallest step per side).
 */
export function calculatePlates(
  targetTotal: number,
  barWeight: number,
  availablePlates: readonly number[],
): PlateLoad {
  if (!Number.isFinite(targetTotal) || !Number.isFinite(barWeight)) {
    throw new RangeError(`Invalid plate target ${targetTotal} or bar ${barWeight}`);
  }
  const target = toCents(targetTotal);
  const bar = toCents(barWeight);
  if (target < bar) {
    return {
      plates: [],
      groups: [],
      achievedTotal: fromCents(bar),
      shortfall: 0,
      exact: false,
      belowBar: true,
    };
  }

  // Distinct sizes in cents, largest first.
  const sizes = [...new Set(availablePlates.filter(Number.isFinite).map(toCents))]
    .filter((c) => c > 0)
    .sort((a, b) => b - a);
  const perSide = Math.floor((target - bar) / 2);

  const chosen: number[] = [];
  if (sizes.length > 0) {
    // Every load is a multiple of the sizes' gcd: index the table in those steps.
    const step = sizes.reduce(gcd);
    const units = sizes.map((s) => s / step);
    const goal = Math.floor(perSide / step);
    if (goal > MAX_STEPS) throw new RangeError(`Plate target too heavy: ${targetTotal}`);
    // fewest[a] = fewest plates summing to a steps (Infinity when unreachable).
    const fewest = new Array<number>(goal + 1).fill(Infinity);
    fewest[0] = 0;
    for (let a = 1; a <= goal; a++) {
      for (const u of units) {
        if (u <= a && fewest[a - u] + 1 < fewest[a]) fewest[a] = fewest[a - u] + 1;
      }
    }
    let best = goal;
    while (fewest[best] === Infinity) best--;
    // Rebuild taking the largest size that keeps the count minimal at each step: this gives the
    // largest-first order among the minimal combinations.
    for (let a = best; a > 0;) {
      const u = units.find((v) => v <= a && fewest[a - v] === fewest[a] - 1)!;
      chosen.push(u * step);
      a -= u;
    }
  }

  const loaded = chosen.reduce((sum, c) => sum + c, 0);
  const achieved = bar + 2 * loaded;
  const plates = chosen.map(fromCents);
  return {
    plates,
    groups: group(plates),
    achievedTotal: fromCents(achieved),
    shortfall: fromCents(target - achieved),
    exact: achieved === target,
    belowBar: false,
  };
}

/** Whether the exercise is loaded on a standard bar (library `equipment` 'barbell'). */
export function usesStandardBar(exercise: { equipment: string | null }): boolean {
  return exercise.equipment === 'barbell';
}
