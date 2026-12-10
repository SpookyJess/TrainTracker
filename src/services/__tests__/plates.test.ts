import { DEFAULT_APP_SETTINGS, type AppSettings } from '../settings';
import { platesForSet, usesStandardBar } from '../plates';
import * as plates from '../plates';

const BARBELL = { equipment: 'barbell' };
const KG: AppSettings = { ...DEFAULT_APP_SETTINGS };
const LB: AppSettings = { ...DEFAULT_APP_SETTINGS, unit: 'lb' };

describe('platesForSet', () => {
  it('kg user: plates per side in kg', () => {
    expect(platesForSet(82.5, KG, BARBELL)).toEqual({
      unit: 'kg',
      barWeight: 20,
      plates: [25, 5, 1.25],
      groups: [
        { plate: 25, count: 1 },
        { plate: 5, count: 1 },
        { plate: 1.25, count: 1 },
      ],
      achievedTotal: 82.5,
      achievedTotalKg: 82.5,
      shortfall: 0,
      exact: true,
      belowBar: false,
    });
  });

  it("uses the user's kg plates and bar", () => {
    const gym = { ...KG, platesKg: [20, 10, 5, 2.5, 1.25], barWeightKg: 15 };
    expect(platesForSet(77.5, gym, BARBELL)).toMatchObject({
      barWeight: 15,
      plates: [20, 10, 1.25],
      exact: true,
    });
  });

  it('lb user: converts the kg weight and uses the lb plates and bar', () => {
    const kg225lb = 225 * 0.45359237;
    const r = platesForSet(kg225lb, LB, BARBELL);
    expect(r).toMatchObject({
      unit: 'lb',
      barWeight: 45,
      plates: [45, 45],
      achievedTotal: 225,
      exact: true,
    });
    expect(r?.achievedTotalKg).toBeCloseTo(kg225lb, 9);
    // The kg choices are ignored for an lb user, and vice versa.
    const gym = { ...LB, platesLb: [25, 10], barWeightLb: 35, platesKg: [] };
    expect(platesForSet(kg225lb, gym, BARBELL)).toMatchObject({
      barWeight: 35,
      plates: [25, 25, 25, 10, 10],
    });
  });

  it('reports a shortfall when the weight is not reachable', () => {
    const r = platesForSet(83, { ...KG, platesKg: [20, 10, 5] }, BARBELL);
    expect(r).toMatchObject({ plates: [20, 10], achievedTotal: 80, shortfall: 3, exact: false });
  });

  it('below the bar: an empty load with the flag', () => {
    expect(platesForSet(10, KG, BARBELL)).toMatchObject({ plates: [], belowBar: true });
  });

  it('null when the exercise does not use a standard bar', () => {
    for (const equipment of ['machine', 'ez_bar', 'dumbbell', 'cable', null]) {
      expect(platesForSet(60, KG, { equipment })).toBeNull();
    }
  });

  it('null when there is no weight, or it is not usable', () => {
    expect(platesForSet(null, KG, BARBELL)).toBeNull();
    expect(platesForSet(0, KG, BARBELL)).toBeNull();
    expect(platesForSet(Number.NaN, KG, BARBELL)).toBeNull();
    expect(platesForSet(1e9, KG, BARBELL)).toBeNull();
  });

  it('re-exports the barbell check and constants for the UI', () => {
    expect(usesStandardBar(BARBELL)).toBe(true);
    expect(plates.STANDARD_PLATES_KG).toEqual([25, 20, 15, 10, 5, 2.5, 1.25]);
    expect(plates.STANDARD_PLATES_LB).toEqual([45, 35, 25, 10, 5, 2.5]);
    expect(plates.calculatePlates).toBeDefined();
  });
});
