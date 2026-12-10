import { bestSet, isBetterSet } from '../records';
import type { LoggedSet } from '../types';

function set(overrides: Partial<LoggedSet> = {}): LoggedSet {
  return {
    kind: 'normal',
    parentSetId: null,
    weightKg: null,
    reps: null,
    durationS: null,
    distanceM: null,
    completed: true,
    ...overrides,
  };
}

describe('bestSet', () => {
  it('returns null when there is no valid set', () => {
    expect(bestSet('weight_reps', [])).toBeNull();
    expect(
      bestSet('weight_reps', [
        set({ weightKg: 100, reps: 5, completed: false }),
        set({ kind: 'warmup', weightKg: 100, reps: 5 }),
        set({ weightKg: null, reps: 5 }),
        set({ weightKg: 0, reps: 5 }),
        set({ weightKg: 60, reps: 0 }),
      ]),
    ).toBeNull();
  });

  it('weight_reps: the heaviest set wins; ties go to more reps', () => {
    const a = set({ weightKg: 80, reps: 8 });
    const b = set({ weightKg: 85, reps: 4 });
    const c = set({ weightKg: 85, reps: 6 });
    expect(bestSet('weight_reps', [a, b, c])).toBe(c);
    expect(bestSet('weight_reps', [c, b, a])).toBe(c);
  });

  it('ignores warmups, uncompleted sets and drop sub-sets', () => {
    const main = set({ weightKg: 60, reps: 8 });
    expect(
      bestSet('weight_reps', [
        set({ kind: 'warmup', weightKg: 100, reps: 10 }),
        set({ weightKg: 100, reps: 10, completed: false }),
        main,
        set({ kind: 'drop', parentSetId: 1, weightKg: 90, reps: 10 }),
      ]),
    ).toBe(main);
  });

  it('keeps the first of two identical sets', () => {
    const first = set({ weightKg: 80, reps: 8 });
    const second = set({ weightKg: 80, reps: 8 });
    expect(bestSet('weight_reps', [first, second])).toBe(first);
  });

  it('bodyweight: most reps wins; ties go to more ballast (none counts as 0)', () => {
    const plain = set({ weightKg: null, reps: 12 });
    const zero = set({ weightKg: 0, reps: 10 });
    const ballast = set({ weightKg: 10, reps: 12 });
    expect(bestSet('bodyweight', [plain, zero, ballast])).toBe(ballast);
    expect(bestSet('bodyweight', [zero, plain])).toBe(plain);
    expect(bestSet('bodyweight', [set({ weightKg: 20, reps: 0 })])).toBeNull();
  });

  it('time: longest duration; cardio: longest distance', () => {
    const short = set({ durationS: 30 });
    const long = set({ durationS: 60 });
    expect(bestSet('time', [short, long, set({ durationS: 0 })])).toBe(long);
    const near = set({ distanceM: 3000, durationS: 900 });
    const far = set({ distanceM: 5000, durationS: 1800 });
    expect(bestSet('cardio', [near, far, set({ distanceM: null, durationS: 4000 })])).toBe(far);
    expect(bestSet('cardio', [set({ durationS: 600 })])).toBeNull();
  });
});

describe('isBetterSet', () => {
  it('is strict: an equal set is not better', () => {
    const a = set({ weightKg: 80, reps: 8 });
    expect(isBetterSet('weight_reps', a, set({ weightKg: 80, reps: 8 }))).toBe(false);
    expect(isBetterSet('weight_reps', set({ weightKg: 80, reps: 9 }), a)).toBe(true);
    expect(isBetterSet('weight_reps', set({ weightKg: 82.5, reps: 1 }), a)).toBe(true);
    expect(isBetterSet('bodyweight', set({ reps: 10, weightKg: 5 }), set({ reps: 10 }))).toBe(true);
    expect(isBetterSet('time', set({ durationS: 61 }), set({ durationS: 60 }))).toBe(true);
    expect(isBetterSet('cardio', set({ distanceM: 100 }), set({ distanceM: 100 }))).toBe(false);
  });
});
