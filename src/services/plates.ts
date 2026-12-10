import { calculatePlates, usesStandardBar, type PlateLoad } from '../domain/plates';
import type { WeightUnit } from '../domain/types';
import { kgToLb, lbToKg, roundKg } from '../domain/units';
import type { AppSettings } from './settings';

export {
  DEFAULT_BAR_KG,
  DEFAULT_BAR_LB,
  STANDARD_PLATES_KG,
  STANDARD_PLATES_LB,
  calculatePlates,
  usesStandardBar,
  type PlateGroup,
  type PlateLoad,
} from '../domain/plates';

/** The plates for one set, in the display unit. */
export interface SetPlates extends PlateLoad {
  /** Unit of every weight below except `achievedTotalKg`. */
  unit: WeightUnit;
  /** The bar used, in `unit`. */
  barWeight: number;
  /** `achievedTotal` in kg, for storing it as the set's weight. */
  achievedTotalKg: number;
}

/** The settings `platesForSet` reads. */
export type PlateSettings = Pick<
  AppSettings,
  'unit' | 'platesKg' | 'platesLb' | 'barWeightKg' | 'barWeightLb'
>;

/**
 * The plates to load on each side of the bar for a set of `weightKg`, in the user's display
 * unit (the lb plates and bar for an lb user, the kg ones otherwise). Null when the exercise does
 * not use a standard bar (see `usesStandardBar`), when there is no positive weight, or when the
 * weight is absurdly heavy. A weight below the bar gives an empty load with `belowBar` set.
 */
export function platesForSet(
  weightKg: number | null,
  settings: PlateSettings,
  exercise: { equipment: string | null },
): SetPlates | null {
  if (!usesStandardBar(exercise)) return null;
  if (weightKg === null || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  const lb = settings.unit === 'lb';
  const target = lb ? kgToLb(weightKg) : weightKg;
  const barWeight = lb ? settings.barWeightLb : settings.barWeightKg;
  const plates = lb ? settings.platesLb : settings.platesKg;
  let load: PlateLoad;
  try {
    load = calculatePlates(target, barWeight, plates);
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
  return {
    ...load,
    unit: settings.unit,
    barWeight,
    achievedTotalKg: roundKg(lb ? lbToKg(load.achievedTotal) : load.achievedTotal),
  };
}
