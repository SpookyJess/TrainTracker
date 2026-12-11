/** @jest-environment node */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { createTestDatabase, type TestDatabase } from '../../db/testing/testDb';
import { syncLibrary } from '../../db/librarySync';
import { migrate } from '../../db/migrations';
import { completeSet, finishWorkout, getWorkout } from '../../db/workoutRepo';
import { editorItemsFor, joinWithNext, newRoutineEditor, saveRoutine } from '../routines';
import {
  WorkoutInProgressError,
  addExercisesToWorkout,
  addSetLike,
  adjustSet,
  completeExerciseSets,
  deleteSet,
  discardActiveWorkout,
  finishActiveWorkout,
  getActiveWorkoutId,
  getActiveWorkoutView,
  getWorkoutView,
  listTrainedDays,
  moveExercise,
  pickActiveSet,
  removeExercise,
  setSetKind,
  setSetValues,
  startEmptyWorkout,
  startWorkoutFromRoutine,
  type WorkoutView,
} from '../workout';
import { kgToLb, lbToKg } from '../../domain/units';
import { LIBRARY, LIBRARY_VERSION } from '../../library';
import { LB_STEP_KG } from '../settings';
import { clock, exerciseOfType, libraryDb, logSession } from '../testing/fixtures';
import type { RoutineEditorItem } from '../routines';

async function routineWith(
  db: TestDatabase,
  exerciseIds: number[],
  patch: (items: RoutineEditorItem[]) => RoutineEditorItem[] = (i) => i,
): Promise<number> {
  const exercises = patch(await editorItemsFor(db, exerciseIds));
  return saveRoutine(db, { ...newRoutineEditor(), name: 'R', exercises });
}

async function view(db: TestDatabase): Promise<WorkoutView> {
  const v = await getActiveWorkoutView(db);
  if (!v) throw new Error('no active workout');
  return v;
}

const BENCH = 1;
// Two sessions at 60 kg that hit the top of 8-12: the suggestion is +2.5 kg at 8 reps.
const TOP_SESSION = [
  { kind: 'warmup' as const, weightKg: 20, reps: 10 },
  { weightKg: 60, reps: 12 },
  { weightKg: 60, reps: 12 },
  { kind: 'drop' as const, parentSetId: -1, weightKg: 40, reps: 10 },
];

