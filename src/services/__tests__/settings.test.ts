/** @jest-environment node */
import { createTestDatabase, type TestDatabase } from '../../db/testing/testDb';
import { migrate } from '../../db/migrations';
import { setSetting } from '../../db/settingsRepo';
import {
  DEFAULT_APP_SETTINGS,
  clearRestTimer,
  extendRestTimer,
  getAppSettings,
  getRestEndsAt,
  getRestTimer,
  setRestEndsAt,
  startRestTimer,
  updateAppSettings,
} from '../settings';

describe('settings service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = createTestDatabase();
    await migrate(db);
  });
  afterEach(() => db.close());

  it('returns the defaults when nothing is stored', async () => {
    expect(await getAppSettings(db)).toEqual({ weightStepKg: 2.5, defaultRestS: 90, unit: 'kg' });
    expect(DEFAULT_APP_SETTINGS).toEqual({ weightStepKg: 2.5, defaultRestS: 90, unit: 'kg' });
  });

  it('merges stored values over the defaults and ignores invalid ones', async () => {
    await setSetting(db, 'weight_step_kg', 1.25);
    await setSetting(db, 'default_rest_s', -5);
    await setSetting(db, 'unit', 'stone');
    expect(await getAppSettings(db)).toEqual({ weightStepKg: 1.25, defaultRestS: 90, unit: 'kg' });
  });

  it('updateAppSettings stores only the given fields', async () => {
    const next = await updateAppSettings(db, { defaultRestS: 120, unit: 'lb' });
    expect(next).toEqual({ weightStepKg: 2.5, defaultRestS: 120, unit: 'lb' });
    expect(await getAppSettings(db)).toEqual(next);
  });

  it('stores and clears the rest end time', async () => {
    expect(await getRestEndsAt(db)).toBeNull();
    await setRestEndsAt(db, '2026-12-10T10:01:30.000Z');
    expect(await getRestEndsAt(db)).toBe('2026-12-10T10:01:30.000Z');
    await setRestEndsAt(db, null);
    expect(await getRestEndsAt(db)).toBeNull();
  });

  describe('rest timer', () => {
    const at = (iso: string) => () => iso;

    it('starts a timer that ends restS seconds from now and remembers its length', async () => {
      expect(await getRestTimer(db)).toBeNull();
      const timer = await startRestTimer(db, 90, at('2026-12-10T10:00:00.000Z'));
      expect(timer).toEqual({ endsAt: '2026-12-10T10:01:30.000Z', totalS: 90 });
      expect(await getRestTimer(db)).toEqual(timer);
      expect(await getRestEndsAt(db)).toBe('2026-12-10T10:01:30.000Z');
    });

    it('starting again replaces the previous timer', async () => {
      await startRestTimer(db, 90, at('2026-12-10T10:00:00.000Z'));
      const timer = await startRestTimer(db, 60, at('2026-12-10T10:00:30.000Z'));
      expect(timer).toEqual({ endsAt: '2026-12-10T10:01:30.000Z', totalS: 60 });
      expect(await getRestTimer(db)).toEqual(timer);
    });

    it('extends a running timer and its length', async () => {
      await startRestTimer(db, 90, at('2026-12-10T10:00:00.000Z'));
      const timer = await extendRestTimer(db, 15, at('2026-12-10T10:01:00.000Z'));
      expect(timer).toEqual({ endsAt: '2026-12-10T10:01:45.000Z', totalS: 105 });
      expect(await getRestTimer(db)).toEqual(timer);
    });

    it('does not extend a timer that already ended or does not exist', async () => {
      expect(await extendRestTimer(db, 15, at('2026-12-10T10:00:00.000Z'))).toBeNull();
      await startRestTimer(db, 30, at('2026-12-10T10:00:00.000Z'));
      expect(await extendRestTimer(db, 15, at('2026-12-10T10:00:30.000Z'))).toBeNull();
      expect(await getRestTimer(db)).toEqual({ endsAt: '2026-12-10T10:00:30.000Z', totalS: 30 });
    });

    it('clears the timer (also through setRestEndsAt(null))', async () => {
      await startRestTimer(db, 90, at('2026-12-10T10:00:00.000Z'));
      await clearRestTimer(db);
      expect(await getRestTimer(db)).toBeNull();
      await startRestTimer(db, 90, at('2026-12-10T10:00:00.000Z'));
      await setRestEndsAt(db, null);
      expect(await getRestTimer(db)).toBeNull();
      expect(await db.get("SELECT COUNT(*) AS n FROM settings WHERE key LIKE 'rest_%'")).toEqual({
        n: 0,
      });
    });

    it('falls back to the remaining time when the length is missing or invalid', async () => {
      await setRestEndsAt(db, '2026-12-10T10:01:30.000Z');
      expect(await getRestTimer(db)).toEqual({ endsAt: '2026-12-10T10:01:30.000Z', totalS: null });
      await setSetting(db, 'rest_total_s', 'x');
      expect((await getRestTimer(db))?.totalS).toBeNull();
    });

    it('ignores a stored end time that is not a valid date', async () => {
      await setSetting(db, 'rest_ends_at', 'tomorrow');
      expect(await getRestTimer(db)).toBeNull();
    });

    it('rejects a non-positive rest', async () => {
      await expect(startRestTimer(db, 0)).rejects.toThrow();
    });
  });
});
