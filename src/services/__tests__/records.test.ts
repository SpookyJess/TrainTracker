/** @jest-environment node */
import type { TestDatabase } from '../../db/testing/testDb';
import { addSet, addWorkoutExercise } from '../../db/workoutRepo';
import { exerciseRecordAfter, listRecords } from '../records';
import { completeExerciseSets, startEmptyWorkout, addExercisesToWorkout } from '../workout';
import { exerciseOfType, libraryDb, logSession } from '../testing/fixtures';

const BENCH = 1; // "Press de banca", weight_reps
const INCLINE = 2; // "Press inclinado con barra", weight_reps

describe('records service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  async function nameOf(id: number): Promise<string> {
    const r = await db.get<{ name_es: string }>('SELECT name_es FROM exercises WHERE id = ?', [id]);
    return r!.name_es;
  }

  describe('listRecords', () => {
    it('is empty with no history', async () => {
      expect(await listRecords(db)).toEqual([]);
    });

    it('weight_reps: heaviest set, ties to more reps, dated on the session that set it', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 80, reps: 8 },
        { weightKg: 85, reps: 4 },
      ]);
      await logSession(db, BENCH, '2026-12-03T10:00:00.000Z', [
        { kind: 'warmup', weightKg: 100, reps: 5 },
        { weightKg: 85, reps: 6 },
        { kind: 'drop', parentSetId: -1, weightKg: 90, reps: 6 },
        { weightKg: 120, reps: 1, completed: false },
      ]);
      await logSession(db, BENCH, '2026-12-05T10:00:00.000Z', [{ weightKg: 85, reps: 6 }]);
      expect(await listRecords(db)).toEqual([
        {
          exerciseId: BENCH,
          name: 'Press de banca',
          nameEn: expect.any(String),
          type: 'weight_reps',
          best: { weightKg: 85, reps: 6, durationS: null, distanceM: null },
          date: '2026-12-03T10:00:00.000Z', // the 12-05 tie does not take it
        },
      ]);
    });

    it('bodyweight: most reps, ties to more ballast; no ballast shows reps only', async () => {
      const push = await exerciseOfType(db, 'bodyweight');
      const dip = await exerciseOfType(db, 'bodyweight', 1);
      await logSession(db, push, '2026-12-01T10:00:00.000Z', [
        { weightKg: 0, reps: 20 },
        { weightKg: 10, reps: 12 },
      ]);
      await logSession(db, dip, '2026-12-01T10:00:00.000Z', [
        { weightKg: 0, reps: 10 },
        { weightKg: 5, reps: 10 },
      ]);
      const rows = await listRecords(db);
      const byId = new Map(rows.map((r) => [r.exerciseId, r]));
      expect(byId.get(push)?.best).toEqual({
        weightKg: null,
        reps: 20,
        durationS: null,
        distanceM: null,
      });
      expect(byId.get(dip)?.best).toEqual({
        weightKg: 5,
        reps: 10,
        durationS: null,
        distanceM: null,
      });
    });

    it('time: longest duration; cardio: longest distance (with its time)', async () => {
      const hold = await exerciseOfType(db, 'time');
      const run = await exerciseOfType(db, 'cardio');
      await logSession(db, hold, '2026-12-01T10:00:00.000Z', [
        { durationS: 45 },
        { durationS: 60 },
      ]);
      await logSession(db, run, '2026-12-01T10:00:00.000Z', [
        { distanceM: 5000, durationS: 1500 },
        { distanceM: 3000, durationS: 2000 },
      ]);
      const byId = new Map((await listRecords(db)).map((r) => [r.exerciseId, r]));
      expect(byId.get(hold)).toMatchObject({
        type: 'time',
        best: { weightKg: null, reps: null, durationS: 60, distanceM: null },
      });
      expect(byId.get(run)).toMatchObject({
        type: 'cardio',
        best: { weightKg: null, reps: null, durationS: 1500, distanceM: 5000 },
      });
    });

    it('leaves out exercises with no counting set and the workout in progress', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 80, reps: 8, completed: false },
        { kind: 'warmup', weightKg: 40, reps: 10 },
      ]);
      const id = await startEmptyWorkout(db);
      const [we] = await addExercisesToWorkout(db, id, [INCLINE]);
      await addSet(db, we, { weightKg: 70, reps: 5 });
      await completeExerciseSets(db, we);
      expect(await listRecords(db)).toEqual([]);
    });

    it('sorts alphabetically and searches ignoring accents and case', async () => {
      const pulldown = 33; // "Jalón al pecho agarre ancho"
      expect(await nameOf(pulldown)).toBe('Jalón al pecho agarre ancho');
      for (const id of [INCLINE, pulldown, BENCH]) {
        await logSession(db, id, '2026-12-01T10:00:00.000Z', [{ weightKg: 50, reps: 5 }]);
      }
      expect((await listRecords(db)).map((r) => r.name)).toEqual([
        'Jalón al pecho agarre ancho',
        'Press de banca',
        'Press inclinado con barra',
      ]);
      expect((await listRecords(db, 'JALON')).map((r) => r.exerciseId)).toEqual([pulldown]);
      expect((await listRecords(db, 'jalón')).map((r) => r.exerciseId)).toEqual([pulldown]);
      expect((await listRecords(db, '  press   banca ')).map((r) => r.exerciseId)).toEqual([BENCH]);
      expect(await listRecords(db, 'zzz')).toEqual([]);
      expect(await listRecords(db, '   ')).toHaveLength(3);
      expect(await listRecords(db, '50%_')).toEqual([]);
    });
  });

  describe('exerciseRecordAfter', () => {
    async function liveSets(
      sets: { weightKg: number; reps: number }[],
      startedAt = '2026-12-10T10:00:00.000Z',
    ): Promise<number> {
      const id = await startEmptyWorkout(db, () => startedAt);
      const we = await addWorkoutExercise(db, id, BENCH);
      for (const s of sets) await addSet(db, we, s);
      await completeExerciseSets(db, we);
      return we;
    }

    it('the first time is not a record (nothing earlier to beat)', async () => {
      const we = await liveSets([
        { weightKg: 60, reps: 8 },
        { weightKg: 62.5, reps: 6 },
      ]);
      expect(await exerciseRecordAfter(db, we)).toEqual({
        isNew: false,
        best: { weightKg: 62.5, reps: 6, durationS: null, distanceM: null },
      });
    });

    it('earlier warmups do not count as an earlier record', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { kind: 'warmup', weightKg: 40, reps: 10 },
      ]);
      const we = await liveSets([{ weightKg: 60, reps: 8 }]);
      expect(await exerciseRecordAfter(db, we)).toMatchObject({ isNew: false });
    });

    it('matching the record is not new; beating it is', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 80, reps: 8 }]);
      const same = await liveSets([{ weightKg: 80, reps: 8 }]);
      expect(await exerciseRecordAfter(db, same)).toEqual({
        isNew: false,
        best: { weightKg: 80, reps: 8, durationS: null, distanceM: null },
      });
      await db.run('DELETE FROM workouts WHERE finished_at IS NULL');
      const more = await liveSets([{ weightKg: 80, reps: 9 }]);
      expect(await exerciseRecordAfter(db, more)).toMatchObject({ isNew: true });
    });

    it('only compares with earlier sessions', async () => {
      await logSession(db, BENCH, '2026-11-20T10:00:00.000Z', [{ weightKg: 60, reps: 5 }]);
      const old = await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [
        { weightKg: 70, reps: 5 },
      ]);
      await logSession(db, BENCH, '2026-12-05T10:00:00.000Z', [{ weightKg: 90, reps: 5 }]);
      const we = await db.get<{ id: number }>(
        'SELECT id FROM workout_exercises WHERE workout_id = ?',
        [old],
      );
      expect(await exerciseRecordAfter(db, we!.id)).toMatchObject({ isNew: true });
    });

    it('counts earlier entries of the same exercise in the same workout', async () => {
      const id = await startEmptyWorkout(db, () => '2026-12-10T10:00:00.000Z');
      const first = await addWorkoutExercise(db, id, BENCH);
      await addSet(db, first, { weightKg: 80, reps: 8 });
      await completeExerciseSets(db, first);
      const second = await addWorkoutExercise(db, id, BENCH);
      await addSet(db, second, { weightKg: 80, reps: 8 });
      await completeExerciseSets(db, second);
      // The first entry has nothing earlier; the second only ties it.
      expect(await exerciseRecordAfter(db, first)).toMatchObject({ isNew: false });
      expect(await exerciseRecordAfter(db, second)).toMatchObject({ isNew: false });
      await addSet(db, second, { weightKg: 80, reps: 9 });
      await completeExerciseSets(db, second);
      expect(await exerciseRecordAfter(db, second)).toMatchObject({ isNew: true });
    });

    it('ignores completed sets with no values', async () => {
      await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{}]);
      expect(await listRecords(db)).toEqual([]);
      const id = await startEmptyWorkout(db, () => '2026-12-10T10:00:00.000Z');
      const we = await addWorkoutExercise(db, id, BENCH);
      await addSet(db, we, {});
      await completeExerciseSets(db, we);
      expect(await exerciseRecordAfter(db, we)).toBeNull();
    });

    it('is null when the exercise has no counting set, or the id is unknown', async () => {
      const id = await startEmptyWorkout(db);
      const we = await addWorkoutExercise(db, id, BENCH);
      await addSet(db, we, { weightKg: 60, reps: 8 }); // not completed
      expect(await exerciseRecordAfter(db, we)).toBeNull();
      expect(await exerciseRecordAfter(db, 999)).toBeNull();
    });
  });
});
