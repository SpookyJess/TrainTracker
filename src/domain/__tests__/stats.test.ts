import { exerciseStats, isPersonalRecord, workingSets } from '../stats';
import type { LoggedSet, SessionLog } from '../types';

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

let nextWorkoutId = 1;
function session(date: string, sets: LoggedSet[]): SessionLog {
  return { workoutId: nextWorkoutId++, date, sets };
}

describe('workingSets', () => {
  it('excludes warmup and uncompleted sets, keeps drop sets', () => {
    const normal = set({ weightKg: 80, reps: 8 });
    const drop = set({ kind: 'drop', parentSetId: 1, weightKg: 60, reps: 10 });
    const result = workingSets([
      set({ kind: 'warmup', weightKg: 40, reps: 10 }),
      set({ weightKg: 80, reps: 8, completed: false }),
      normal,
      drop,
    ]);
    expect(result).toEqual([normal, drop]);
  });
});

describe('exerciseStats', () => {
  it('returns all null and empty series for an empty history', () => {
    expect(exerciseStats('weight_reps', [])).toEqual({
      maxWeightKg: null,
      best1RMKg: null,
      maxReps: null,
      bestDurationS: null,
      longestDistanceM: null,
      bestPaceSPerKm: null,
      series: [],
      volumeKg: null,
    });
  });

  it('computes weight_reps stats with a date-sorted series', () => {
    const history = [
      session('2026-02-01T10:00:00Z', [set({ weightKg: 85, reps: 5 })]),
      session('2026-01-01T10:00:00Z', [set({ weightKg: 80, reps: 8 })]),
    ];
    const stats = exerciseStats('weight_reps', history);
    expect(stats.maxWeightKg).toBe(85);
    expect(stats.best1RMKg).toBeCloseTo(101.33, 2);
    expect(stats.maxReps).toBe(8);
    expect(stats.volumeKg).toBe(80 * 8 + 85 * 5);
    expect(stats.bestDurationS).toBeNull();
    expect(stats.series).toHaveLength(2);
    expect(stats.series[0].date).toBe('2026-01-01T10:00:00Z');
    expect(stats.series[0].value).toBeCloseTo(101.33, 2);
    expect(stats.series[1].date).toBe('2026-02-01T10:00:00Z');
    expect(stats.series[1].value).toBeCloseTo(99.17, 2);
  });

  it('ignores a session with only warmup sets', () => {
    const onlyWarmup = [
      session('2026-01-01T10:00:00Z', [
        set({ kind: 'warmup', weightKg: 40, reps: 10 }),
      ]),
    ];
    const stats = exerciseStats('weight_reps', onlyWarmup);
    expect(stats.series).toEqual([]);
    expect(stats.maxWeightKg).toBeNull();
    expect(stats.best1RMKg).toBeNull();
    expect(stats.maxReps).toBeNull();
    expect(stats.volumeKg).toBeNull();

    const mixed = [
      ...onlyWarmup,
      session('2026-01-02T10:00:00Z', [set({ weightKg: 50, reps: 10 })]),
    ];
    expect(exerciseStats('weight_reps', mixed).series).toHaveLength(1);
  });

  it('counts drop sub-sets for volume but not for max weight, 1RM or max reps', () => {
    // Convention: the first set of a drop set is a normal set; only the sub-sets
    // are kind 'drop' and point to it through parentSetId.
    const history = [
      session('2026-01-01T10:00:00Z', [
        set({ kind: 'normal', weightKg: 100, reps: 5 }),
        set({ kind: 'drop', parentSetId: 1, weightKg: 120, reps: 10 }),
        set({ kind: 'drop', parentSetId: 1, weightKg: 60, reps: 12 }),
      ]),
    ];
    const stats = exerciseStats('weight_reps', history);
    expect(stats.volumeKg).toBe(100 * 5 + 120 * 10 + 60 * 12);
    expect(stats.maxWeightKg).toBe(100);
    expect(stats.best1RMKg).toBeCloseTo(100 * (1 + 5 / 30), 2);
    expect(stats.maxReps).toBe(5);
    expect(stats.series.map((p) => p.value)).toEqual([stats.best1RMKg]);
  });

  it('never treats a drop set as a main set, even before it is linked to its parent', () => {
    const history = [
      session('2026-01-01T10:00:00Z', [
        set({ weightKg: 100, reps: 5 }),
        set({ kind: 'drop', parentSetId: null, weightKg: 120, reps: 10 }),
      ]),
    ];
    const stats = exerciseStats('weight_reps', history);
    expect(stats.maxWeightKg).toBe(100);
    expect(stats.maxReps).toBe(5);
    expect(stats.best1RMKg).toBeCloseTo(100 * (1 + 5 / 30), 2);
  });

  it('ignores drop sub-sets for bodyweight max reps and series', () => {
    const history = [
      session('2026-01-01T10:00:00Z', [
        set({ weightKg: 10, reps: 8 }),
        set({ kind: 'drop', parentSetId: 1, weightKg: 0, reps: 15 }),
      ]),
    ];
    const stats = exerciseStats('bodyweight', history);
    expect(stats.maxReps).toBe(8);
    expect(stats.maxWeightKg).toBe(10);
    expect(stats.series.map((p) => p.value)).toEqual([8]);
  });

  it('computes bodyweight stats', () => {
    const history = [
      session('2026-01-01T10:00:00Z', [set({ weightKg: 0, reps: 12 })]),
      session('2026-01-08T10:00:00Z', [
        set({ weightKg: 10, reps: 8 }),
        set({ weightKg: 10, reps: 6 }),
      ]),
    ];
    const stats = exerciseStats('bodyweight', history);
    expect(stats.maxWeightKg).toBe(10);
    expect(stats.maxReps).toBe(12);
    expect(stats.best1RMKg).toBeNull();
    expect(stats.volumeKg).toBeNull();
    expect(stats.series.map((p) => p.value)).toEqual([12, 8]);
  });

  it('computes time stats', () => {
    const history = [
      session('2026-01-01T10:00:00Z', [set({ durationS: 30 })]),
      session('2026-01-02T10:00:00Z', [set({ durationS: 45 })]),
    ];
    const stats = exerciseStats('time', history);
    expect(stats.bestDurationS).toBe(45);
    expect(stats.best1RMKg).toBeNull();
    expect(stats.series.map((p) => p.value)).toEqual([30, 45]);
  });

  it('computes cardio stats including pace', () => {
    const history = [
      session('2026-01-01T10:00:00Z', [
        set({ distanceM: 5000, durationS: 1500 }),
        set({ distanceM: 1000, durationS: null }),
      ]),
    ];
    const stats = exerciseStats('cardio', history);
    expect(stats.longestDistanceM).toBe(5000);
    expect(stats.bestPaceSPerKm).toBe(300);
    expect(stats.series.map((p) => p.value)).toEqual([5000]);
  });

  it('has null pace when no set has both duration and distance', () => {
    const history = [session('2026-01-01T10:00:00Z', [set({ distanceM: 1000 })])];
    expect(exerciseStats('cardio', history).bestPaceSPerKm).toBeNull();
  });
});

