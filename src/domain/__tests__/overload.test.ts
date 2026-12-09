import { OVERLOAD_CONFIG, suggestNext } from '../overload';
import type { LoggedSet, RepTarget, SessionLog } from '../types';

const target: RepTarget = { repMin: 8, repMax: 12 };
const STEP = 2.5;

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
let day = 1;
function session(sets: LoggedSet[]): SessionLog {
  const date = `2026-01-${String(day++).padStart(2, '0')}T10:00:00.000Z`;
  return { workoutId: nextWorkoutId++, date, sets };
}

/** A session of normal sets at one weight with the given reps per set. */
function lifts(weightKg: number, reps: number[]): SessionLog {
  return session(reps.map((r) => set({ weightKg, reps: r })));
}

/** A session of normal timed sets with the given durations. */
function holds(durations: number[]): SessionLog {
  return session(durations.map((d) => set({ durationS: d })));
}

describe('OVERLOAD_CONFIG', () => {
  it('exposes the documented thresholds', () => {
    expect(OVERLOAD_CONFIG).toEqual({
      sessionsToIncrease: 2,
      sessionsToDeload: 3,
      deloadFactor: 0.9,
      timeStepS: 5,
    });
  });
});

describe('suggestNext: no usable history', () => {
  it('returns null for an empty history', () => {
    expect(suggestNext('weight_reps', [], target, STEP)).toBeNull();
  });

  it('returns null when every session has only warmups', () => {
    const history = [
      session([set({ kind: 'warmup', weightKg: 40, reps: 10 })]),
      session([set({ kind: 'warmup', weightKg: 40, reps: 10 })]),
    ];
    expect(suggestNext('weight_reps', history, target, STEP)).toBeNull();
  });

  it('returns null when sets are not completed', () => {
    const history = [session([set({ weightKg: 60, reps: 10, completed: false })])];
    expect(suggestNext('weight_reps', history, target, STEP)).toBeNull();
  });

  it('always returns null for cardio', () => {
    const history = [
      session([set({ durationS: 1800, distanceM: 5000 })]),
      session([set({ durationS: 1700, distanceM: 5000 })]),
    ];
    expect(suggestNext('cardio', history, target, STEP)).toBeNull();
    expect(suggestNext('cardio', [], target, STEP)).toBeNull();
  });
});

