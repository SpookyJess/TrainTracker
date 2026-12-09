/** @jest-environment node */
import { createTestDatabase, type TestDatabase } from '../../db/testing/testDb';
import { migrate } from '../../db/migrations';
import { setSetting } from '../../db/settingsRepo';
import {
  DEFAULT_APP_SETTINGS,
  getAppSettings,
  getRestEndsAt,
  setRestEndsAt,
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
});