describe('workout service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  describe('startWorkoutFromRoutine', () => {
    it('copies targets, prefills with the suggestion and re-links drop sets', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', TOP_SESSION);
      await logSession(db, BENCH, '2026-12-03T10:00:00.000Z', TOP_SESSION);
      const routineId = await routineWith(db, [BENCH], ([b]) => [{ ...b, restS: 150 }]);

      const id = await startWorkoutFromRoutine(db, routineId, () => '2026-12-05T10:00:00.000Z');
      const v = await view(db);
      expect(v).toMatchObject({
        id,
        routineId,
        routineName: 'R',
        startedAt: '2026-12-05T10:00:00.000Z',
      });
      const ex = v.exercises[0];
      expect(ex).toMatchObject({
        exerciseId: BENCH,
        nameEs: 'Press de banca',
        type: 'weight_reps',
        images: ['1-0', '1-1'],
        supersetGroup: null,
        targets: { sets: 3, repMin: 8, repMax: 12, durationS: null, restS: 150 },
        suggestion: { reason: 'increase_weight', weightKg: 62.5, reps: 8, durationS: null },
      });
      expect(ex.sets.map((s) => [s.kind, s.weightKg, s.reps, s.completed])).toEqual([
        ['warmup', 20, 10, false],
        ['normal', 62.5, 8, false],
        ['normal', 62.5, 8, false],
        ['drop', 40, 10, false],
        ['normal', 62.5, 8, false],
      ]);
      // the drop sub-set points to the new first set of its drop set
      expect(ex.sets[3].parentSetId).toBe(ex.sets[2].id);
      expect(ex.sets.filter((s) => s.kind !== 'drop').every((s) => s.parentSetId === null)).toBe(
        true,
      );
      expect(ex.sets.map((s) => s.position)).toEqual([0, 1, 2, 3, 4]);
      // "previous" comes from the last session at the same position
      expect(ex.sets[1].previous).toEqual({
        kind: 'normal',
        weightKg: 60,
        reps: 12,
        durationS: null,
        distanceM: null,
      });
      expect(ex.sets[3].previous).toMatchObject({ kind: 'drop', weightKg: 40, reps: 10 });
      expect(ex.sets[4].previous).toBeNull();
    });

    it('without history prefills empty sets: weight null, no suggestion (review focus 4)', async () => {
      const routineId = await routineWith(db, [BENCH]);
      await startWorkoutFromRoutine(db, routineId);
      const ex = (await view(db)).exercises[0];
      expect(ex.suggestion).toBeNull();
      expect(ex.sets).toHaveLength(3);
      expect(ex.sets.every((s) => s.weightKg === null && s.reps === null && !s.previous)).toBe(
        true,
      );
      // the stepper starts from 0
      await adjustSet(db, ex.sets[0].id, { weightDeltaKg: 2.5 });
      await adjustSet(db, ex.sets[1].id, { weightDeltaKg: -2.5, repsDelta: -1 });
      const sets = (await view(db)).exercises[0].sets;
      expect([sets[0].weightKg, sets[1].weightKg, sets[1].reps]).toEqual([2.5, 0, 0]);
    });

    it('prefills from the last session when the routine has no rep range', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 70, reps: 5 }]);
      const routineId = await routineWith(db, [BENCH], ([b]) => [
        { ...b, repMin: null, repMax: null, targetSets: 2 },
      ]);
      await startWorkoutFromRoutine(db, routineId);
      const ex = (await view(db)).exercises[0];
      expect(ex.suggestion).toBeNull();
      expect(ex.sets.map((s) => [s.weightKg, s.reps])).toEqual([
        [70, 5],
        [70, 5],
      ]);
    });

    it('suggests time for timed exercises', async () => {
      const plank = await exerciseOfType(db, 'time');
      await logSession(db, plank, '2026-12-01T10:00:00.000Z', [{ durationS: 40 }]);
      await logSession(db, plank, '2026-12-02T10:00:00.000Z', [{ durationS: 40 }]);
      const routineId = await routineWith(db, [plank], ([p]) => [{ ...p, targetSets: 1 }]);
      await startWorkoutFromRoutine(db, routineId);
      const ex = (await view(db)).exercises[0];
      expect(ex.suggestion).toEqual({
        reason: 'increase_time',
        weightKg: null,
        reps: null,
        durationS: 45,
      });
      expect(ex.sets.map((s) => s.durationS)).toEqual([45]);
      await adjustSet(db, ex.sets[0].id, { durationDeltaS: -60 });
      expect((await view(db)).exercises[0].sets[0].durationS).toBe(0);
    });

    it('refuses to start while another workout is active', async () => {
      const routineId = await routineWith(db, [BENCH]);
      await startEmptyWorkout(db);
      await expect(startWorkoutFromRoutine(db, routineId)).rejects.toBeInstanceOf(
        WorkoutInProgressError,
      );
      await expect(startEmptyWorkout(db)).rejects.toBeInstanceOf(WorkoutInProgressError);
      expect(await db.get('SELECT COUNT(*) AS n FROM workouts')).toEqual({ n: 1 });
    });

    it('throws for an unknown routine and leaves nothing behind', async () => {
      await expect(startWorkoutFromRoutine(db, 4242)).rejects.toThrow();
      expect(await getActiveWorkoutId(db)).toBeNull();
    });
  });

  describe('supersets (review focus 3)', () => {
    it('the next set alternates between the members, then moves on', async () => {
      const routineId = await routineWith(db, [BENCH, 2, 3], (items) => {
        const joined = joinWithNext({ id: null, name: 'R', exercises: items }, 0).exercises;
        return [
          { ...joined[0], targetSets: 2 },
          { ...joined[1], targetSets: 2 },
          { ...joined[2], targetSets: 1 },
        ];
      });
      await startWorkoutFromRoutine(db, routineId);
      let v = await view(db);
      const [A, B, C] = v.exercises;
      expect(A.supersetGroup).not.toBeNull();
      expect(B.supersetGroup).toBe(A.supersetGroup);
      expect(C.supersetGroup).toBeNull();
      expect(v.active).toEqual({ workoutExerciseId: A.workoutExerciseId, setId: A.sets[0].id });

      await completeSet(db, A.sets[0].id);
      v = await view(db);
      expect(v.active).toEqual({ workoutExerciseId: B.workoutExerciseId, setId: B.sets[0].id });

      await completeSet(db, B.sets[0].id);
      v = await view(db);
      expect(v.active).toEqual({ workoutExerciseId: A.workoutExerciseId, setId: A.sets[1].id });

      await completeSet(db, A.sets[1].id);
      await completeSet(db, B.sets[1].id);
      v = await view(db);
      expect(v.active).toEqual({ workoutExerciseId: C.workoutExerciseId, setId: C.sets[0].id });
      await completeSet(db, C.sets[0].id);
      expect((await view(db)).active).toBeNull();
    });
  });

  describe('set operations', () => {
    async function startBench(sets = 3): Promise<WorkoutView> {
      const routineId = await routineWith(db, [BENCH], ([e]) => [{ ...e, targetSets: sets }]);
      await startWorkoutFromRoutine(db, routineId);
      return view(db);
    }

    describe('completeExerciseSets', () => {
      it('marks every set of the exercise done, and nothing else', async () => {
        const routineId = await routineWith(db, [BENCH, 2], (items) =>
          items.map((e) => ({ ...e, targetSets: 2 })),
        );
        await startWorkoutFromRoutine(db, routineId);
        const [A, B] = (await view(db)).exercises;
        await completeExerciseSets(db, A.workoutExerciseId, () => '2026-12-05T10:05:00.000Z');
        const v = await view(db);
        expect(v.exercises[0].sets.map((s) => [s.completed, s.completedAt])).toEqual([
          [true, '2026-12-05T10:05:00.000Z'],
          [true, '2026-12-05T10:05:00.000Z'],
        ]);
        expect(v.exercises[1].sets.every((s) => !s.completed && s.completedAt === null)).toBe(true);
        expect(v.completedSets).toBe(2);
        expect(v.active).toEqual({ workoutExerciseId: B.workoutExerciseId, setId: B.sets[0].id });
      });

      it('keeps the completion time of sets already done (idempotent)', async () => {
        const ex = (await startBench(2)).exercises[0];
        await completeExerciseSets(db, ex.workoutExerciseId, () => '2026-12-05T10:05:00.000Z');
        await addSetLike(db, ex.workoutExerciseId);
        await completeExerciseSets(db, ex.workoutExerciseId, () => '2026-12-05T10:09:00.000Z');
        await completeExerciseSets(db, ex.workoutExerciseId, () => '2026-12-05T10:30:00.000Z');
        const sets = (await view(db)).exercises[0].sets;
        expect(sets.map((s) => s.completedAt)).toEqual([
          '2026-12-05T10:05:00.000Z',
          '2026-12-05T10:05:00.000Z',
          '2026-12-05T10:09:00.000Z',
        ]);
      });

      it('in a superset completes only that member', async () => {
        const routineId = await routineWith(db, [BENCH, 2], (items) =>
          joinWithNext({ id: null, name: 'R', exercises: items }, 0).exercises.map((e) => ({
            ...e,
            targetSets: 2,
          })),
        );
        await startWorkoutFromRoutine(db, routineId);
        const [A, B] = (await view(db)).exercises;
        expect(B.supersetGroup).toBe(A.supersetGroup);
        await completeExerciseSets(db, A.workoutExerciseId);
        const v = await view(db);
        expect(v.exercises[0].sets.every((s) => s.completed)).toBe(true);
        expect(v.exercises[1].sets.some((s) => s.completed)).toBe(false);
        expect(v.active?.workoutExerciseId).toBe(B.workoutExerciseId);
      });

      it('throws for an unknown exercise', async () => {
        await startBench(1);
        await expect(completeExerciseSets(db, 4242)).rejects.toThrow();
      });
    });

    it('adjustSet steps exactly in lb: 45 lb plus 20 steps of 5 lb is 145 lb', async () => {
      const id = (await startBench()).exercises[0].sets[0].id;
      await adjustSet(db, id, { weightDeltaKg: lbToKg(45) });
      for (let i = 0; i < 20; i += 1) await adjustSet(db, id, { weightDeltaKg: LB_STEP_KG });
      const s = (await view(db)).exercises[0].sets[0];
      expect(kgToLb(s.weightKg ?? 0)).toBeCloseTo(145, 6);
    });

    it('adjustSet never goes below 0 and drops float noise from the weight', async () => {
      const ex = (await startBench()).exercises[0];
      const id = ex.sets[0].id;
      await adjustSet(db, id, { weightDeltaKg: 1.1, repsDelta: 3 });
      await adjustSet(db, id, { weightDeltaKg: 1.2 });
      let s = (await view(db)).exercises[0].sets[0];
      expect([s.weightKg, s.reps]).toEqual([2.3, 3]);
      await adjustSet(db, id, { weightDeltaKg: -10, repsDelta: -10, durationDeltaS: -10 });
      s = (await view(db)).exercises[0].sets[0];
      expect([s.weightKg, s.reps, s.durationS]).toEqual([0, 0, 0]);
    });

    describe('setSetValues', () => {
      it('writes absolute values and leaves the others alone', async () => {
        const ex = (await startBench()).exercises[0];
        const id = ex.sets[0].id;
        await adjustSet(db, id, { weightDeltaKg: 20, repsDelta: 5 });
        await setSetValues(db, id, { weightKg: 142.5 });
        let s = (await view(db)).exercises[0].sets[0];
        expect([s.weightKg, s.reps]).toEqual([142.5, 5]);
        await setSetValues(db, id, { reps: 12 });
        s = (await view(db)).exercises[0].sets[0];
        expect([s.weightKg, s.reps]).toEqual([142.5, 12]);
        // other sets untouched
        expect((await view(db)).exercises[0].sets[1].weightKg).toBeNull();
      });

      it('stores a typed lb weight so it reads back as the same lb', async () => {
        const id = (await startBench()).exercises[0].sets[0].id;
        await setSetValues(db, id, { weightKg: lbToKg(135) });
        const s = (await view(db)).exercises[0].sets[0];
        expect(kgToLb(s.weightKg ?? 0)).toBeCloseTo(135, 6);
        expect(s.weightKg).toBe(Math.round(lbToKg(135) * 1e9) / 1e9);
      });

      it('rounds reps and seconds to whole numbers and never stores below 0', async () => {
        const id = (await startBench()).exercises[0].sets[0].id;
        await setSetValues(db, id, { weightKg: 0.1 + 0.2, reps: 7.6, durationS: 44.4 });
        let s = (await view(db)).exercises[0].sets[0];
        expect([s.weightKg, s.reps, s.durationS]).toEqual([0.3, 8, 44]);
        await setSetValues(db, id, { weightKg: -5, reps: -1, durationS: -3 });
        s = (await view(db)).exercises[0].sets[0];
        expect([s.weightKg, s.reps, s.durationS]).toEqual([0, 0, 0]);
      });

      it('ignores values that are not finite numbers', async () => {
        const id = (await startBench()).exercises[0].sets[0].id;
        await setSetValues(db, id, { reps: 6 });
        await setSetValues(db, id, { reps: Number.NaN, weightKg: Number.POSITIVE_INFINITY });
        const s = (await view(db)).exercises[0].sets[0];
        expect([s.weightKg, s.reps]).toEqual([null, 6]);
      });

      it('throws for an unknown set', async () => {
        await startBench(1);
        await expect(setSetValues(db, 4242, { reps: 1 })).rejects.toThrow();
      });
    });

    it('addSetLike copies the last set; a copied drop keeps its parent', async () => {
      const ex = (await startBench(1)).exercises[0];
      await adjustSet(db, ex.sets[0].id, { weightDeltaKg: 50, repsDelta: 8 });
      await completeSet(db, ex.sets[0].id);
      const second = await addSetLike(db, ex.workoutExerciseId);
      await setSetKind(db, second, 'drop');
      const third = await addSetLike(db, ex.workoutExerciseId);
      const sets = (await view(db)).exercises[0].sets;
      expect(
        sets.map((s) => [s.id, s.kind, s.weightKg, s.reps, s.completed, s.parentSetId]),
      ).toEqual([
        [ex.sets[0].id, 'normal', 50, 8, true, null],
        [second, 'drop', 50, 8, false, ex.sets[0].id],
        [third, 'drop', 50, 8, false, ex.sets[0].id],
      ]);
    });

    it('addSetLike on an exercise without sets adds an empty normal set', async () => {
      await startEmptyWorkout(db);
      const v = await view(db);
      const [weId] = await addExercisesToWorkout(db, v.id, [BENCH]);
      for (const s of (await view(db)).exercises[0].sets) await deleteSet(db, s.id);
      await addSetLike(db, weId);
      expect((await view(db)).exercises[0].sets.map((s) => [s.kind, s.weightKg])).toEqual([
        ['normal', null],
      ]);
    });

    it('setSetKind links drops to the previous non-drop set; the first set cannot be a drop', async () => {
      const ex = (await startBench(3)).exercises[0];
      const [s0, s1, s2] = ex.sets.map((s) => s.id);
      await setSetKind(db, s0, 'drop');
      await setSetKind(db, s1, 'warmup');
      await setSetKind(db, s2, 'drop');
      let sets = (await view(db)).exercises[0].sets;
      expect(sets.map((s) => [s.kind, s.parentSetId])).toEqual([
        ['normal', null],
        ['warmup', null],
        ['drop', s0], // hangs off the nearest earlier normal set, never a warmup
      ]);
      // when the parent becomes a drop itself, its children move to the new parent
      await setSetKind(db, s1, 'normal');
      await setSetKind(db, s1, 'drop');
      sets = (await view(db)).exercises[0].sets;
      expect(sets.map((s) => [s.kind, s.parentSetId])).toEqual([
        ['normal', null],
        ['drop', s0],
        ['drop', s0],
      ]);
      await setSetKind(db, s2, 'normal');
      sets = (await view(db)).exercises[0].sets;
      expect(sets.map((s) => [s.kind, s.parentSetId])).toEqual([
        ['normal', null],
        ['drop', s0],
        ['normal', null],
      ]);
    });

    it('deleteSet keeps positions 0..n-1', async () => {
      const ex = (await startBench(3)).exercises[0];
      await deleteSet(db, ex.sets[1].id);
      const sets = (await view(db)).exercises[0].sets;
      expect(sets.map((s) => [s.id, s.position])).toEqual([
        [ex.sets[0].id, 0],
        [ex.sets[2].id, 1],
      ]);
    });
  });

  describe('review fixes', () => {
    it('prefill and "previous" use only completed sets of the last session', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 60, reps: 10 },
        { weightKg: 55, reps: 8, completed: false },
        { weightKg: 50, reps: 6, completed: false },
      ]);
      const routineId = await routineWith(db, [BENCH], ([b]) => [
        { ...b, repMin: null, repMax: null, targetSets: 2 },
      ]);
      await startWorkoutFromRoutine(db, routineId);
      const ex = (await view(db)).exercises[0];
      expect(ex.sets.map((s) => [s.weightKg, s.reps])).toEqual([
        [60, 10],
        [60, 10],
      ]);
      expect(ex.sets[0].previous).toMatchObject({ weightKg: 60, reps: 10 });
      expect(ex.sets[1].previous).toBeNull();
    });

    it('a last session with nothing completed falls back to the one before', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 40, reps: 9 }]);
      await logSession(db, BENCH, '2026-12-02T10:00:00.000Z', [
        { weightKg: 99, reps: 1, completed: false },
      ]);
      const id = await startEmptyWorkout(db);
      await addExercisesToWorkout(db, id, [BENCH]);
      const ex = (await view(db)).exercises[0];
      expect(ex.sets.map((s) => [s.weightKg, s.reps, s.previous?.weightKg])).toEqual([[40, 9, 40]]);
    });

    it('a drop never hangs off a warmup: with no normal set before it, it becomes normal', async () => {
      const id = await startEmptyWorkout(db);
      await addExercisesToWorkout(db, id, [BENCH]);
      const [n1, n2, n3] = (await view(db)).exercises[0].sets.map((s) => s.id);
      await setSetKind(db, n2, 'drop');
      let sets = (await view(db)).exercises[0].sets;
      expect(sets.map((s) => [s.kind, s.parentSetId])).toEqual([
        ['normal', null],
        ['drop', n1],
        ['normal', null],
      ]);
      await setSetKind(db, n1, 'warmup');
      sets = (await view(db)).exercises[0].sets;
      expect(sets.map((s) => [s.kind, s.parentSetId])).toEqual([
        ['warmup', null],
        ['normal', null],
        ['normal', null],
      ]);
      await setSetKind(db, n3, 'drop');
      sets = (await view(db)).exercises[0].sets;
      expect(sets[2]).toMatchObject({ kind: 'drop', parentSetId: n2 });
    });

    it('prefilled drops after a warmup only link to a normal set', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { kind: 'warmup', weightKg: 20, reps: 10 },
        { kind: 'drop', parentSetId: -1, weightKg: 15, reps: 10 },
        { weightKg: 60, reps: 8 },
        { kind: 'warmup', weightKg: 30, reps: 5 },
        { kind: 'drop', parentSetId: -1, weightKg: 40, reps: 8 },
      ]);
      const id = await startEmptyWorkout(db);
      await addExercisesToWorkout(db, id, [BENCH]);
      const sets = (await view(db)).exercises[0].sets;
      expect(sets.map((s) => [s.kind, s.parentSetId])).toEqual([
        ['warmup', null],
        ['normal', null],
        ['normal', null],
        ['warmup', null],
        ['drop', sets[2].id],
      ]);
    });

    it('a past workout shows "previous" and the suggestion from sessions before it', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 50, reps: 5 }]);
      const middle = await logSession(db, BENCH, '2026-12-02T10:00:00.000Z', [
        { weightKg: 60, reps: 5 },
      ]);
      await logSession(db, BENCH, '2026-12-03T10:00:00.000Z', [{ weightKg: 70, reps: 5 }]);
      await db.run('UPDATE workout_exercises SET rep_min = 5, rep_max = 8 WHERE workout_id = ?', [
        middle,
      ]);
      const ex = (await getWorkoutView(db, middle))!.exercises[0];
      expect(ex.sets[0].previous).toMatchObject({ weightKg: 50, reps: 5 });
      expect(ex.suggestion).toEqual({
        reason: 'increase_reps',
        weightKg: 50,
        reps: 6,
        durationS: null,
      });
    });

    it('addExercisesToWorkout refuses unknown and finished workouts', async () => {
      await expect(addExercisesToWorkout(db, 4242, [BENCH])).rejects.toThrow(/not found/);
      const done = await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 50, reps: 5 },
      ]);
      await expect(addExercisesToWorkout(db, done, [BENCH])).rejects.toThrow(/already finished/);
      expect(await db.get('SELECT COUNT(*) AS n FROM workout_exercises')).toEqual({ n: 1 });
    });
  });

  describe('exercise operations', () => {
    it('addExercisesToWorkout appends exercises prefilled from their last session', async () => {
      await logSession(db, 2, '2026-12-01T10:00:00.000Z', [
        { weightKg: 30, reps: 10 },
        { weightKg: 30, reps: 9 },
      ]);
      const id = await startEmptyWorkout(db, () => '2026-12-05T10:00:00.000Z');
      const weIds = await addExercisesToWorkout(db, id, [2, BENCH]);
      const v = await view(db);
      expect(v.exercises.map((e) => [e.workoutExerciseId, e.exerciseId, e.position])).toEqual([
        [weIds[0], 2, 0],
        [weIds[1], BENCH, 1],
      ]);
      expect(v.exercises[0].sets.map((s) => [s.weightKg, s.reps])).toEqual([
        [30, 10],
        [30, 9],
      ]);
      expect(v.exercises[0].targets).toEqual({
        sets: null,
        repMin: null,
        repMax: null,
        durationS: null,
        restS: null,
      });
      expect(v.exercises[0]).not.toHaveProperty('restS');
      expect(v.exercises[1].sets).toHaveLength(3);
    });

    it('moveExercise and removeExercise keep positions unique and 0..n-1', async () => {
      const id = await startEmptyWorkout(db);
      const [a, b, c, d] = await addExercisesToWorkout(db, id, [1, 2, 3, 4]);
      // simulate an old partial reorder that left duplicate positions
      await db.run('UPDATE workout_exercises SET position = 0 WHERE id IN (?, ?)', [a, b]);
      await moveExercise(db, id, c, 'up');
      let v = await view(db);
      expect(v.exercises.map((e) => e.position)).toEqual([0, 1, 2, 3]);
      expect(v.exercises.map((e) => e.workoutExerciseId)).toEqual([a, c, b, d]);
      await moveExercise(db, id, a, 'up'); // already first: order unchanged
      await moveExercise(db, id, d, 'down'); // already last: order unchanged
      v = await view(db);
      expect(v.exercises.map((e) => e.workoutExerciseId)).toEqual([a, c, b, d]);
      await removeExercise(db, c);
      v = await view(db);
      expect(v.exercises.map((e) => [e.workoutExerciseId, e.position])).toEqual([
        [a, 0],
        [b, 1],
        [d, 2],
      ]);
    });
  });

  describe('finish and discard', () => {
    it('finishActiveWorkout is idempotent', async () => {
      const id = await startEmptyWorkout(db, () => '2026-12-05T10:00:00.000Z');
      expect(await finishActiveWorkout(db, () => '2026-12-05T11:00:00.000Z')).toBe(id);
      expect(await finishActiveWorkout(db, () => '2026-12-05T12:00:00.000Z')).toBeNull();
      expect((await getWorkout(db, id))?.finishedAt).toBe('2026-12-05T11:00:00.000Z');
      expect(await getActiveWorkoutView(db)).toBeNull();
    });

    it('finishWorkout (repo) does not overwrite an already finished workout', async () => {
      const id = await startEmptyWorkout(db);
      await finishWorkout(db, id, () => '2026-12-05T11:00:00.000Z');
      await finishWorkout(db, id, () => '2026-12-05T12:00:00.000Z');
      expect((await getWorkout(db, id))?.finishedAt).toBe('2026-12-05T11:00:00.000Z');
    });

    it('discardActiveWorkout deletes the workout with its exercises and sets', async () => {
      const id = await startEmptyWorkout(db);
      await addExercisesToWorkout(db, id, [BENCH]);
      await discardActiveWorkout(db);
      expect(await getWorkout(db, id)).toBeNull();
      expect(await db.get('SELECT COUNT(*) AS n FROM sets')).toEqual({ n: 0 });
      await expect(discardActiveWorkout(db)).resolves.toBeUndefined();
    });

    it('listTrainedDays lists local days with a finished workout and their family', async () => {
      const legs = (await db.get<{ id: number }>(
        "SELECT id FROM exercises WHERE muscle_group = 'legs' ORDER BY id LIMIT 1",
      ))!.id;
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 50, reps: 5 }]);
      await logSession(db, legs, '2026-12-03T23:30:00.000Z', [{ weightKg: 50, reps: 5 }]);
      await startEmptyWorkout(db, () => '2026-12-05T10:00:00.000Z');
      expect(
        await listTrainedDays(db, '2026-11-30T00:00:00.000Z', '2026-12-07T00:00:00.000Z'),
      ).toEqual([
        { day: '2026-12-01', gym: true, family: 'push', activity: false, plan: null },
        { day: '2026-12-04', gym: true, family: 'legs', activity: false, plan: null }, // Europe/Madrid: 23:30Z is the next day
      ]);
    });
  });

  it('survives closing the app mid-workout (review focus 1)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tt-services-'));
    const file = join(dir, 'app.db');
    let disk = createTestDatabase(file);
    try {
      await migrate(disk);
      await syncLibrary(disk, LIBRARY, LIBRARY_VERSION);
      const routineId = await routineWith(disk, [BENCH], ([e]) => [{ ...e, targetSets: 2 }]);
      await startWorkoutFromRoutine(disk, routineId);
      const before = (await getActiveWorkoutView(disk))!;
      const first = before.exercises[0].sets[0].id;
      await adjustSet(disk, first, { weightDeltaKg: 40, repsDelta: 10 });
      await completeSet(disk, first);
      disk.close();

      disk = createTestDatabase(file);
      const after = (await getActiveWorkoutView(disk))!;
      expect(after.id).toBe(before.id);
      expect(after.exercises[0].sets.map((s) => [s.weightKg, s.reps, s.completed])).toEqual([
        [40, 10, true],
        [null, null, false],
      ]);
      expect(after.active?.setId).toBe(before.exercises[0].sets[1].id);
    } finally {
      disk.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  describe('editing a finished workout', () => {
    it('editing a past set changes the "previous" and suggestion of the next workout', async () => {
      const past = await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 60, reps: 8 },
      ]);
      const id = await startEmptyWorkout(db, () => '2026-12-05T10:00:00.000Z');
      await addExercisesToWorkout(db, id, [BENCH]);
      expect((await view(db)).exercises[0].sets[0].previous).toMatchObject({
        weightKg: 60,
        reps: 8,
      });

      const pastSet = (await getWorkoutView(db, past))!.exercises[0].sets[0];
      await adjustSet(db, pastSet.id, { weightDeltaKg: 5, repsDelta: -2 });
      expect((await view(db)).exercises[0].sets[0].previous).toMatchObject({
        weightKg: 65,
        reps: 6,
      });
      await setSetKind(db, pastSet.id, 'warmup');
      expect((await view(db)).exercises[0].sets[0].previous).toMatchObject({ kind: 'warmup' });
    });

    it('set and exercise writes work on a finished workout; a new set is already done', async () => {
      const past = await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 60, reps: 8 },
        { weightKg: 60, reps: 7 },
      ]);
      await db.run('UPDATE workouts SET finished_at = ? WHERE id = ?', [
        '2026-12-01T11:00:00.000Z',
        past,
      ]);
      const weId = (await getWorkoutView(db, past))!.exercises[0].workoutExerciseId;

      const added = await addSetLike(db, weId);
      let ex = (await getWorkoutView(db, past))!.exercises[0];
      expect(ex.sets.map((s) => [s.id, s.weightKg, s.reps, s.completed])).toEqual([
        [ex.sets[0].id, 60, 8, true],
        [ex.sets[1].id, 60, 7, true],
        [added, 60, 7, true],
      ]);
      expect(ex.sets[2].completedAt).toBe('2026-12-01T11:00:00.000Z');

      await setSetKind(db, added, 'drop');
      await deleteSet(db, ex.sets[0].id);
      ex = (await getWorkoutView(db, past))!.exercises[0];
      expect(ex.sets.map((s) => [s.position, s.kind, s.parentSetId])).toEqual([
        [0, 'normal', null],
        [1, 'drop', ex.sets[0].id],
      ]);

      await removeExercise(db, weId);
      expect((await getWorkoutView(db, past))!.exercises).toEqual([]);
      expect((await getWorkoutView(db, past))!.finishedAt).toBe('2026-12-01T11:00:00.000Z');
    });

    it('a set added to the workout in progress is still not done', async () => {
      const id = await startEmptyWorkout(db);
      const [we] = await addExercisesToWorkout(db, id, [BENCH]);
      const added = await addSetLike(db, we);
      const set = (await view(db)).exercises[0].sets.find((s) => s.id === added);
      expect(set?.completed).toBe(false);
    });

    it('addSetLike on an empty exercise of a past workout prefills from the session before it', async () => {
      await logSession(db, BENCH, '2026-11-20T10:00:00.000Z', [
        { kind: 'warmup', weightKg: 20, reps: 10 },
        { weightKg: 55, reps: 9 },
        { weightKg: 55, reps: 8 },
      ]);
      const past = await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', []);
      await logSession(db, BENCH, '2026-12-03T10:00:00.000Z', [{ weightKg: 90, reps: 3 }]);
      const weId = (await getWorkoutView(db, past))!.exercises[0].workoutExerciseId;
      const added = await addSetLike(db, weId);
      const [set] = (await getWorkoutView(db, past))!.exercises[0].sets;
      expect(set).toMatchObject({
        id: added,
        kind: 'normal',
        parentSetId: null,
        weightKg: 55,
        reps: 9,
        completed: true,
      });
    });

    it('addSetLike on an empty exercise with no earlier session adds an empty completed set', async () => {
      const past = await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', []);
      const weId = (await getWorkoutView(db, past))!.exercises[0].workoutExerciseId;
      await addSetLike(db, weId);
      expect((await getWorkoutView(db, past))!.exercises[0].sets).toEqual([
        expect.objectContaining({ weightKg: null, reps: null, completed: true }),
      ]);
    });

    it('addSetLike copies a never-completed set of a past workout as a completed one', async () => {
      const past = await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 70, reps: 4, completed: false },
      ]);
      const weId = (await getWorkoutView(db, past))!.exercises[0].workoutExerciseId;
      await addSetLike(db, weId);
      const sets = (await getWorkoutView(db, past))!.exercises[0].sets;
      expect(sets.map((s) => [s.weightKg, s.reps, s.completed])).toEqual([
        [70, 4, false],
        [70, 4, true],
      ]);
    });

    it('a completed set with no values is ignored by "Anterior"', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{}, { weightKg: 60, reps: 8 }]);
      await logSession(db, BENCH, '2026-12-03T10:00:00.000Z', [{}]);
      const id = await startEmptyWorkout(db, () => '2026-12-05T10:00:00.000Z');
      await addExercisesToWorkout(db, id, [BENCH]);
      const ex = (await view(db)).exercises[0];
      expect(ex.sets.map((s) => s.previous)).toEqual([
        { kind: 'normal', weightKg: 60, reps: 8, durationS: null, distanceM: null },
      ]);
      expect(ex.sets.map((s) => [s.weightKg, s.reps])).toEqual([[60, 8]]);
    });
  });

  describe('pickActiveSet', () => {
    it('is the first incomplete set outside supersets', async () => {
      const now = clock();
      const id = await startEmptyWorkout(db, now);
      await addExercisesToWorkout(db, id, [BENCH, 2]);
      const v = await view(db);
      await completeExerciseSets(db, v.exercises[0].workoutExerciseId, now);
      const v2 = await view(db);
      expect(pickActiveSet(v2.exercises)).toEqual({
        workoutExerciseId: v2.exercises[1].workoutExerciseId,
        setId: v2.exercises[1].sets[0].id,
      });
    });
  });
});