describe('suggestNext: weight_reps', () => {
  it('increases weight after 2 sessions with every set at >= repMax', () => {
    const history = [lifts(60, [12, 12, 12]), lifts(60, [12, 13, 12])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 62.5,
      reps: 8,
      durationS: null,
      reason: 'increase_weight',
    });
  });

  it('repeats when only the last session hit repMax (the cap leaves no room)', () => {
    const history = [lifts(60, [12, 11, 10]), lifts(60, [12, 12, 12])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 60,
      reps: 12,
      durationS: null,
      reason: 'repeat',
    });
  });

  it('adds one rep to the session minimum when every set is in range', () => {
    const history = [lifts(60, [10, 9, 9])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 60,
      reps: 10,
      durationS: null,
      reason: 'increase_reps',
    });
  });

  it('caps increase_reps at repMax', () => {
    const history = [lifts(60, [12, 12, 11])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 60,
      reps: 12,
      durationS: null,
      reason: 'increase_reps',
    });
  });

  it('deloads to the nearest step multiple after 3 failed sessions', () => {
    const history = [lifts(60, [8, 7, 6]), lifts(60, [9, 7, 6]), lifts(60, [8, 8, 7])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 55,
      reps: 8,
      durationS: null,
      reason: 'deload',
    });
  });

  it.each([1, 2])('repeats the same weight after %i failed session(s)', (fails) => {
    const history = [lifts(60, [10, 10, 10])];
    for (let i = 0; i < fails; i++) history.push(lifts(60, [8, 7, 6]));
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 60,
      reps: 6,
      durationS: null,
      reason: 'repeat',
    });
  });

  it('only counts consecutive sessions at the same weight for an increase', () => {
    // previous session hit repMax at 57.5 kg, not at 60 kg: streak is 1
    const history = [lifts(57.5, [12, 12, 12]), lifts(60, [12, 12, 12])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 60,
      reps: 12,
      durationS: null,
      reason: 'repeat',
    });
  });

  it('only counts consecutive sessions at the same weight for a deload', () => {
    const history = [lifts(57.5, [7, 7, 7]), lifts(60, [7, 7, 7]), lifts(60, [7, 7, 7])];
    expect(suggestNext('weight_reps', history, target, STEP)?.reason).toBe('repeat');
  });

  it('breaks the streak at a session with a different weight in between', () => {
    const history = [
      lifts(60, [7, 7, 7]),
      lifts(57.5, [7, 7, 7]),
      lifts(60, [7, 7, 7]),
      lifts(60, [7, 7, 7]),
    ];
    expect(suggestNext('weight_reps', history, target, STEP)?.reason).toBe('repeat');
  });

  it('uses the heaviest normal set of the last session as the reference weight', () => {
    const history = [
      lifts(60, [12, 12]),
      session([set({ weightKg: 55, reps: 12 }), set({ weightKg: 60, reps: 12 })]),
    ];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 62.5,
      reps: 8,
      durationS: null,
      reason: 'increase_weight',
    });
  });

  it('ignores warmup, drop and uncompleted sets', () => {
    const noisy = (reps: number[]): SessionLog =>
      session([
        set({ kind: 'warmup', weightKg: 100, reps: 3 }),
        ...reps.map((r) => set({ weightKg: 60, reps: r })),
        set({ kind: 'drop', parentSetId: 1, weightKg: 40, reps: 5 }),
        set({ weightKg: 60, reps: 2, completed: false }),
      ]);
    const history = [noisy([12, 12]), noisy([12, 12])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 62.5,
      reps: 8,
      durationS: null,
      reason: 'increase_weight',
    });
  });

  it('skips sessions without normal working sets when building streaks', () => {
    const warmupOnly = session([set({ kind: 'warmup', weightKg: 40, reps: 10 })]);
    const history = [lifts(60, [12, 12]), warmupOnly, lifts(60, [12, 12])];
    expect(suggestNext('weight_reps', history, target, STEP)?.reason).toBe('increase_weight');
  });

  it('deloads even when some sets of the failed sessions reached repMax', () => {
    const history = [lifts(60, [12, 7]), lifts(60, [12, 7]), lifts(60, [12, 7])];
    expect(suggestNext('weight_reps', history, target, STEP)?.reason).toBe('deload');
  });

  it('never deloads below 0', () => {
    const history = [lifts(1, [5]), lifts(1, [5]), lifts(1, [5])];
    expect(suggestNext('weight_reps', history, target, STEP)).toEqual({
      weightKg: 0,
      reps: 8,
      durationS: null,
      reason: 'deload',
    });
  });
});

describe('suggestNext: bodyweight', () => {
  it('increases reps without a repMax cap after 2 sessions at >= repMax and no ballast', () => {
    const history = [lifts(0, [12, 12, 12]), lifts(0, [12, 13, 12])];
    expect(suggestNext('bodyweight', history, target, STEP)).toEqual({
      weightKg: 0,
      reps: 13,
      durationS: null,
      reason: 'increase_reps',
    });
  });

  it('keeps adding reps past repMax with no ballast', () => {
    const history = [lifts(0, [15, 15]), lifts(0, [15, 16])];
    expect(suggestNext('bodyweight', history, target, STEP)).toEqual({
      weightKg: 0,
      reps: 16,
      durationS: null,
      reason: 'increase_reps',
    });
  });

  it('treats null weight as no ballast', () => {
    const history = [
      session([set({ reps: 12 }), set({ reps: 12 })]),
      session([set({ reps: 12 }), set({ reps: 12 })]),
    ];
    expect(suggestNext('bodyweight', history, target, STEP)).toEqual({
      weightKg: 0,
      reps: 13,
      durationS: null,
      reason: 'increase_reps',
    });
  });

  it('behaves like weight_reps when there is ballast', () => {
    const history = [lifts(10, [12, 12, 12]), lifts(10, [12, 12, 12])];
    expect(suggestNext('bodyweight', history, target, STEP)).toEqual({
      weightKg: 12.5,
      reps: 8,
      durationS: null,
      reason: 'increase_weight',
    });
  });

  it('deloads the ballast after 3 failed sessions', () => {
    const history = [lifts(20, [6]), lifts(20, [6]), lifts(20, [6])];
    expect(suggestNext('bodyweight', history, target, STEP)).toEqual({
      weightKg: 17.5,
      reps: 8,
      durationS: null,
      reason: 'deload',
    });
  });

  it('repeats instead of deloading when there is no ballast', () => {
    const history = [lifts(0, [6, 5]), lifts(0, [6, 5]), lifts(0, [6, 5])];
    expect(suggestNext('bodyweight', history, target, STEP)).toEqual({
      weightKg: 0,
      reps: 5,
      durationS: null,
      reason: 'repeat',
    });
  });

  it('adds a capped rep with no ballast when only the last session is in range', () => {
    const history = [lifts(0, [9, 10])];
    expect(suggestNext('bodyweight', history, target, STEP)).toEqual({
      weightKg: 0,
      reps: 10,
      durationS: null,
      reason: 'increase_reps',
    });
  });
});

