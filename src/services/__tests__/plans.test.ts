/** @jest-environment node */
import { getPlanByDay, insertPlan } from '../../db/planRepo';
import type { TestDatabase } from '../../db/testing/testDb';
import { logActivity } from '../activities';
import {
  changePlan,
  copyRoutineFromPlan,
  getDayDetail,
  getTodayPlan,
  markPlanDone,
  movePlan,
  planDay,
  removePlan,
  skipPlan,
  undoPlanStatus,
} from '../plans';
import {
  deleteRoutine,
  duplicateRoutineNamed,
  editorItemsFor,
  getRoutineEditor,
  listRoutineSummaries,
  newRoutineEditor,
  saveRoutine,
} from '../routines';
import { finishActiveWorkout, startEmptyWorkout, startWorkoutFromRoutine } from '../workout';
import { libraryDb, logSession } from '../testing/fixtures';

// Tests run in Europe/Madrid (jest.config.js): UTC+1 in winter.
const TODAY = '2026-12-11';
const BENCH = 1; // chest -> push
const INCLINE = 2;
const SET = [{ weightKg: 50, reps: 5 }];

describe('plans service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  async function makeRoutine(name: string, ids: number[] = [BENCH, INCLINE]): Promise<number> {
    return saveRoutine(db, {
      ...newRoutineEditor(),
      name,
      exercises: await editorItemsFor(db, ids),
    });
  }

  describe('planning', () => {
    it('planDay stores a routine plan with the routine name, or a sport plan', async () => {
      const r = await makeRoutine('Empuje');
      await planDay(db, TODAY, { routineId: r }, TODAY);
      await planDay(db, '2026-12-12', { sport: 'custom', customName: '  Surf ' }, TODAY);
      expect(await getPlanByDay(db, TODAY)).toMatchObject({
        routineId: r,
        routineName: 'Empuje',
        sport: null,
        status: null,
      });
      expect(await getPlanByDay(db, '2026-12-12')).toMatchObject({
        routineId: null,
        sport: 'custom',
        customName: 'Surf',
      });
    });

    it('planDay rejects past days, taken days, unknown routines and bad sports', async () => {
      const r = await makeRoutine('Empuje');
      await expect(planDay(db, '2026-12-10', { routineId: r }, TODAY)).rejects.toThrow();
      await planDay(db, '2026-12-15', { routineId: r }, TODAY);
      await expect(
        planDay(db, '2026-12-15', { sport: 'yoga', customName: null }, TODAY),
      ).rejects.toThrow();
      await expect(planDay(db, '2026-12-16', { routineId: 999 }, TODAY)).rejects.toThrow();
      await expect(
        planDay(db, '2026-12-16', { sport: 'custom', customName: '' }, TODAY),
      ).rejects.toThrow();
    });

    it('changePlan swaps the target and clears the stored status', async () => {
      const r = await makeRoutine('Empuje');
      await planDay(db, TODAY, { routineId: r }, TODAY);
      await skipPlan(db, TODAY, TODAY);
      await changePlan(db, TODAY, { sport: 'padel', customName: null }, TODAY);
      expect(await getPlanByDay(db, TODAY)).toMatchObject({
        routineId: null,
        routineName: null,
        sport: 'padel',
        customName: null,
        status: null,
      });
      await changePlan(db, TODAY, { routineId: r }, TODAY);
      expect(await getPlanByDay(db, TODAY)).toMatchObject({
        routineId: r,
        routineName: 'Empuje',
        sport: null,
      });
      await expect(changePlan(db, '2026-12-20', { routineId: r }, TODAY)).rejects.toThrow();
      await insertPlan(db, { day: '2026-12-01', routineId: r, routineName: 'Empuje' });
      await expect(
        changePlan(db, '2026-12-01', { sport: 'yoga', customName: null }, TODAY),
      ).rejects.toThrow();
      expect(await getPlanByDay(db, '2026-12-01')).toMatchObject({ routineId: r, sport: null });
    });

    it('movePlan moves to a free day today or later; a taken or past day is an error', async () => {
      await planDay(db, '2026-12-15', { sport: 'yoga', customName: null }, TODAY);
      await planDay(db, '2026-12-16', { sport: 'padel', customName: null }, TODAY);
      await expect(movePlan(db, '2026-12-15', '2026-12-16', TODAY)).rejects.toThrow();
      await expect(movePlan(db, '2026-12-15', '2026-12-10', TODAY)).rejects.toThrow();
      await expect(movePlan(db, '2026-12-20', '2026-12-21', TODAY)).rejects.toThrow();
      await insertPlan(db, { day: '2026-12-01', sport: 'yoga' });
      await expect(movePlan(db, '2026-12-01', '2026-12-17', TODAY)).rejects.toThrow();
      expect(await getPlanByDay(db, '2026-12-01')).not.toBeNull();
      await movePlan(db, '2026-12-15', TODAY, TODAY);
      expect(await getPlanByDay(db, '2026-12-15')).toBeNull();
      expect(await getPlanByDay(db, TODAY)).toMatchObject({ sport: 'yoga' });
    });

    it('removePlan deletes the day plan', async () => {
      await planDay(db, TODAY, { sport: 'yoga', customName: null }, TODAY);
      await removePlan(db, TODAY);
      expect(await getPlanByDay(db, TODAY)).toBeNull();
    });
  });

  describe('status', () => {
    it('markPlanDone marks a routine plan done today or later on; sport plans have no "Ya lo hice"', async () => {
      const r = await makeRoutine('Empuje');
      await planDay(db, TODAY, { routineId: r }, TODAY);
      await markPlanDone(db, TODAY, TODAY);
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('done');
      // A missed past plan can still be marked done.
      await insertPlan(db, { day: '2026-12-01', routineId: r, routineName: 'Empuje' });
      expect((await getDayDetail(db, '2026-12-01', TODAY)).plan?.status).toBe('missed');
      await markPlanDone(db, '2026-12-01', TODAY);
      expect((await getDayDetail(db, '2026-12-01', TODAY)).plan?.status).toBe('done');
      // Not a future one.
      await planDay(db, '2026-12-12', { routineId: r }, TODAY);
      await expect(markPlanDone(db, '2026-12-12', TODAY)).rejects.toThrow();
      expect((await getPlanByDay(db, '2026-12-12'))?.status).toBeNull();
      // Not a sport plan, even on a past day.
      await insertPlan(db, { day: '2026-12-02', sport: 'yoga' });
      await expect(markPlanDone(db, '2026-12-02', TODAY)).rejects.toThrow();
      await expect(markPlanDone(db, '2026-12-03', TODAY)).rejects.toThrow(); // no plan
    });

    it('skipPlan works today and later, not on past days; undo works on any day', async () => {
      const r = await makeRoutine('Empuje');
      await planDay(db, '2026-12-14', { routineId: r }, TODAY);
      await skipPlan(db, '2026-12-14', TODAY);
      expect((await getPlanByDay(db, '2026-12-14'))?.status).toBe('skipped');
      await insertPlan(db, { day: '2026-12-01', routineId: r, routineName: 'Empuje' });
      await expect(skipPlan(db, '2026-12-01', TODAY)).rejects.toThrow();
      expect((await getPlanByDay(db, '2026-12-01'))?.status).toBeNull();
      await markPlanDone(db, '2026-12-01', TODAY);
      await undoPlanStatus(db, '2026-12-01');
      expect((await getDayDetail(db, '2026-12-01', TODAY)).plan?.status).toBe('missed');
    });

    it('skipPlan and undoPlanStatus; undo on a past day gives missed', async () => {
      const r = await makeRoutine('Empuje');
      await planDay(db, TODAY, { routineId: r }, TODAY);
      await skipPlan(db, TODAY, TODAY);
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('skipped');
      await undoPlanStatus(db, TODAY);
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('pending');
      expect((await getDayDetail(db, TODAY, '2026-12-12')).plan?.status).toBe('missed');
      await markPlanDone(db, TODAY, TODAY);
      expect((await getDayDetail(db, TODAY, '2026-12-12')).plan?.status).toBe('done');
    });

    it('a routine plan is fulfilled by a workout of it started from Rutinas', async () => {
      const r = await makeRoutine('Empuje');
      const other = await makeRoutine('Otra');
      await planDay(db, TODAY, { routineId: r }, TODAY);
      await logSession(db, BENCH, '2026-12-11T08:00:00.000Z', SET, other);
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('pending');
      await skipPlan(db, TODAY, TODAY);
      await startWorkoutFromRoutine(db, r, () => '2026-12-11T17:00:00.000Z');
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('skipped'); // unfinished
      await finishActiveWorkout(db, () => '2026-12-11T18:00:00.000Z');
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('done');
    });

    it('a sport plan is fulfilled by an activity of that sport', async () => {
      await planDay(db, TODAY, { sport: 'custom', customName: 'Surf' }, TODAY);
      await logActivity(
        db,
        { day: TODAY, sport: 'yoga', customName: null, durationMin: 30, note: null },
        TODAY,
      );
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('pending');
      await logActivity(
        db,
        { day: TODAY, sport: 'custom', customName: 'SÚRF', durationMin: 30, note: null },
        TODAY,
      );
      expect((await getDayDetail(db, TODAY, TODAY)).plan?.status).toBe('done');
    });

    it('getTodayPlan returns today plan only while pending', async () => {
      expect(await getTodayPlan(db, TODAY)).toBeNull();
      const r = await makeRoutine('Empuje');
      await planDay(db, TODAY, { routineId: r }, TODAY);
      expect(await getTodayPlan(db, TODAY)).toEqual({
        id: expect.any(Number),
        day: TODAY,
        status: 'pending',
        storedStatus: null,
        kind: 'routine',
        title: 'Empuje',
        family: 'push',
        routineId: r,
        sport: null,
        exerciseCount: 2,
        canCopyRoutine: false,
      });
      await skipPlan(db, TODAY, TODAY);
      expect(await getTodayPlan(db, TODAY)).toBeNull();
      expect((await getDayDetail(db, TODAY, TODAY)).plan).toMatchObject({
        status: 'skipped',
        storedStatus: 'skipped',
      });
      await undoPlanStatus(db, TODAY);
      await logSession(db, BENCH, '2026-12-11T09:00:00.000Z', SET, r);
      expect(await getTodayPlan(db, TODAY)).toBeNull();
    });

    it('a sport plan view has its sport as title and no family', async () => {
      await planDay(db, TODAY, { sport: 'padel', customName: null }, TODAY);
      expect(await getTodayPlan(db, TODAY)).toMatchObject({
        kind: 'sport',
        title: 'padel',
        family: null,
        routineId: null,
        sport: { sport: 'padel', customName: null },
        exerciseCount: 0,
        canCopyRoutine: false,
      });
    });
  });

  describe('routines and plans', () => {
    it('renaming a routine renames its plans; duplicating does not', async () => {
      const r = await makeRoutine('Empuje');
      await planDay(db, TODAY, { routineId: r }, TODAY);
      await duplicateRoutineNamed(db, r, '(copia)');
      await saveRoutine(db, { ...(await getRoutineEditor(db, r)), name: 'Empuje fuerte' });
      expect((await getPlanByDay(db, TODAY))?.routineName).toBe('Empuje fuerte');
    });

    it('deleting a routine drops today and future plans and snapshots past ones (review focus 3)', async () => {
      const r = await makeRoutine('Empuje');
      const keep = await makeRoutine('Otra', [BENCH]);
      // Past plans cannot be created through planDay; write them as if made earlier.
      await insertPlan(db, { day: '2026-12-05', routineId: r, routineName: 'Empuje' });
      await insertPlan(db, { day: '2026-12-06', routineId: r, routineName: 'Empuje' });
      await insertPlan(db, { day: '2026-12-07', routineId: keep, routineName: 'Otra' });
      await planDay(db, TODAY, { routineId: r }, TODAY);
      await planDay(db, '2026-12-20', { routineId: r }, TODAY);
      const model = await getRoutineEditor(db, r);

      await deleteRoutine(db, r, TODAY);

      expect(await getPlanByDay(db, TODAY)).toBeNull();
      expect(await getPlanByDay(db, '2026-12-20')).toBeNull();
      expect(await getPlanByDay(db, '2026-12-07')).toMatchObject({
        routineId: keep,
        routineSnapshot: null,
      });
      const past = await getPlanByDay(db, '2026-12-05');
      expect(past).toMatchObject({ routineId: null, routineName: 'Empuje' });
      expect(JSON.parse(past!.routineSnapshot!)).toEqual({
        name: 'Empuje',
        exercises: model.exercises,
      });
      expect((await getDayDetail(db, '2026-12-05', TODAY)).plan).toMatchObject({
        kind: 'routine',
        title: 'Empuje',
        family: 'push',
        routineId: null,
        exerciseCount: 2,
        canCopyRoutine: true,
        status: 'missed',
      });

      // "Copiar rutina" recreates it, skipping exercises that no longer exist.
      await db.run('DELETE FROM exercises WHERE id = ?', [INCLINE]);
      const copy = await copyRoutineFromPlan(db, '2026-12-05');
      const recreated = await getRoutineEditor(db, copy);
      expect(recreated.name).toBe('Empuje');
      expect(recreated.exercises.map((e) => e.exerciseId)).toEqual([BENCH]);
      expect((await listRoutineSummaries(db)).map((s) => s.name).sort()).toEqual([
        'Empuje',
        'Otra',
      ]);
      await expect(copyRoutineFromPlan(db, '2026-12-07')).rejects.toThrow();
      // Once a routine with that name exists (any case), it cannot be copied again.
      expect((await getDayDetail(db, '2026-12-05', TODAY)).plan?.canCopyRoutine).toBe(false);
      expect((await getDayDetail(db, '2026-12-06', TODAY)).plan?.canCopyRoutine).toBe(false);
    });

    it('a deleted-routine past plan is done when any workout finished that day', async () => {
      const r = await makeRoutine('Empuje');
      await insertPlan(db, { day: '2026-12-05', routineId: r, routineName: 'Empuje' });
      await insertPlan(db, { day: '2026-12-06', routineId: r, routineName: 'Empuje' });
      await deleteRoutine(db, r, TODAY);
      await startEmptyWorkout(db, () => '2026-12-05T10:00:00.000Z');
      await finishActiveWorkout(db, () => '2026-12-05T11:00:00.000Z');
      expect((await getDayDetail(db, '2026-12-05', TODAY)).plan?.status).toBe('done');
      expect((await getDayDetail(db, '2026-12-06', TODAY)).plan?.status).toBe('missed');
    });
  });

  describe('getDayDetail', () => {
    it('lists the local day workouts and activities, with no plan', async () => {
      const r = await makeRoutine('Empuje');
      const late = await logSession(db, BENCH, '2026-12-10T23:30:00.000Z', SET); // 00:30 local
      const morning = await logSession(db, BENCH, '2026-12-11T09:00:00.000Z', SET, r);
      await db.run('UPDATE workouts SET finished_at = ? WHERE id = ?', [
        '2026-12-11T10:05:40.000Z',
        morning,
      ]);
      await logSession(db, BENCH, '2026-12-10T22:30:00.000Z', SET); // 23:30 local, the 10th
      await startEmptyWorkout(db, () => '2026-12-11T12:00:00.000Z'); // in progress
      await logActivity(
        db,
        { day: TODAY, sport: 'running', customName: null, durationMin: 25, note: null },
        TODAY,
      );
      const detail = await getDayDetail(db, TODAY, TODAY);
      expect(detail.day).toBe(TODAY);
      expect(detail.plan).toBeNull();
      expect(detail.workouts).toEqual([
        {
          id: late,
          name: null,
          startedAt: '2026-12-10T23:30:00.000Z',
          durationMin: 0,
          exerciseCount: 1,
          family: 'push',
        },
        {
          id: morning,
          name: 'Empuje',
          startedAt: '2026-12-11T09:00:00.000Z',
          durationMin: 66,
          exerciseCount: 1,
          family: 'push',
        },
      ]);
      expect(detail.activities.map((a) => a.sport)).toEqual(['running']);
    });
  });
});
