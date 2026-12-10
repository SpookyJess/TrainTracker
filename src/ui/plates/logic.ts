// Pure helpers for the plate diagram under the workout steppers: each plate's color, the legend
// and the texts. No React here, so it is unit tested.
import type { MovementFamily } from '../../domain/families';
import type { WeightUnit } from '../../domain/types';
import type { SetPlates } from '../../services/plates';
import { formatDecimal, listText } from '../format';
import { t } from '../strings';

/** A plate's paint: a family plate color, white (5 kg / 10 lb) or chrome (smaller change). */
export type PlateColor = MovementFamily | 'white' | 'chrome';

/** Smallest size of each color, heaviest first (competition colors; lb by their kg match). */
const COLOR_FLOORS: Record<WeightUnit, [number, PlateColor][]> = {
  kg: [
    [25, 'push'],
    [20, 'pull'],
    [15, 'legs'],
    [10, 'core'],
    [5, 'white'],
  ],
  lb: [
    [55, 'push'],
    [45, 'pull'],
    [35, 'legs'],
    [25, 'core'],
    [10, 'white'],
  ],
};

/** Plate sizes offered in Perfil, per unit, largest first. */
export const PLATE_CHOICES: Record<WeightUnit, readonly number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5],
  lb: [55, 45, 35, 25, 10, 5, 2.5],
};

/**
 * Color of a plate by its weight: 25 kg / 55 lb red, 20 / 45 blue, 15 / 35 yellow, 10 / 25
 * green, 5 / 10 white, anything smaller chrome. Odd sizes take the color of the next smaller
 * standard plate (12,5 kg is green).
 */
export function plateColor(plate: number, unit: WeightUnit): PlateColor {
  for (const [floor, color] of COLOR_FLOORS[unit]) {
    if (plate >= floor) return color;
  }
  return 'chrome';
}

export interface LegendItem {
  plate: number;
  /** "25", or "2 × 25" for two of a kind. */
  label: string;
  color: PlateColor;
}

/** One legend entry per plate size on each side, largest first. */
export function plateLegend(load: SetPlates): LegendItem[] {
  return load.groups.map(({ plate, count }) => {
    const n = formatDecimal(plate);
    return {
      plate,
      label: count > 1 ? `${count} × ${n}` : n,
      color: plateColor(plate, load.unit),
    };
  });
}

/** "Por lado, con barra de 20". */
export function plateCaption(load: SetPlates): string {
  return t('plates.caption', { bar: formatDecimal(load.barWeight) });
}

function withUnit(n: string, unit: WeightUnit): string {
  return t(unit === 'lb' ? 'unit.lb' : 'unit.kg', { n });
}

/**
 * "Solo la barra" when the weight is under (or exactly) the bar; "Con tus discos: 80 kg
 * (faltan 2,5)" when the plates cannot make it exactly; null when they can.
 */
export function plateNote(load: SetPlates): string | null {
  if (load.belowBar) return t('plates.barOnly');
  if (!load.exact) {
    return t('plates.short', {
      total: withUnit(formatDecimal(load.achievedTotal), load.unit),
      missing: formatDecimal(load.shortfall),
    });
  }
  return load.groups.length === 0 ? t('plates.barOnly') : null;
}

/** The whole load in one sentence, for the diagram's accessibility label. */
export function plateA11yLabel(load: SetPlates): string {
  const bar = withUnit(formatDecimal(load.barWeight), load.unit);
  if (load.belowBar || load.groups.length === 0) {
    const barOnly = t('plates.a11yBarOnly', { bar });
    return load.exact || load.belowBar ? barOnly : `${barOnly}. ${plateNote(load)}`;
  }
  const plates = listText(
    load.groups.map(({ plate, count }) =>
      count > 1
        ? t('plates.count', { n: count, plate: formatDecimal(plate) })
        : formatDecimal(plate),
    ),
  );
  const text = t('plates.a11y', { plates: withUnit(plates, load.unit), bar });
  const note = plateNote(load);
  return note ? `${text}. ${note}` : text;
}
