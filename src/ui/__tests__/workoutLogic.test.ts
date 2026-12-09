import type { SetView, WorkoutExerciseView, WorkoutView } from '../../services';
import {
  currentExerciseId,
  elapsedSeconds,
  exerciseAfterComplete,
  exerciseSubtitle,
  formatClock,
  formatWeight,
  nextSubtitle,
  previousLabel,
  remainingSeconds,
  restFraction,
  setLabels,
  suggestionText,
  withSetAdjusted,
  withSetCompleted,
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
    restS: 90,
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

  it('computes elapsed and remaining time from timestamps, not ticks', () => {
    const start = Date.parse('2026-12-10T10:00:00.000Z');
    expect(elapsedSeconds('2026-12-10T10:00:00.000Z', start + 1453_400)).toBe(1453);
    expect(remainingSeconds('2026-12-10T10:01:30.000Z', start)).toBe(90);
    expect(remainingSeconds('2026-12-10T10:01:30.000Z', start + 89_100)).toBe(1);
    expect(remainingSeconds('2026-12-10T10:01:30.000Z', start + 90_000)).toBe(0);
    expect(remainingSeconds('2026-12-10T10:01:30.000Z', start + 500_000)).toBe(0);
  });

  it('computes the rest bar fraction', () => {
    expect(restFraction(45, 90)).toBe(0.5);
    expect(restFraction(0, 90)).toBe(0);
    expect(restFraction(30, null)).toBe(1);
    expect(restFraction(100, 90)).toBe(1);
  });

  it('formats weights with a decimal comma and dashes for missing values', () => {
    expect(formatWeight(62.5)).toBe('62,5');
    expect(formatWeight(40)).toBe('40');
    expect(formatWeight(null)).toBe('–');
  });

  it('labels the previous column per exercise type', () => {
    const p = { kind: 'normal' as const, weightKg: 60, reps: 12, durationS: null, distanceM: null };
    expect(previousLabel(p, 'weight_reps')).toBe('60 × 12');
    expect(previousLabel({ ...p, weightKg: 0 }, 'bodyweight')).toBe('12');
    expect(previousLabel({ ...p, durationS: 45 }, 'time')).toBe('45 s');
    expect(previousLabel({ ...p, durationS: 1200 }, 'cardio')).toBe('20 min');
    expect(previousLabel(null, 'weight_reps')).toBe('–');
  });

  it('numbers sets, with C for warmups and D for drops', () => {
    expect(
      setLabels([{ kind: 'warmup' }, { kind: 'normal' }, { kind: 'drop' }, { kind: 'normal' }]),
    ).toEqual(['C', '1', 'D', '2']);
  });

  it('builds the subtitles', () => {
    const bench = ex(1, [set(), set(true), set()]);
    expect(exerciseSubtitle(bench)).toBe('Barra · Pecho · objetivo 8–12');
    expect(nextSubtitle(bench)).toBe('3 × 8–12 · Barra · 1/3 hechas');
    expect(nextSubtitle(ex(2, [set()], { supersetGroup: 1, equipment: null }))).toBe(
      '1 × 8–12 · Superserie',
    );
    const free = ex(3, [set(), set()], {
      targets: { sets: null, repMin: null, repMax: null, durationS: null, restS: null },
      equipment: 'bodyweight',
    });
    expect(nextSubtitle(free)).toBe('2 series · Peso corporal');
  });

  it('describes the suggestion', () => {
    expect(
      suggestionText(
        { reason: 'increase_weight', weightKg: 62.5, reps: 8, durationS: null },
        'weight_reps',
      ),
    ).toEqual({ text: 'Sugerencia: sube a 62,5 kg × 8', direction: 'up' });
    expect(
      suggestionText({ reason: 'deload', weightKg: 50, reps: 8, durationS: null }, 'weight_reps')
        .direction,
    ).toBe('down');
    expect(
      suggestionText({ reason: 'increase_time', weightKg: null, reps: null, durationS: 50 }, 'time')
        .text,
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

  describe('exerciseAfterComplete', () => {
    it('stays on an exercise with sets left', () => {
      expect(exerciseAfterComplete([ex(1, [set(true), set()]), ex(2, [set()])], 1)).toBe(1);
    });

    it('moves to the next pending exercise when one is finished', () => {
      const list = [ex(1, [set(true)]), ex(2, [set(true)]), ex(3, [set()])];
      expect(exerciseAfterComplete(list, 1)).toBe(3);
    });

    it('wraps round to an earlier skipped exercise', () => {
      const list = [ex(1, [set()]), ex(2, [set(true)]), ex(3, [set(true)])];
      expect(exerciseAfterComplete(list, 3)).toBe(1);
    });

    it('alternates inside a superset: A then B then A', () => {
      const a = ex(1, [set(true), set()], { supersetGroup: 1 });
      const b = ex(2, [set(), set()], { supersetGroup: 1 });
      const c = ex(3, [set()]);
      expect(exerciseAfterComplete([a, b, c], 1)).toBe(2);
      const b1 = ex(2, [set(true), set()], { supersetGroup: 1 });
      expect(exerciseAfterComplete([a, b1, c], 2)).toBe(1);
    });

    it('leaves a finished superset for the next exercise', () => {
      const a = ex(1, [set(true)], { supersetGroup: 1 });
      const b = ex(2, [set(true)], { supersetGroup: 1 });
      expect(exerciseAfterComplete([a, b, ex(3, [set()])], 2)).toBe(3);
    });

    it('stays put when everything is done', () => {
      expect(exerciseAfterComplete([ex(1, [set(true)]), ex(2, [set(true)])], 2)).toBe(2);
    });
  });

  it('applies optimistic completion and recomputes counts and the active set', () => {
    const v = view([ex(1, [set(), set()])]);
    const id = v.exercises[0].sets[0].id;
    const done = withSetCompleted(v, id, true, '2026-12-10T10:05:00.000Z');
    expect(done.exercises[0].sets[0]).toMatchObject({
      completed: true,
      completedAt: '2026-12-10T10:05:00.000Z',
    });
    expect(done.completedSets).toBe(1);
    expect(done.active?.setId).toBe(v.exercises[0].sets[1].id);
    expect(v.exercises[0].sets[0].completed).toBe(false);
    const undone = withSetCompleted(done, id, false, '2026-12-10T10:06:00.000Z');
    expect(undone.exercises[0].sets[0]).toMatchObject({ completed: false, completedAt: null });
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
});