describe('suggestNext: time', () => {
  it('adds 5 s when the last 2 sessions reached the max duration on every set', () => {
    const history = [holds([45, 45]), holds([45, 45])];
    expect(suggestNext('time', history, target, STEP)).toEqual({
      weightKg: null,
      reps: null,
      durationS: 50,
      reason: 'increase_time',
    });
  });

  it('repeats the max duration when only one session reached it', () => {
    const history = [holds([40, 45]), holds([45, 45])];
    expect(suggestNext('time', history, target, STEP)).toEqual({
      weightKg: null,
      reps: null,
      durationS: 45,
      reason: 'repeat',
    });
  });

  it('repeats when a set of the last session fell short of its max', () => {
    const history = [holds([45, 45]), holds([45, 40])];
    expect(suggestNext('time', history, target, STEP)).toEqual({
      weightKg: null,
      reps: null,
      durationS: 45,
      reason: 'repeat',
    });
  });

  it('repeats with a single session of history', () => {
    const history = [holds([45, 45])];
    expect(suggestNext('time', history, target, STEP)?.reason).toBe('repeat');
  });
});

describe('suggestNext: sets without the exercise metric', () => {
  it('returns null for time history where every duration is null', () => {
    const history = [
      session([set({ durationS: null }), set({ durationS: null })]),
      session([set({ durationS: null })]),
    ];
    expect(suggestNext('time', history, target, STEP)).toBeNull();
  });

  it('skips a metric-less time session and judges only the real one', () => {
    // without skipping, the empty session would count as one of the last 2
    const history = [holds([45, 45]), session([set({ durationS: null })]), holds([45, 45])];
    expect(suggestNext('time', history, target, STEP)).toEqual({
      weightKg: null,
      reps: null,
      durationS: 50,
      reason: 'increase_time',
    });
    const single = [session([set({ durationS: 0 })]), holds([45, 45])];
    expect(suggestNext('time', single, target, STEP)).toEqual({
      weightKg: null,
      reps: null,
      durationS: 45,
      reason: 'repeat',
    });
  });

  it('returns null (no deload) for weight_reps history where every reps is null', () => {
    const history = [
      session([set({ weightKg: 60, reps: null })]),
      session([set({ weightKg: 60, reps: null })]),
      session([set({ weightKg: 60, reps: null })]),
    ];
    expect(suggestNext('weight_reps', history, target, STEP)).toBeNull();
  });

  it('judges a mixed time session only on its sets with a duration', () => {
    const mixed = (): SessionLog => session([set({ durationS: 45 }), set({ durationS: null })]);
    expect(suggestNext('time', [mixed(), mixed()], target, STEP)).toEqual({
      weightKg: null,
      reps: null,
      durationS: 50,
      reason: 'increase_time',
    });
  });

  it('ignores a set whose weight is NaN', () => {
    const withNaN = (): SessionLog =>
      session([
        set({ weightKg: 60, reps: 12 }),
        set({ weightKg: Number.NaN, reps: 3 }),
        set({ weightKg: 60, reps: 12 }),
      ]);
    expect(suggestNext('weight_reps', [withNaN(), withNaN()], target, STEP)).toEqual({
      weightKg: 62.5,
      reps: 8,
      durationS: null,
      reason: 'increase_weight',
    });
  });

  it('ignores a bodyweight set whose ballast is NaN', () => {
    const history = [
      session([set({ weightKg: Number.NaN, reps: 12 })]),
      session([set({ weightKg: Number.NaN, reps: 12 })]),
    ];
    expect(suggestNext('bodyweight', history, target, STEP)).toBeNull();
  });
});
