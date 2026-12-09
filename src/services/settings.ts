import { getSetting, setSetting } from '../db/settingsRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import type { WeightUnit } from '../domain/types';

/** User preferences the screens need. Weights are always stored in kg; `unit` is display only. */
export interface AppSettings {
  /** Step of the weight −/+ buttons, in kg. */
  weightStepKg: number;
  /** Rest after a set when the exercise has no `restS` of its own. */
  defaultRestS: number;
  unit: WeightUnit;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  weightStepKg: 2.5,
  defaultRestS: 90,
  unit: 'kg',
};

/** Keys in the settings table. */
export const SETTING_KEYS = {
  weightStepKg: 'weight_step_kg',
  defaultRestS: 'default_rest_s',
  unit: 'unit',
  restEndsAt: 'rest_ends_at',
} as const;

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** The defaults merged with the stored values; invalid stored values fall back to the default. */
export async function getAppSettings(db: SqlDatabase): Promise<AppSettings> {
  const d = DEFAULT_APP_SETTINGS;
  const step = await getSetting<unknown>(db, SETTING_KEYS.weightStepKg, d.weightStepKg);
  const rest = await getSetting<unknown>(db, SETTING_KEYS.defaultRestS, d.defaultRestS);
  const unit = await getSetting<unknown>(db, SETTING_KEYS.unit, d.unit);
  return {
    weightStepKg: positiveNumber(step, d.weightStepKg),
    defaultRestS: Math.round(positiveNumber(rest, d.defaultRestS)),
    unit: unit === 'kg' || unit === 'lb' ? unit : d.unit,
  };
}

/** Stores the given fields (others are left as they are) and returns the merged settings. */
export async function updateAppSettings(
  db: SqlDatabase,
  patch: Partial<AppSettings>,
): Promise<AppSettings> {
  await db.transaction(async () => {
    for (const key of Object.keys(SETTING_KEYS) as (keyof typeof SETTING_KEYS)[]) {
      if (key === 'restEndsAt') continue;
      const value = patch[key];
      if (value !== undefined) await setSetting(db, SETTING_KEYS[key], value);
    }
  });
  return getAppSettings(db);
}

/** ISO time at which the running rest timer ends, or null when no rest is running. */
export async function getRestEndsAt(db: SqlDatabase): Promise<string | null> {
  const value = await getSetting<unknown>(db, SETTING_KEYS.restEndsAt, null);
  return typeof value === 'string' ? value : null;
}

/** Stores the rest end time (survives closing the app); null clears it. No transaction. */
export async function setRestEndsAt(db: SqlDatabase, iso: string | null): Promise<void> {
  if (iso === null) {
    await db.run('DELETE FROM settings WHERE key = ?', [SETTING_KEYS.restEndsAt]);
  } else {
    await setSetting(db, SETTING_KEYS.restEndsAt, iso);
  }
}
