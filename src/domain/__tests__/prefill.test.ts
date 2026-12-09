import { prefillSets } from '../prefill';
import type { Suggestion } from '../overload';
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

function log(sets: LoggedSet[]): SessionLog {
  return { workoutId: 1, date: '2026-01-01T10:00:00Z', sets };
}

const suggestion = (overrides: Partial<Suggestion> = {}): Suggestion => ({
  weightKg: 62.5,
  reps: 8,
  durationS: null,
  reason: 'increase_weight',
  ...overrides,
});

describe('prefillSets', () => {
  it('returns targetSets empty normal sets with no history and no suggestion', () => {
    const result = prefillSets(null, null, 3);
    expect(result).toHaveLength(3);
    for (const s of result) {
      expect(s).toEqual({
        kind: 'normal',
        parentSetId: null,
        weightKg: null,
        reps: null,
        durationS: null,
        distanceM: null,
        completed: false,
      });
    }
  });

  it('returns [] with no history and targetSets <= 0', () => {
    expect(prefillSets(null, null, 0)).toEqual([]);
    expect(prefillSets(null, suggestion(), -2)).toEqual([]);
  });

  it('applies the suggestion to empty sets when there is no history', () => {
    const result = prefillSets(null, suggestion(), 2);
    expect(result).toHaveLength(2);
    expect(result.every((s) => s.weightKg === 62.5 && s.reps === 8 && !s.completed)).toBe(true);
    expect(result[0].durationS).toBeNull();
  });

  it('copies the last session, warmup included, as not completed', () => {
    const last = log([
      set({ kind: 'warmup', weightKg: 40, reps: 10 }),
      set({ weightKg: 60, reps: 10 }),
      set({ weightKg: 60, reps: 9, distanceM: 5 }),
    ]);
    const result = prefillSets(last, null, 2);
    expect(result).toEqual([
      set({ kind: 'warmup', weightKg: 40, reps: 10, completed: false }),
      set({ weightKg: 60, reps: 10, completed: false }),
      set({ weightKg: 60, reps: 9, distanceM: 5, completed: false }),
    ]);
  });

  it('applies the suggestion to normal sets and keeps the warmup', () => {
    const last = log([
      set({ kind: 'warmup', weightKg: 40, reps: 10 }),
      set({ weightKg: 60, reps: 10 }),
      set({ weightKg: 60, reps: 9 }),
    ]);
    const result = prefillSets(last, suggestion(), 2);
    expect(result.map((s) => [s.kind, s.weightKg, s.reps])).toEqual([
      ['warmup', 40, 10],
      ['normal', 62.5, 8],
      ['normal', 62.5, 8],
    ]);
    expect(result.every((s) => !s.completed)).toBe(true);
  });

  it('only overwrites fields the suggestion has', () => {
    const last = log([set({ weightKg: 60, reps: 10, durationS: 30 })]);
    const result = prefillSets(last, suggestion({ weightKg: null, reps: null, durationS: 35 }), 1);
    expect(result[0]).toMatchObject({ weightKg: 60, reps: 10, durationS: 35 });
  });

  it('leaves drop sets unchanged by the suggestion and resets parentSetId', () => {
    const last = log([
      set({ weightKg: 60, reps: 10 }),
      set({ kind: 'drop', parentSetId: 99, weightKg: 50, reps: 8 }),
    ]);
    const result = prefillSets(last, suggestion(), 1);
    expect(result[1]).toEqual(
      set({ kind: 'drop', parentSetId: null, weightKg: 50, reps: 8, completed: false }),
    );
    expect(result[0].weightKg).toBe(62.5);
  });

  it('repeats the last normal set until targetSets normal sets', () => {
    const last = log([
      set({ kind: 'warmup', weightKg: 40, reps: 10 }),
      set({ weightKg: 60, reps: 10 }),
      set({ weightKg: 60, reps: 9 }),
    ]);
    const result = prefillSets(last, null, 4);
    expect(result).toHaveLength(5);
    expect(result.filter((s) => s.kind === 'normal')).toHaveLength(4);
    expect(result[4]).toEqual(set({ weightKg: 60, reps: 9, completed: false }));
  });

  it('appended sets use the suggestion-applied last normal set', () => {
    const last = log([set({ weightKg: 60, reps: 10 })]);
    const result = prefillSets(last, suggestion(), 3);
    expect(result.map((s) => [s.weightKg, s.reps])).toEqual([
      [62.5, 8],
      [62.5, 8],
      [62.5, 8],
    ]);
  });

  it('never removes sets when targetSets is smaller', () => {
    const last = log([set({ weightKg: 60, reps: 10 }), set({ weightKg: 60, reps: 9 })]);
    expect(prefillSets(last, null, 1)).toHaveLength(2);
  });

  it('pads with empty normal sets when the last session has no normal set', () => {
    const last = log([set({ kind: 'warmup', weightKg: 40, reps: 10 })]);
    const result = prefillSets(last, null, 2);
    expect(result).toHaveLength(3);
    expect(result[1]).toEqual(set({ completed: false }));
  });

  it('does not mutate its inputs', () => {
    const last = log([set({ weightKg: 60, reps: 10 }), set({ kind: 'drop', parentSetId: 7 })]);
    const sug = suggestion();
    const lastCopy = JSON.parse(JSON.stringify(last));
    const sugCopy = { ...sug };
    const result = prefillSets(last, sug, 4);
    expect(last).toEqual(lastCopy);
    expect(sug).toEqual(sugCopy);
    expect(result[0]).not.toBe(last.sets[0]);
  });
});
