import type { SetView, WorkoutExerciseView, WorkoutView } from '../../services';
import {
  currentExerciseId,
  editingSetId,
  elapsedSeconds,
  exerciseAfterNext,
  exerciseSubtitle,
  finishSummary,
  formatClock,
  formatWeight,
  nextSubtitle,
  previousLabel,
  setLabels,
  suggestionText,
  isLastPending,
  lastTimeText,
  setRowName,
  setValueText,
  withExerciseCompleted,
  withSetAdjusted,
  withSetValues,
} from '../workout/logic';

let nextSetId = 1;
function set(completed = false, extra: Partial<SetView> = {}): SetView {
  return {
    id: nextSetId++,
    position: 0,
    kind: 'normal',
    parentSetId: null,
    weightKg: 60,
    reps: 8,
    durationS: null,
    distanceM: null,
    completed,
    completedAt: completed ? '2026-12-10T10:00:00.000Z' : null,
    previous: null,
    ...extra,
  };
}

function ex(
  id: number,
  sets: SetView[],
  extra: Partial<WorkoutExerciseView> = {},
): WorkoutExerciseView {
  return {
    workoutExerciseId: id,
    exerciseId: id,
    position: id,
    nameEs: `Ejercicio ${id}`,
    nameEn: `Exercise ${id}`,
    type: 'weight_reps',
    muscleGroup: 'chest',
    equipment: 'barbell',
    images: [],
    supersetGroup: null,
    targets: { sets: 3, repMin: 8, repMax: 12, durationS: null, restS: null },
    suggestion: null,
    sets: sets.map((s, i) => ({ ...s, position: i })),
    ...extra,
  };
}

function view(exercises: WorkoutExerciseView[]): WorkoutView {
  return {
    id: 1,
    routineId: 1,
    routineName: 'Pecho y tríceps',
    startedAt: '2026-12-10T10:00:00.000Z',
    finishedAt: null,
    exercises,
    completedSets: 0,
    totalSets: exercises.reduce((n, e) => n + e.sets.length, 0),
    active: null,
  };
}

