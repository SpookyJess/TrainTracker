import { getSetting, setSetting } from '../db/settingsRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import type { WeightUnit } from '../domain/types';

/** A language the app is shown in. */
export type Language = 'es' | 'en';

/** The stored language choice: 'system' follows the device. */
export type LanguageSetting = 'system' | Language;

/** User preferences the screens need. Weights are always stored in kg; `unit` is display only. */
export interface AppSettings {
  /** Step of the weight −/+ buttons, in kg. */
  weightStepKg: number;
  unit: WeightUnit;
  /** Body data for the profile (BMI); null when not set. */
  bodyWeightKg: number | null;
  heightCm: number | null;
  /** 'system' follows the device language. */
  language: LanguageSetting;
}

/** 5 lb in kg, exactly (1 lb = 0.45359237 kg). */
export const LB_STEP_KG = 2.26796185;
const KG_STEP_KG = 2.5;

/** Default step of the weight −/+ buttons for a unit, in kg: 2.5 kg or 5 lb. */
export function defaultWeightStepKg(unit: WeightUnit): number {
  return unit === 'lb' ? LB_STEP_KG : KG_STEP_KG;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  weightStepKg: KG_STEP_KG,
  unit: 'kg',
  bodyWeightKg: null,
  heightCm: null,
  language: 'system',
};

/** Keys in the settings table. (The old `default_rest_s` key, if stored, is ignored.) */
export const SETTING_KEYS = {
  weightStepKg: 'weight_step_kg',
  unit: 'unit',
  bodyWeightKg: 'body_weight_kg',
  heightCm: 'height_cm',
  language: 'language',
} as const satisfies Record<keyof AppSettings, string>;

const MISSING = Symbol('missing');

function isPositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isUnit(value: unknown): value is WeightUnit {
  return value === 'kg' || value === 'lb';
}

function isLanguage(value: unknown): value is LanguageSetting {
  return value === 'system' || value === 'es' || value === 'en';
}

/** Whether `value` is valid for the field (positive numbers; null allowed for body data). */
function isValid(key: keyof AppSettings, value: unknown): boolean {
  switch (key) {
    case 'weightStepKg':
      return isPositive(value);
    case 'unit':
      return isUnit(value);
    case 'bodyWeightKg':
    case 'heightCm':
      return value === null || isPositive(value);
    case 'language':
      return isLanguage(value);
  }
}

function sameStep(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-9;
}

/**
 * The defaults merged with the stored values; invalid stored values fall back to the default.
 * With no (valid) stored step, the step is the default of the stored unit.
 */
export async function getAppSettings(db: SqlDatabase): Promise<AppSettings> {
  const d = DEFAULT_APP_SETTINGS;
  const read = (key: keyof AppSettings) =>
    getSetting<unknown>(db, SETTING_KEYS[key], MISSING as unknown);
  const unitRaw = await read('unit');
  const unit = isUnit(unitRaw) ? unitRaw : d.unit;
  const step = await read('weightStepKg');
  const weight = await read('bodyWeightKg');
  const height = await read('heightCm');
  const language = await read('language');
  return {
    weightStepKg: isPositive(step) ? step : defaultWeightStepKg(unit),
    unit,
    bodyWeightKg: isPositive(weight) ? weight : null,
    heightCm: isPositive(height) ? height : null,
    language: isLanguage(language) ? language : d.language,
  };
}

/**
 * Stores the given fields (others are left as they are) and returns the merged settings.
 * Throws a RangeError, storing nothing, when a value is invalid. Changing `unit` without an
 * explicit `weightStepKg` moves the step to the new unit's default if it was still the old
 * unit's default (2.5 kg ↔ 5 lb); a custom step is kept.
 */
export async function updateAppSettings(
  db: SqlDatabase,
  patch: Partial<AppSettings>,
): Promise<AppSettings> {
  const keys = (Object.keys(SETTING_KEYS) as (keyof AppSettings)[]).filter(
    (k) => patch[k] !== undefined,
  );
  for (const key of keys) {
    if (!isValid(key, patch[key])) {
      throw new RangeError(`Invalid setting ${key}: ${String(patch[key])}`);
    }
  }
  const current = await getAppSettings(db);
  const values: Partial<AppSettings> = { ...patch };
  if (
    patch.unit !== undefined &&
    patch.unit !== current.unit &&
    patch.weightStepKg === undefined &&
    sameStep(current.weightStepKg, defaultWeightStepKg(current.unit))
  ) {
    values.weightStepKg = defaultWeightStepKg(patch.unit);
  }
  await db.transaction(async () => {
    for (const key of Object.keys(SETTING_KEYS) as (keyof AppSettings)[]) {
      const value = values[key];
      if (value !== undefined) await setSetting(db, SETTING_KEYS[key], value);
    }
  });
  return getAppSettings(db);
}