describe('isPersonalRecord', () => {
  const history = [
    session('2026-01-01T10:00:00Z', [set({ weightKg: 80, reps: 8 })]),
  ];

  it('is true when the candidate beats the best previous 1RM', () => {
    expect(
      isPersonalRecord('weight_reps', history, set({ weightKg: 90, reps: 5 })),
    ).toBe(true);
  });

  it('is false when the candidate does not beat it', () => {
    expect(
      isPersonalRecord('weight_reps', history, set({ weightKg: 80, reps: 5 })),
    ).toBe(false);
    expect(
      isPersonalRecord('weight_reps', history, set({ weightKg: 80, reps: 8 })),
    ).toBe(false);
  });

  it('is true for a valid candidate with an empty history', () => {
    expect(
      isPersonalRecord('weight_reps', [], set({ weightKg: 50, reps: 5 })),
    ).toBe(true);
  });

  it('is false for invalid, warmup or uncompleted candidates', () => {
    expect(isPersonalRecord('weight_reps', [], set({ weightKg: 0, reps: 5 }))).toBe(false);
    expect(
      isPersonalRecord('weight_reps', [], set({ kind: 'warmup', weightKg: 50, reps: 5 })),
    ).toBe(false);
    expect(
      isPersonalRecord('weight_reps', [], set({ weightKg: 50, reps: 5, completed: false })),
    ).toBe(false);
  });

  it('uses the primary metric of each type', () => {
    const bw = [session('2026-01-01T10:00:00Z', [set({ weightKg: 0, reps: 10 })])];
    expect(isPersonalRecord('bodyweight', bw, set({ weightKg: 0, reps: 11 }))).toBe(true);
    expect(isPersonalRecord('bodyweight', bw, set({ weightKg: 0, reps: 10 }))).toBe(false);

    const t = [session('2026-01-01T10:00:00Z', [set({ durationS: 45 })])];
    expect(isPersonalRecord('time', t, set({ durationS: 60 }))).toBe(true);
    expect(isPersonalRecord('time', t, set({ durationS: 40 }))).toBe(false);

    const bwDrop = [
      session('2026-01-01T10:00:00Z', [
        set({ weightKg: 0, reps: 10 }),
        set({ kind: 'drop', parentSetId: 1, weightKg: 0, reps: 14 }),
      ]),
    ];
    expect(isPersonalRecord('bodyweight', bwDrop, set({ weightKg: 0, reps: 11 }))).toBe(true);
    expect(
      isPersonalRecord(
        'bodyweight',
        bw,
        set({ kind: 'drop', parentSetId: 1, weightKg: 0, reps: 20 }),
      ),
    ).toBe(false);

    const c = [session('2026-01-01T10:00:00Z', [set({ distanceM: 5000 })])];
    expect(isPersonalRecord('cardio', c, set({ distanceM: 6000 }))).toBe(true);
    expect(isPersonalRecord('cardio', c, set({ distanceM: 5000 }))).toBe(false);
  });
});