describe('workout screen logic', () => {
  it('formats clocks', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(72)).toBe('1:12');
    expect(formatClock(24 * 60 + 13)).toBe('24:13');
    expect(formatClock(3600 + 65)).toBe('1:01:05');
    expect(formatClock(-3)).toBe('0:00');
  });

  it('computes elapsed time from timestamps, not ticks', () => {
    const start = Date.parse('2026-12-10T10:00:00.000Z');
    expect(elapsedSeconds('2026-12-10T10:00:00.000Z', start + 1453_400)).toBe(1453);
  });

  it('formats weights with a decimal comma and dashes for missing values', () => {
    expect(formatWeight(62.5, 'kg')).toBe('62,5');
    expect(formatWeight(40, 'kg')).toBe('40');
    expect(formatWeight(null, 'kg')).toBe('–');
  });

  it('labels the previous column per exercise type', () => {
    const p = { kind: 'normal' as const, weightKg: 60, reps: 12, durationS: null, distanceM: null };
    expect(previousLabel(p, 'weight_reps', 'kg')).toBe('60 × 12');
    expect(previousLabel({ ...p, weightKg: 0 }, 'bodyweight', 'kg')).toBe('12');
    expect(previousLabel({ ...p, durationS: 45 }, 'time', 'kg')).toBe('45 s');
    expect(previousLabel({ ...p, durationS: 1200 }, 'cardio', 'kg')).toBe('20 min');
    expect(previousLabel(null, 'weight_reps', 'kg')).toBe('–');
  });

  it('numbers sets, with C for warmups and D for drops', () => {
    expect(
      setLabels([{ kind: 'warmup' }, { kind: 'normal' }, { kind: 'drop' }, { kind: 'normal' }]),
    ).toEqual(['C', '1', 'D', '2']);
  });

  it('builds the subtitles', () => {
    const bench = ex(1, [set(), set(true), set()]);
    expect(exerciseSubtitle(bench)).toBe('Barra, pecho, objetivo 8–12');
    expect(nextSubtitle(bench)).toBe('3 × 8–12, barra, 1/3 hechas');
    expect(nextSubtitle(ex(2, [set()], { supersetGroup: 1, equipment: null }))).toBe(
      '1 × 8–12, superserie',
    );
    const free = ex(3, [set(), set()], {
      targets: { sets: null, repMin: null, repMax: null, durationS: null, restS: null },
      equipment: 'bodyweight',
    });
    expect(nextSubtitle(free)).toBe('2 series, peso corporal');
  });

  it('writes notebook rows', () => {
    expect(setRowName('1', 'normal')).toBe('Serie 1');
    expect(setRowName('C', 'warmup')).toBe('Calent.');
    expect(setRowName('D', 'drop')).toBe('Drop');
    const s = { weightKg: 82.5, reps: 8, durationS: null };
    expect(setValueText(s, 'weight_reps', 'kg')).toBe('82,5 kg × 8');
    expect(setValueText({ ...s, weightKg: null }, 'weight_reps', 'kg')).toBe('– × 8');
    expect(setValueText({ ...s, weightKg: 0, reps: 12 }, 'bodyweight', 'kg')).toBe('12 reps');
    expect(setValueText({ ...s, weightKg: 10 }, 'bodyweight', 'kg')).toBe('+10 kg × 8');
    expect(setValueText({ ...s, durationS: 45 }, 'time', 'kg')).toBe('45 s');
    expect(setValueText({ ...s, durationS: 1200 }, 'cardio', 'kg')).toBe('20 min');
  });

  it('sums up the last session from the previous sets', () => {
    const prev = (weightKg: number, reps: number, kind: 'normal' | 'warmup' = 'normal') => ({
      kind,
      weightKg,
      reps,
      durationS: null,
      distanceM: null,
    });
    const bench = ex(1, [
      set(false, { previous: prev(40, 10, 'warmup') }),
      set(false, { previous: prev(80, 8) }),
      set(false, { previous: prev(80, 8) }),
      set(false, { previous: prev(80, 7) }),
      set(),
    ]);
    expect(lastTimeText(bench, 'kg')).toBe('La última vez, 80 kg × 8, 8 y 7');
    expect(lastTimeText(ex(2, [set(), set()]), 'kg')).toBeNull();
  });

  it('describes the suggestion', () => {
    expect(
      suggestionText(
        { reason: 'increase_weight', weightKg: 62.5, reps: 8, durationS: null },
        'weight_reps',
        'kg',
      ),
    ).toEqual({ text: 'Sugerencia: sube a 62,5 kg × 8', direction: 'up' });
    expect(
      suggestionText(
        { reason: 'deload', weightKg: 50, reps: 8, durationS: null },
        'weight_reps',
        'kg',
      ).direction,
    ).toBe('down');
    expect(
      suggestionText(
        { reason: 'increase_time', weightKg: null, reps: null, durationS: 50 },
        'time',
        'kg',
      ).text,
    ).toBe('Sugerencia: sube a 50 s');
  });

  it('picks the current exercise: chosen one, else the active one', () => {
    const v = view([ex(1, [set(true)]), ex(2, [set()])]);
    v.active = { workoutExerciseId: 2, setId: v.exercises[1].sets[0].id };
    expect(currentExerciseId(v, null)).toBe(2);
    expect(currentExerciseId(v, 1)).toBe(1);
    expect(currentExerciseId(v, 99)).toBe(2);
    expect(currentExerciseId({ ...v, active: null }, null)).toBe(2);
    expect(currentExerciseId(view([]), null)).toBeNull();
  });

  describe('exerciseAfterNext', () => {
    it('stays on an exercise with sets left', () => {
      expect(exerciseAfterNext([ex(1, [set(true), set()]), ex(2, [set()])], 1)).toBe(1);
    });

    it('moves to the next pending exercise when one is finished', () => {
      const list = [ex(1, [set(true)]), ex(2, [set(true)]), ex(3, [set()])];
      expect(exerciseAfterNext(list, 1)).toBe(3);
    });

    it('wraps round to an earlier skipped exercise', () => {
      const list = [ex(1, [set()]), ex(2, [set(true)]), ex(3, [set(true)])];
      expect(exerciseAfterNext(list, 3)).toBe(1);
    });

    it('alternates inside a superset: A then B then A', () => {
      const a = ex(1, [set(true), set()], { supersetGroup: 1 });
      const b = ex(2, [set(), set()], { supersetGroup: 1 });
      const c = ex(3, [set()]);
      expect(exerciseAfterNext([a, b, c], 1)).toBe(2);
      const b1 = ex(2, [set(true), set()], { supersetGroup: 1 });
      expect(exerciseAfterNext([a, b1, c], 2)).toBe(1);
    });

    it('leaves a finished superset for the next exercise', () => {
      const a = ex(1, [set(true)], { supersetGroup: 1 });
      const b = ex(2, [set(true)], { supersetGroup: 1 });
      expect(exerciseAfterNext([a, b, ex(3, [set()])], 2)).toBe(3);
    });

    it('stays put when everything is done', () => {
      expect(exerciseAfterNext([ex(1, [set(true)]), ex(2, [set(true)])], 2)).toBe(2);
    });
  });

  it('picks the row the steppers edit', () => {
    const e = ex(1, [set(true), set(), set()]);
    expect(editingSetId(e, null)).toBe(e.sets[1].id);
    expect(editingSetId(e, e.sets[0].id)).toBe(e.sets[0].id);
    expect(editingSetId(e, 999)).toBe(e.sets[1].id);
    const reopened = ex(2, [set(true), set(true)]);
    expect(editingSetId(reopened, null)).toBe(reopened.sets[0].id);
    expect(editingSetId(ex(3, []), null)).toBeNull();
  });

  it('knows when the current exercise is the last one with sets left', () => {
    const list = [ex(1, [set(true)]), ex(2, [set()]), ex(3, [set(true), set()])];
    expect(isLastPending(list, 2)).toBe(false);
    expect(isLastPending([list[0], list[1]], 2)).toBe(true);
    // a reopened, finished exercise while everything else is done
    expect(isLastPending([list[0], ex(2, [set(true)])], 1)).toBe(true);
  });

  it('summarises Terminar as if the current exercise were done', () => {
    const v = view([ex(1, [set(true), set()]), ex(2, [set(), set()]), ex(3, [set()])]);
    v.completedSets = 1;
    expect(finishSummary(v, 2)).toEqual({ done: 3, total: 5, canDiscard: false });
    expect(finishSummary(v, 1)).toEqual({ done: 2, total: 5, canDiscard: true });
    expect(finishSummary(v, null)).toEqual({ done: 1, total: 5, canDiscard: false });
    const fresh = view([ex(1, [set()]), ex(2, [set()])]);
    expect(finishSummary(fresh, 1)).toEqual({ done: 1, total: 2, canDiscard: true });
  });

  it('applies optimistic "Siguiente ejercicio": only that exercise, keeping earlier times', () => {
    const v = view([ex(1, [set(true), set(), set()]), ex(2, [set()])]);
    const done = withExerciseCompleted(v, 1, '2026-12-10T10:05:00.000Z');
    expect(done.exercises[0].sets.map((s) => s.completedAt)).toEqual([
      '2026-12-10T10:00:00.000Z',
      '2026-12-10T10:05:00.000Z',
      '2026-12-10T10:05:00.000Z',
    ]);
    expect(done.exercises[1].sets[0].completed).toBe(false);
    expect(done.completedSets).toBe(3);
    expect(done.active?.workoutExerciseId).toBe(2);
    expect(v.exercises[0].sets[1].completed).toBe(false);
  });

  it('applies optimistic −/+ like the service: null counts as 0, floor at 0', () => {
    const v = view([ex(1, [set(false, { weightKg: null, reps: 1 })])]);
    const id = v.exercises[0].sets[0].id;
    const up = withSetAdjusted(v, id, { weightDeltaKg: 2.5 });
    expect(up.exercises[0].sets[0].weightKg).toBe(2.5);
    const down = withSetAdjusted(up, id, { weightDeltaKg: -5, repsDelta: -2 });
    expect(down.exercises[0].sets[0]).toMatchObject({ weightKg: 0, reps: 0 });
    expect(withSetAdjusted(v, id, { repsDelta: 1 }).exercises[0].sets[0].weightKg).toBeNull();
  });

  it('applies optimistic typed values like the service: rounded, floor at 0, others kept', () => {
    const v = view([ex(1, [set(false, { weightKg: null, reps: 1 }), set()])]);
    const id = v.exercises[0].sets[0].id;
    const typed = withSetValues(v, id, { weightKg: 0.1 + 0.2, reps: 7.6 });
    expect(typed.exercises[0].sets[0]).toMatchObject({ weightKg: 0.3, reps: 8, durationS: null });
    expect(typed.exercises[0].sets[1]).toBe(v.exercises[0].sets[1]);
    const floor = withSetValues(typed, id, { reps: -3, durationS: Number.NaN });
    expect(floor.exercises[0].sets[0]).toMatchObject({ weightKg: 0.3, reps: 0, durationS: null });
  });
});
