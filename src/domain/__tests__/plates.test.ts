import {
  DEFAULT_BAR_KG,
  DEFAULT_BAR_LB,
  STANDARD_PLATES_KG,
  STANDARD_PLATES_LB,
  calculatePlates,
  usesStandardBar,
} from '../plates';

const NO_25 = [20, 15, 10, 5, 2.5, 1.25];

describe('plate constants', () => {
  it('exports the standard sets and default bars', () => {
    expect(STANDARD_PLATES_KG).toEqual([25, 20, 15, 10, 5, 2.5, 1.25]);
    expect(STANDARD_PLATES_LB).toEqual([45, 35, 25, 10, 5, 2.5]);
    expect(DEFAULT_BAR_KG).toBe(20);
    expect(DEFAULT_BAR_LB).toBe(45);
  });
});

describe('calculatePlates', () => {
  it('82.5 kg on a 20 kg bar with standard plates: 25 + 5 + 1.25 per side', () => {
    expect(calculatePlates(82.5, 20, STANDARD_PLATES_KG)).toEqual({
      plates: [25, 5, 1.25],
      groups: [
        { plate: 25, count: 1 },
        { plate: 5, count: 1 },
        { plate: 1.25, count: 1 },
      ],
      achievedTotal: 82.5,
      shortfall: 0,
      exact: true,
      belowBar: false,
    });
  });

  it('the same with no 25s: 20 + 10 + 1.25 per side', () => {
    const r = calculatePlates(82.5, 20, NO_25);
    expect(r.plates).toEqual([20, 10, 1.25]);
    expect(r.exact).toBe(true);
    expect(r.achievedTotal).toBe(82.5);
  });

  it('225 lb on a 45 lb bar with lb plates: 45 + 45 per side', () => {
    const r = calculatePlates(225, 45, STANDARD_PLATES_LB);
    expect(r.plates).toEqual([45, 45]);
    expect(r.groups).toEqual([{ plate: 45, count: 2 }]);
    expect(r.exact).toBe(true);
    expect(r.achievedTotal).toBe(225);
  });

  it('beats greedy: plates 20, 15, 10 with 35 per side gives 20 + 15', () => {
    // Greedy takes 20, then 10, and is left 5 short.
    const r = calculatePlates(20 + 70, 20, [20, 15, 10]);
    expect(r.plates).toEqual([20, 15]);
    expect(r.exact).toBe(true);
  });

  it('beats greedy where greedy is exact but uses more plates', () => {
    // 30 per side with 25, 15, 5: greedy 25 + 5 = 2 plates; 15 + 15 also 2 -> larger first wins.
    expect(calculatePlates(80, 20, [25, 15, 5]).plates).toEqual([25, 5]);
    // 30 per side with 25, 15, 1.25: greedy cannot reach it (25 + 4 x 1.25 = 6 plates); 15 + 15.
    expect(calculatePlates(80, 20, [25, 15, 1.25]).plates).toEqual([15, 15]);
  });

  it('ties on plate count go to larger plates first', () => {
    // 40 per side with 25, 20, 15: 25 + 15 and 20 + 20 are both 2 plates; 25 + 15 starts larger.
    expect(calculatePlates(100, 20, [25, 20, 15]).plates).toEqual([25, 15]);
  });

  it('an exact load beats a closer-to-greedy one', () => {
    // 45 per side with 25, 15: greedy reaches only 25 + 15 = 40; 15 x 3 is exact.
    expect(calculatePlates(110, 20, [25, 15]).plates).toEqual([15, 15, 15]);
  });

  it('accepts the plates in any order and ignores duplicates and non-positive sizes', () => {
    const r = calculatePlates(82.5, 20, [1.25, 5, 25, 5, 0, -10, 2.5]);
    expect(r.plates).toEqual([25, 5, 1.25]);
  });

  it('an unreachable target gives the closest load below it, with the shortfall', () => {
    // 42.5 per side with 20 and 10: the best is 40 per side.
    const r = calculatePlates(105, 20, [20, 10]);
    expect(r.plates).toEqual([20, 20]);
    expect(r.achievedTotal).toBe(100);
    expect(r.shortfall).toBe(5);
    expect(r.exact).toBe(false);
    expect(r.belowBar).toBe(false);
  });

  it('an odd hundredth that cannot split evenly falls short by that much', () => {
    const r = calculatePlates(82.51, 20, STANDARD_PLATES_KG);
    expect(r.plates).toEqual([25, 5, 1.25]);
    expect(r.achievedTotal).toBe(82.5);
    expect(r.shortfall).toBe(0.01);
  });

  it('closest-below picks the fewest plates for that load', () => {
    // 50 per side wanted with 20 and 15: reachable below 50 are 45 (15x3) and 40 (20x2).
    const r = calculatePlates(120, 20, [20, 15]);
    expect(r.plates).toEqual([20, 15, 15]);
    expect(r.achievedTotal).toBe(120);
    const s = calculatePlates(118, 20, [20, 15]);
    expect(s.plates).toEqual([15, 15, 15]);
    expect(s.achievedTotal).toBe(110);
    expect(s.shortfall).toBe(8);
  });

  it('a target below the bar gives an empty load with the flag', () => {
    expect(calculatePlates(15, 20, STANDARD_PLATES_KG)).toEqual({
      plates: [],
      groups: [],
      achievedTotal: 20,
      shortfall: 0,
      exact: false,
      belowBar: true,
    });
  });

  it('the bar alone is an exact empty load', () => {
    const r = calculatePlates(20, 20, STANDARD_PLATES_KG);
    expect(r).toMatchObject({ plates: [], achievedTotal: 20, exact: true, belowBar: false });
  });

  it('no plates available: only the bar', () => {
    const r = calculatePlates(60, 20, []);
    expect(r).toMatchObject({ plates: [], achievedTotal: 20, shortfall: 40, exact: false });
  });

  it('handles 0.5 plates and float noise', () => {
    expect(calculatePlates(21, 20, [0.5]).plates).toEqual([0.5]);
    expect(calculatePlates(0.1 + 0.2 + 20.7, 20, [0.5]).plates).toEqual([0.5]);
    expect(calculatePlates(23.5, 20, [1.25, 0.5]).plates).toEqual([1.25, 0.5]);
  });

  it('works with a target converted from kg to lb (float noise)', () => {
    // 102.0582 kg is 225 lb; the caller converts, leaving noise in the last digits.
    const lb = 102.05828325 / 0.45359237;
    const r = calculatePlates(lb, 45, STANDARD_PLATES_LB);
    expect(r.plates).toEqual([45, 45]);
    expect(r.exact).toBe(true);
  });

  it('heavy loads use many plates and stay exact', () => {
    const r = calculatePlates(320, 20, STANDARD_PLATES_KG);
    expect(r.plates).toEqual([25, 25, 25, 25, 25, 25]);
    expect(r.groups).toEqual([{ plate: 25, count: 6 }]);
  });

  it('rejects non-finite input', () => {
    expect(() => calculatePlates(Number.NaN, 20, STANDARD_PLATES_KG)).toThrow(RangeError);
    expect(() => calculatePlates(100, Infinity, STANDARD_PLATES_KG)).toThrow(RangeError);
  });

  it('rejects absurdly heavy targets instead of building a huge table', () => {
    expect(() => calculatePlates(1e9, 20, STANDARD_PLATES_KG)).toThrow(RangeError);
    expect(calculatePlates(5000, 20, STANDARD_PLATES_KG).exact).toBe(true);
  });
});

describe('usesStandardBar', () => {
  it('is true only for barbell equipment', () => {
    expect(usesStandardBar({ equipment: 'barbell' })).toBe(true);
    for (const equipment of ['machine', 'ez_bar', 'dumbbell', 'cable', 'kettlebell', null]) {
      expect(usesStandardBar({ equipment })).toBe(false);
    }
  });
});
