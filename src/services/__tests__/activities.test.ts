/** @jest-environment node */
import type { TestDatabase } from '../../db/testing/testDb';
import { getExerciseHistory } from '../../db/workoutRepo';
import {
  customSports,
  defaultDurationFor,
  editActivity,
  logActivity,
  removeActivity,
} from '../activities';
import { getDayDetail } from '../plans';
import { listRecords } from '../records';
import { getExerciseStatsView } from '../stats';
import { libraryDb, logSession } from '../testing/fixtures';

const TODAY = '2026-12-11';
const BENCH = 1;

function input(patch: Partial<Parameters<typeof logActivity>[1]> = {}) {
  return {
    day: TODAY,
    sport: 'football' as const,
    customName: null,
    durationMin: 90,
    note: null,
    ...patch,
  };
}

describe('activities service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  it('logActivity stores an activity that shows on its day', async () => {
    const id = await logActivity(db, input({ note: '  partido  ' }), TODAY);
    const detail = await getDayDetail(db, TODAY, TODAY);
    expect(detail.activities).toEqual([
      {
        id,
        day: TODAY,
        sport: 'football',
        customName: null,
        durationMin: 90,
        note: 'partido',
      },
    ]);
  });

  it('logActivity accepts past days and rejects future days and bad values', async () => {
    await expect(logActivity(db, input({ day: '2026-12-01' }), TODAY)).resolves.toBeGreaterThan(0);
    await expect(logActivity(db, input({ day: '2026-12-12' }), TODAY)).rejects.toThrow();
    await expect(logActivity(db, input({ day: '11/12/2026' }), TODAY)).rejects.toThrow();
    await expect(logActivity(db, input({ durationMin: 4 }), TODAY)).rejects.toThrow();
    await expect(logActivity(db, input({ durationMin: 601 }), TODAY)).rejects.toThrow();
    await expect(logActivity(db, input({ durationMin: 12.5 }), TODAY)).rejects.toThrow();
    await expect(
      logActivity(db, input({ sport: 'chess' as unknown as 'football' }), TODAY),
    ).rejects.toThrow();
    await expect(logActivity(db, input({ note: 'x'.repeat(141) }), TODAY)).rejects.toThrow();
    await expect(
      logActivity(db, input({ sport: 'custom', customName: '   ' }), TODAY),
    ).rejects.toThrow();
    await expect(
      logActivity(db, input({ sport: 'custom', customName: 'x'.repeat(41) }), TODAY),
    ).rejects.toThrow();
  });

  it('custom names are cleaned and reuse an earlier spelling; fixed sports drop the name', async () => {
    await logActivity(db, input({ sport: 'custom', customName: '  Surf  de   remo ' }), TODAY);
    await logActivity(db, input({ sport: 'custom', customName: 'SURF DE REMO' }), TODAY);
    await logActivity(db, input({ sport: 'padel', customName: 'ignored' }), TODAY);
    const { activities } = await getDayDetail(db, TODAY, TODAY);
    expect(activities.map((a) => [a.sport, a.customName])).toEqual([
      ['custom', 'Surf de remo'],
      ['custom', 'Surf de remo'],
      ['padel', null],
    ]);
  });

  it('editActivity changes sport, duration and note, validating them', async () => {
    const id = await logActivity(db, input({ note: 'a' }), TODAY);
    await editActivity(db, id, { sport: 'custom', customName: 'Surf', durationMin: 45, note: '' });
    expect((await getDayDetail(db, TODAY, TODAY)).activities[0]).toMatchObject({
      sport: 'custom',
      customName: 'Surf',
      durationMin: 45,
      note: null,
    });
    await editActivity(db, id, { sport: 'yoga' });
    expect((await getDayDetail(db, TODAY, TODAY)).activities[0]).toMatchObject({
      sport: 'yoga',
      customName: null,
      durationMin: 45,
    });
    await expect(editActivity(db, id, { durationMin: 700 })).rejects.toThrow();
    await expect(editActivity(db, 999, { durationMin: 30 })).rejects.toThrow();
  });

  it('removeActivity deletes it', async () => {
    const id = await logActivity(db, input(), TODAY);
    await removeActivity(db, id);
    expect((await getDayDetail(db, TODAY, TODAY)).activities).toEqual([]);
  });

  it('defaultDurationFor is the last duration for that sport, or 60', async () => {
    expect(await defaultDurationFor(db, { sport: 'football', customName: null })).toBe(60);
    await logActivity(db, input({ day: '2026-12-01', durationMin: 90 }), TODAY);
    await logActivity(db, input({ day: '2026-12-05', durationMin: 75 }), TODAY);
    await logActivity(db, input({ day: '2026-12-03', durationMin: 30 }), TODAY);
    expect(await defaultDurationFor(db, { sport: 'football', customName: null })).toBe(75);
    await logActivity(db, input({ sport: 'custom', customName: 'Surf', durationMin: 120 }), TODAY);
    expect(await defaultDurationFor(db, { sport: 'custom', customName: 'súrf' })).toBe(120);
    expect(await defaultDurationFor(db, { sport: 'custom', customName: 'Remo' })).toBe(60);
  });

  it('customSports lists distinct custom names, most recent first', async () => {
    expect(await customSports(db)).toEqual([]);
    await logActivity(db, input({ day: '2026-12-01', sport: 'custom', customName: 'Surf' }), TODAY);
    await logActivity(db, input({ day: '2026-12-03', sport: 'custom', customName: 'Remo' }), TODAY);
    await logActivity(db, input({ day: '2026-12-04', sport: 'custom', customName: 'surf' }), TODAY);
    await logActivity(db, input({ day: '2026-12-05' }), TODAY);
    expect(await customSports(db)).toEqual(['Surf', 'Remo']);
  });

  it('activities never reach exercise stats, records or overload inputs (review focus 5)', async () => {
    await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 80, reps: 8 }]);
    await logSession(db, BENCH, '2026-12-04T10:00:00.000Z', [{ weightKg: 82.5, reps: 8 }]);
    const now = () => '2026-12-11T12:00:00.000Z';
    const before = {
      stats: await getExerciseStatsView(db, BENCH, now),
      records: await listRecords(db),
      history: await getExerciseHistory(db, BENCH, null),
    };
    await logActivity(db, input({ day: '2026-12-04', durationMin: 120 }), TODAY);
    await logActivity(db, input({ sport: 'custom', customName: 'Press de banca' }), TODAY);
    expect({
      stats: await getExerciseStatsView(db, BENCH, now),
      records: await listRecords(db),
      history: await getExerciseHistory(db, BENCH, null),
    }).toEqual(before);
  });
});
