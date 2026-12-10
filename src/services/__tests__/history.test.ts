/** @jest-environment node */
import type { TestDatabase } from '../../db/testing/testDb';
import { addWorkoutExercise } from '../../db/workoutRepo';
import { deleteWorkoutSession, listMonthWorkouts } from '../history';
import { getActiveWorkoutId, startEmptyWorkout } from '../workout';
import { libraryDb, logSession } from '../testing/fixtures';

// Tests run in Europe/Madrid (jest.config.js): UTC+1 in winter.
const SET = [{ weightKg: 50, reps: 5 }];

describe('history service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  async function routine(name: string): Promise<number> {
    const r = await db.run('INSERT INTO routines (name, created_at, updated_at) VALUES (?, ?, ?)', [
      name,
      '2026-01-01T00:00:00.000Z',
      '2026-01-01T00:00:00.000Z',
    ]);
    return r.lastInsertRowId;
  }

  describe('listMonthWorkouts', () => {
    it('lists the finished sessions of a local month, newest first, with their days', async () => {
      const pushId = await routine('Empuje');
      const a = await logSession(db, 1, '2026-12-03T10:00:00.000Z', SET, pushId);
      await db.run('UPDATE workouts SET finished_at = ? WHERE id = ?', [
        '2026-12-03T11:05:29.000Z',
        a,
      ]);
      await addWorkoutExercise(db, a, 2);
      const b = await logSession(db, 1, '2026-12-15T18:00:00.000Z', SET);
      const c = await logSession(db, 1, '2026-12-15T08:00:00.000Z', SET);
      await logSession(db, 1, '2026-11-20T10:00:00.000Z', SET); // other month
      await startEmptyWorkout(db, () => '2026-12-20T10:00:00.000Z'); // in progress

      const month = await listMonthWorkouts(db, 2026, 12);
      expect(month.days).toEqual([3, 15]);
      expect(month.sessions).toEqual([
        {
          id: b,
          name: null,
          startedAt: '2026-12-15T18:00:00.000Z',
          durationMin: 0,
          exerciseCount: 1,
          family: 'push',
        },
        {
          id: c,
          name: null,
          startedAt: '2026-12-15T08:00:00.000Z',
          durationMin: 0,
          exerciseCount: 1,
          family: 'push',
        },
        {
          id: a,
          name: 'Empuje',
          startedAt: '2026-12-03T10:00:00.000Z',
          durationMin: 65,
          exerciseCount: 2,
          family: 'push',
        },
      ]);
    });

    it('groups by local day: 23:30 local stays on its day, across month and year ends', async () => {
      // 2026-11-30 23:30 in Madrid is 22:30Z; 2026-12-31 23:30 local is 22:30Z.
      const nov30 = await logSession(db, 1, '2026-11-30T22:30:00.000Z', SET);
      const dec1 = await logSession(db, 1, '2026-11-30T23:30:00.000Z', SET); // 00:30 Dec 1 local
      const dec31 = await logSession(db, 1, '2026-12-31T22:30:00.000Z', SET);
      const jan1 = await logSession(db, 1, '2026-12-31T23:30:00.000Z', SET); // 00:30 Jan 1 local

      const nov = await listMonthWorkouts(db, 2026, 11);
      expect(nov.days).toEqual([30]);
      expect(nov.sessions.map((s) => s.id)).toEqual([nov30]);

      const dec = await listMonthWorkouts(db, 2026, 12);
      expect(dec.days).toEqual([1, 31]);
      expect(dec.sessions.map((s) => s.id)).toEqual([dec31, dec1]);

      const jan = await listMonthWorkouts(db, 2027, 1);
      expect(jan.days).toEqual([1]);
      expect(jan.sessions.map((s) => s.id)).toEqual([jan1]);
    });

    it('returns empty lists for a month without workouts and rejects a bad month', async () => {
      await logSession(db, 1, '2026-12-03T10:00:00.000Z', SET);
      expect(await listMonthWorkouts(db, 2026, 10)).toEqual({
        days: [],
        dayFamilies: {},
        sessions: [],
      });
      await expect(listMonthWorkouts(db, 2026, 13)).rejects.toThrow(RangeError);
      await expect(listMonthWorkouts(db, 2026, 0)).rejects.toThrow(RangeError);
    });

    it('gives each session and each day the family most of its exercises belong to', async () => {
      const groupId = async (g: string) =>
        (await db.get<{ id: number }>(
          'SELECT id FROM exercises WHERE muscle_group = ? ORDER BY id LIMIT 1',
          [g],
        ))!.id;
      const back = await groupId('back');
      const legs = await groupId('legs');
      // Dec 3: one pull session. Dec 5: a legs session, then a push one (1 legs + 2 push).
      await logSession(db, back, '2026-12-03T10:00:00.000Z', SET);
      const squat = await logSession(db, legs, '2026-12-05T09:00:00.000Z', SET);
      const press = await logSession(db, 1, '2026-12-05T18:00:00.000Z', SET);
      await addWorkoutExercise(db, press, 2);
      // Dec 7: a session with no exercises has no family.
      await logSession(db, 1, '2026-12-07T10:00:00.000Z', []);
      await db.run(
        `DELETE FROM workout_exercises WHERE workout_id =
           (SELECT id FROM workouts WHERE started_at = '2026-12-07T10:00:00.000Z')`,
      );

      const month = await listMonthWorkouts(db, 2026, 12);
      expect(month.days).toEqual([3, 5, 7]);
      expect(month.dayFamilies).toEqual({ 3: 'pull', 5: 'push' });
      expect(month.sessions.map((s) => [s.id, s.family])).toEqual([
        [expect.any(Number), null],
        [press, 'push'],
        [squat, 'legs'],
        [expect.any(Number), 'pull'],
      ]);
    });

    it('a session whose routine was deleted shows as a free workout', async () => {
      const id = await routine('Pierna');
      await logSession(db, 1, '2026-12-03T10:00:00.000Z', SET, id);
      await db.run('DELETE FROM routines WHERE id = ?', [id]);
      const { sessions } = await listMonthWorkouts(db, 2026, 12);
      expect(sessions[0].name).toBeNull();
    });
  });

  describe('deleteWorkoutSession', () => {
    it('deletes a finished session with its exercises and sets', async () => {
      const keep = await logSession(db, 1, '2026-12-01T10:00:00.000Z', SET);
      const gone = await logSession(db, 1, '2026-12-03T10:00:00.000Z', SET);
      await deleteWorkoutSession(db, gone);
      const ids = (await db.all<{ id: number }>('SELECT id FROM workouts')).map((r) => r.id);
      expect(ids).toEqual([keep]);
      const orphans = await db.get<{ n: number }>(
        `SELECT COUNT(*) AS n FROM sets s
         JOIN workout_exercises we ON we.id = s.workout_exercise_id WHERE we.workout_id = ?`,
        [gone],
      );
      expect(orphans?.n).toBe(0);
      expect((await listMonthWorkouts(db, 2026, 12)).days).toEqual([1]);
    });

    it('refuses to delete the workout in progress', async () => {
      const id = await startEmptyWorkout(db);
      await expect(deleteWorkoutSession(db, id)).rejects.toThrow(/in progress/);
      expect(await getActiveWorkoutId(db)).toBe(id);
    });

    it('does nothing for an unknown id', async () => {
      await expect(deleteWorkoutSession(db, 999)).resolves.toBeUndefined();
    });
  });
});
