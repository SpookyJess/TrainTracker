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
  restTotalS: 'rest_total_s',
} as const;

/** Keys that are app state rather than preferences (not written by updateAppSettings). */
const STATE_KEYS: readonly string[] = ['restEndsAt', 'restTotalS'];

const defaultNow = () => new Date().toISOString();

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
      if (STATE_KEYS.includes(key)) continue;
      const value = patch[key as keyof AppSettings];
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

/**
 * Stores the rest end time (survives closing the app); null clears it, together with the
 * timer length. No transaction.
 */
export async function setRestEndsAt(db: SqlDatabase, iso: string | null): Promise<void> {
  if (iso === null) {
    await db.run('DELETE FROM settings WHERE key IN (?, ?)', [
      SETTING_KEYS.restEndsAt,
      SETTING_KEYS.restTotalS,
    ]);
  } else {
    await setSetting(db, SETTING_KEYS.restEndsAt, iso);
  }
}

/** The running rest timer, as persisted. The UI recomputes what is left from `endsAt`. */
export interface RestTimer {
  /** ISO time at which the rest ends. */
  endsAt: string;
  /** Full length in seconds (for the progress bar); null when unknown. */
  totalS: number | null;
}

/** The stored rest timer, or null when none (or when the stored end time is not a date). */
export async function getRestTimer(db: SqlDatabase): Promise<RestTimer | null> {
  const endsAt = await getRestEndsAt(db);
  if (endsAt === null || Number.isNaN(Date.parse(endsAt))) return null;
  const total = await getSetting<unknown>(db, SETTING_KEYS.restTotalS, null);
  return {
    endsAt,
    totalS: typeof total === 'number' && Number.isFinite(total) && total > 0 ? total : null,
  };
}

/** Starts (or restarts) a rest of `restS` seconds from now. No transaction. */
export async function startRestTimer(
  db: SqlDatabase,
  restS: number,
  now: () => string = defaultNow,
): Promise<RestTimer> {
  if (!(restS > 0)) throw new Error(`Invalid rest: ${restS}`);
  const endsAt = new Date(Date.parse(now()) + restS * 1000).toISOString();
  await setSetting(db, SETTING_KEYS.restTotalS, restS);
  await setSetting(db, SETTING_KEYS.restEndsAt, endsAt);
  return { endsAt, totalS: restS };
}

/** Adds `seconds` to a running rest ("+15 s"); null (and no change) if none is running. */
export async function extendRestTimer(
  db: SqlDatabase,
  seconds: number,
  now: () => string = defaultNow,
): Promise<RestTimer | null> {
  const timer = await getRestTimer(db);
  if (!timer) return null;
  const end = Date.parse(timer.endsAt);
  const nowMs = Date.parse(now());
  if (end <= nowMs) return null;
  const endsAt = new Date(end + seconds * 1000).toISOString();
  const totalS = (timer.totalS ?? Math.ceil((end - nowMs) / 1000)) + seconds;
  await setSetting(db, SETTING_KEYS.restTotalS, totalS);
  await setSetting(db, SETTING_KEYS.restEndsAt, endsAt);
  return { endsAt, totalS };
}

/** Stops the rest timer. */
export async function clearRestTimer(db: SqlDatabase): Promise<void> {
  await setRestEndsAt(db, null);
}
