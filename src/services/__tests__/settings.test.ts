/** @jest-environment node */
import { createTestDatabase, type TestDatabase } from '../../db/testing/testDb';
import { migrate } from '../../db/migrations';
import { setSetting } from '../../db/settingsRepo';
import {
  DEFAULT_APP_SETTINGS,
  LB_STEP_KG,
  defaultWeightStepKg,
  getAppSettings,
  updateAppSettings,
} from '../settings';

const DEFAULTS = {
  weightStepKg: 2.5,
  unit: 'kg',
  bodyWeightKg: null,
  heightCm: null,
  language: 'system',
};

describe('settings service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = createTestDatabase();
    await migrate(db);
  });
  afterEach(() => db.close());

  it('returns the defaults when nothing is stored', async () => {
    expect(await getAppSettings(db)).toEqual(DEFAULTS);
    expect(DEFAULT_APP_SETTINGS).toEqual(DEFAULTS);
  });

  it('the default step is 2.5 kg, or exactly 5 lb', () => {
    expect(LB_STEP_KG).toBe(2.26796185);
    expect(defaultWeightStepKg('kg')).toBe(2.5);
    expect(defaultWeightStepKg('lb')).toBe(LB_STEP_KG);
  });

  it('merges stored values over the defaults and ignores invalid ones', async () => {
    await setSetting(db, 'weight_step_kg', 1.25);
    await setSetting(db, 'unit', 'stone');
    await setSetting(db, 'body_weight_kg', -70);
    await setSetting(db, 'height_cm', 'tall');
    await setSetting(db, 'language', 'fr');
    expect(await getAppSettings(db)).toEqual({ ...DEFAULTS, weightStepKg: 1.25 });

    await setSetting(db, 'weight_step_kg', 0);
    await setSetting(db, 'body_weight_kg', 80.5);
    await setSetting(db, 'height_cm', 178);
    await setSetting(db, 'language', 'en');
    expect(await getAppSettings(db)).toEqual({
      ...DEFAULTS,
      bodyWeightKg: 80.5,
      heightCm: 178,
      language: 'en',
    });
  });

  it('a stored lb unit with no stored step uses the lb default step', async () => {
    await setSetting(db, 'unit', 'lb');
    expect(await getAppSettings(db)).toEqual({ ...DEFAULTS, unit: 'lb', weightStepKg: LB_STEP_KG });
  });

  it('updateAppSettings stores only the given fields; null clears body data', async () => {
    let next = await updateAppSettings(db, { bodyWeightKg: 75, heightCm: 180, language: 'es' });
    expect(next).toEqual({ ...DEFAULTS, bodyWeightKg: 75, heightCm: 180, language: 'es' });
    expect(await getAppSettings(db)).toEqual(next);
    next = await updateAppSettings(db, { bodyWeightKg: null });
    expect(next).toEqual({ ...DEFAULTS, heightCm: 180, language: 'es' });
  });

  it('updateAppSettings rejects invalid values and stores nothing', async () => {
    await expect(updateAppSettings(db, { weightStepKg: 0 })).rejects.toThrow(RangeError);
    await expect(updateAppSettings(db, { bodyWeightKg: -1 })).rejects.toThrow(RangeError);
    await expect(updateAppSettings(db, { heightCm: Number.NaN })).rejects.toThrow(RangeError);
    await expect(updateAppSettings(db, { heightCm: 170, language: 'fr' as 'es' })).rejects.toThrow(
      RangeError,
    );
    await expect(updateAppSettings(db, { unit: 'stone' as 'kg' })).rejects.toThrow(RangeError);
    expect(await getAppSettings(db)).toEqual(DEFAULTS);
  });

  it('changing the unit moves a default step to the new unit default', async () => {
    let s = await updateAppSettings(db, { unit: 'lb' });
    expect(s).toMatchObject({ unit: 'lb', weightStepKg: LB_STEP_KG });
    s = await updateAppSettings(db, { unit: 'kg' });
    expect(s).toMatchObject({ unit: 'kg', weightStepKg: 2.5 });
  });

  it('changing the unit keeps a custom step, and an explicit step wins', async () => {
    await updateAppSettings(db, { weightStepKg: 1.25 });
    expect(await updateAppSettings(db, { unit: 'lb' })).toMatchObject({
      unit: 'lb',
      weightStepKg: 1.25,
    });
    expect(await updateAppSettings(db, { unit: 'kg', weightStepKg: 5 })).toMatchObject({
      unit: 'kg',
      weightStepKg: 5,
    });
    // Same unit again: the step is left alone even if it is the other unit's default.
    await updateAppSettings(db, { weightStepKg: LB_STEP_KG });
    expect(await updateAppSettings(db, { unit: 'kg' })).toMatchObject({
      weightStepKg: LB_STEP_KG,
    });
  });
});
