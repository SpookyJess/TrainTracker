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
  platesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  platesLb: [45, 35, 25, 10, 5, 2.5],
  barWeightKg: 20,
  barWeightLb: 45,
  weeklyGoal: 3,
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

  describe('gym settings (plates and bar)', () => {
    it('stores each unit separately and reads them back largest first, deduplicated', async () => {
      const s = await updateAppSettings(db, {
        platesKg: [1.25, 20, 5, 20, 10],
        barWeightKg: 15,
      });
      expect(s).toMatchObject({
        platesKg: [20, 10, 5, 1.25],
        barWeightKg: 15,
        platesLb: DEFAULTS.platesLb,
        barWeightLb: 45,
      });
      const t = await updateAppSettings(db, { platesLb: [25, 45], barWeightLb: 35 });
      expect(t).toMatchObject({ platesKg: [20, 10, 5, 1.25], platesLb: [45, 25], barWeightLb: 35 });
      expect(await getAppSettings(db)).toEqual(t);
    });

    it('switching the unit keeps both choices', async () => {
      await updateAppSettings(db, { platesKg: [20, 10], platesLb: [45, 10] });
      await updateAppSettings(db, { unit: 'lb' });
      await updateAppSettings(db, { unit: 'kg' });
      expect(await getAppSettings(db)).toMatchObject({ platesKg: [20, 10], platesLb: [45, 10] });
    });

    it('an empty plate set is allowed (bar only)', async () => {
      expect(await updateAppSettings(db, { platesKg: [] })).toMatchObject({ platesKg: [] });
    });

    it('rejects invalid plates or bars and stores nothing', async () => {
      await expect(updateAppSettings(db, { platesKg: [20, 0] })).rejects.toThrow(RangeError);
      await expect(updateAppSettings(db, { platesLb: [45, Number.NaN] })).rejects.toThrow(
        RangeError,
      );
      await expect(updateAppSettings(db, { platesKg: 20 as unknown as number[] })).rejects.toThrow(
        RangeError,
      );
      await expect(updateAppSettings(db, { barWeightKg: 0 })).rejects.toThrow(RangeError);
      await expect(updateAppSettings(db, { barWeightLb: -45 })).rejects.toThrow(RangeError);
      expect(await getAppSettings(db)).toEqual(DEFAULTS);
    });

    it('invalid stored values fall back to the defaults', async () => {
      await setSetting(db, 'plates_kg', [20, 'x']);
      await setSetting(db, 'plates_lb', 'all');
      await setSetting(db, 'bar_weight_kg', 0);
      await setSetting(db, 'bar_weight_lb', null);
      expect(await getAppSettings(db)).toEqual(DEFAULTS);
    });

    it('the returned plate arrays are copies (the defaults cannot be mutated)', async () => {
      const s = await getAppSettings(db);
      s.platesKg.push(99);
      expect(DEFAULT_APP_SETTINGS.platesKg).toEqual(DEFAULTS.platesKg);
      expect((await getAppSettings(db)).platesKg).toEqual(DEFAULTS.platesKg);
    });
  });

  describe('weeklyGoal', () => {
    it('defaults to 3 and stores 1..7', async () => {
      expect((await getAppSettings(db)).weeklyGoal).toBe(3);
      expect((await updateAppSettings(db, { weeklyGoal: 7 })).weeklyGoal).toBe(7);
      expect((await updateAppSettings(db, { weeklyGoal: 1 })).weeklyGoal).toBe(1);
    });

    it('rejects 0, 8 and non-integers and stores nothing', async () => {
      for (const bad of [0, 8, 2.5, Number.NaN]) {
        await expect(updateAppSettings(db, { weeklyGoal: bad })).rejects.toThrow(RangeError);
      }
      expect((await getAppSettings(db)).weeklyGoal).toBe(3);
    });

    it('clamps stored values to 1..7 and ignores non-integers', async () => {
      await setSetting(db, 'weekly_goal', 12);
      expect((await getAppSettings(db)).weeklyGoal).toBe(7);
      await setSetting(db, 'weekly_goal', 0);
      expect((await getAppSettings(db)).weeklyGoal).toBe(1);
      await setSetting(db, 'weekly_goal', 2.5);
      expect((await getAppSettings(db)).weeklyGoal).toBe(3);
      await setSetting(db, 'weekly_goal', 'x');
      expect((await getAppSettings(db)).weeklyGoal).toBe(3);
    });
  });
});
