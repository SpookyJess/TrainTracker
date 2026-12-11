/** @jest-environment node */
import { insertPlan } from '../../db/planRepo';
import type { TestDatabase } from '../../db/testing/testDb';
import { logActivity } from '../activities';
import { getConsistency, getMonthCalendar } from '../consistency';
import { markPlanDone, planDay } from '../plans';
import { editorItemsFor, newRoutineEditor, saveRoutine } from '../routines';
import { listTrainedDays, startEmptyWorkout } from '../workout';
import { libraryDb, logSession } from '../testing/fixtures';

// Tests run in Europe/Madrid (jest.config.js): UTC+1 in winter.
const TODAY = '2026-12-11'; // a Friday; week Mon 7 - Sun 13
const BENCH = 1; // push
const SET = [{ weightKg: 50, reps: 5 }];

describe('consistency service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  async function legs(): Promise<number> {
    return (await db.get<{ id: number }>(
      "SELECT id FROM exercises WHERE muscle_group = 'legs' ORDER BY id LIMIT 1",
    ))!.id;
  }

  /** A finished workout from `start` lasting `minutes` (plus some seconds, rounded down). */
  async function workout(start: string, minutes: number, exerciseId = BENCH, routineId?: number) {
    const id = await logSession(db, exerciseId, start, SET, routineId ?? null);
    const end = new Date(Date.parse(start) + minutes * 60_000 + 40_000).toISOString();
    await db.run('UPDATE workouts SET finished_at = ? WHERE id = ?', [end, id]);
    return id;
  }

  async function activity(day: string, durationMin: number, sport: 'football' | 'yoga' = 'yoga') {
    return logActivity(db, { day, sport, customName: null, durationMin, note: null }, TODAY);
  }

  async function routine(name: string, ids: number[]): Promise<number> {
    return saveRoutine(db, {
      ...newRoutineEditor(),
      name,
      exercises: await editorItemsFor(db, ids),
    });
  }

  describe('getConsistency', () => {
    it('is all zeros with no data', async () => {
      expect(await getConsistency(db, TODAY, 3)).toEqual({
        week: { days: 0, goal: 3, minutes: 0 },
        month: { days: 0, minutes: 0, gymMinutes: 0, otherMinutes: 0 },
        year: { days: 0, minutes: 0 },
        streak: { current: 0, best: 0 },
      });
    });

    it('mixes gym, activities and done plans into days and minutes', async () => {
      const r = await routine('Empuje', [BENCH]);
      await workout('2026-12-08T10:00:00.000Z', 65); // Tue: gym 65
      await workout('2026-12-09T18:00:00.000Z', 30); // Wed: gym 30 ...
      await activity('2026-12-09', 45); // ... and 45 of activity: still one day
      await insertPlan(db, { day: '2026-12-10', routineId: r, routineName: 'Empuje' });
      await markPlanDone(db, '2026-12-10'); // Thu: a day, no minutes
      await activity('2026-12-01', 60); // this month, earlier week
      await workout('2026-03-01T10:00:00.000Z', 40); // this year
      await activity('2025-12-30', 50); // last year
      await startEmptyWorkout(db, () => '2026-12-11T09:00:00.000Z'); // in progress: ignored
      await insertPlan(db, { day: '2026-12-12', routineId: r, status: 'done' }); // future: ignored
      await planDay(db, '2026-12-13', { sport: 'padel', customName: null }, TODAY); // pending

      expect(await getConsistency(db, TODAY, 3)).toEqual({
        week: { days: 3, goal: 3, minutes: 140 },
        month: { days: 4, minutes: 200, gymMinutes: 95, otherMinutes: 105 },
        year: { days: 5, minutes: 240 },
        streak: { current: 1, best: 1 },
      });
      expect((await getConsistency(db, TODAY, 1)).streak).toEqual({ current: 2, best: 2 });
      // The streak covers all history, across the year boundary: weeks of 29 Dec 2025,
      // 5 Jan and 12 Jan 2026 met in a row.
      await activity('2026-01-05', 30);
      await activity('2026-01-12', 30);
      expect((await getConsistency(db, TODAY, 1)).streak).toEqual({ current: 2, best: 3 });
    });

    it('a day with gym and an activity counts once (review focus 1)', async () => {
      await workout('2026-12-09T10:00:00.000Z', 30);
      await activity('2026-12-09', 45);
      const c = await getConsistency(db, TODAY, 2);
      expect(c.week.days).toBe(1);
      expect(c.streak).toEqual({ current: 0, best: 0 });
      const rack = await listTrainedDays(
        db,
        new Date(2026, 11, 7).toISOString(),
        new Date(2026, 11, 14).toISOString(),
        TODAY,
      );
      expect(rack).toEqual([
        { day: '2026-12-09', gym: true, family: 'push', activity: true, plan: null },
      ]);
      const month = await getMonthCalendar(db, 2026, 11, TODAY);
      expect(Object.keys(month)).toEqual(['9']);
      expect(month[9]).toEqual({ gym: true, gymFamily: 'push', activity: true, plan: null });
    });
  });

  describe('getMonthCalendar', () => {
    it('reports gym, activity and plan per day of the month', async () => {
      const legsId = await legs();
      const legDay = await routine('Pierna', [legsId]);
      await workout('2026-12-02T10:00:00.000Z', 30, legsId);
      await workout('2026-11-30T23:30:00.000Z', 30); // 00:30 local on 1 Dec
      await activity('2026-12-03', 30);
      await insertPlan(db, { day: '2026-12-04', routineId: legDay, routineName: 'Pierna' });
      await planDay(db, '2026-12-20', { routineId: legDay }, TODAY);
      await planDay(db, '2026-12-21', { sport: 'yoga', customName: null }, TODAY);
      await insertPlan(db, { day: '2026-12-05', sport: 'yoga', status: 'skipped' });
      await activity('2026-11-29', 30); // other month

      expect(await getMonthCalendar(db, 2026, 11, TODAY)).toEqual({
        1: { gym: true, gymFamily: 'push', activity: false, plan: null },
        2: { gym: true, gymFamily: 'legs', activity: false, plan: null },
        3: { gym: false, gymFamily: null, activity: true, plan: null },
        4: {
          gym: false,
          gymFamily: null,
          activity: false,
          plan: { status: 'missed', family: 'legs', kind: 'routine' },
        },
        5: {
          gym: false,
          gymFamily: null,
          activity: false,
          plan: { status: 'skipped', family: null, kind: 'sport' },
        },
        20: {
          gym: false,
          gymFamily: null,
          activity: false,
          plan: { status: 'pending', family: 'legs', kind: 'routine' },
        },
        21: {
          gym: false,
          gymFamily: null,
          activity: false,
          plan: { status: 'pending', family: null, kind: 'sport' },
        },
      });
    });
  });

  describe('listTrainedDays (week rack)', () => {
    it('adds activity days and the week plans', async () => {
      await workout('2026-12-07T10:00:00.000Z', 30);
      await activity('2026-12-08', 30);
      await planDay(db, '2026-12-13', { sport: 'padel', customName: null }, TODAY);
      await planDay(db, '2026-12-14', { sport: 'padel', customName: null }, TODAY); // next week
      expect(
        await listTrainedDays(
          db,
          new Date(2026, 11, 7).toISOString(),
          new Date(2026, 11, 14).toISOString(),
          TODAY,
        ),
      ).toEqual([
        { day: '2026-12-07', gym: true, family: 'push', activity: false, plan: null },
        { day: '2026-12-08', gym: false, family: null, activity: true, plan: null },
        {
          day: '2026-12-13',
          gym: false,
          family: null,
          activity: false,
          plan: { status: 'pending', family: null, kind: 'sport' },
        },
      ]);
    });
  });
});
