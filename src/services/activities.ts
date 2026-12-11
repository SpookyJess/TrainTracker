import {
  deleteActivity,
  insertActivity,
  listCustomSportNames,
  updateActivity,
  type ActivityRow,
} from '../db/activityRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import {
  cleanSportName,
  normalizeSportName,
  SPORTS,
  type SportKey,
  type SportRef,
} from '../domain/sports';
import { assertDay } from './days';

export { SPORTS, type SportKey, type SportRef } from '../domain/sports';

/** Activity duration bounds and step, in minutes. */
export const ACTIVITY_MIN_MINUTES = 5;
export const ACTIVITY_MAX_MINUTES = 600;
export const ACTIVITY_STEP_MINUTES = 5;
/** Duration offered for a sport never logged before. */
export const DEFAULT_ACTIVITY_MINUTES = 60;
export const CUSTOM_SPORT_MAX_LENGTH = 40;
export const ACTIVITY_NOTE_MAX_LENGTH = 140;

/** An activity (a sport session that is not weight training) as the UI shows it. */
export interface ActivityView {
  id: number;
  day: string;
  sport: SportKey | 'custom';
  /** Only for `sport: 'custom'`. */
  customName: string | null;
  durationMin: number;
  note: string | null;
}

export interface ActivityInput {
  day: string;
  sport: SportKey | 'custom';
  customName: string | null;
  durationMin: number;
  note: string | null;
}

export type ActivityPatch = Partial<Omit<ActivityInput, 'day'>>;

export function toActivityView(r: ActivityRow): ActivityView {
  return {
    id: r.id,
    day: r.day,
    sport: r.sport as SportKey | 'custom',
    customName: r.customName,
    durationMin: r.durationMin,
    note: r.note,
  };
}

/**
 * Validates a sport reference: a fixed key (its name dropped) or 'custom' with a cleaned
 * name of 1..40 characters. Throws otherwise.
 */
export function validSportRef(sport: string, customName: string | null): SportRef {
  if (sport === 'custom') {
    const name = cleanSportName(customName ?? '');
    if (name.length === 0 || name.length > CUSTOM_SPORT_MAX_LENGTH) {
      throw new RangeError('Invalid custom sport name');
    }
    return { sport: 'custom', customName: name };
  }
  if (!(SPORTS as readonly string[]).includes(sport))
    throw new RangeError(`Unknown sport ${sport}`);
  return { sport: sport as SportKey, customName: null };
}

function validDuration(durationMin: number): number {
  if (
    !Number.isInteger(durationMin) ||
    durationMin < ACTIVITY_MIN_MINUTES ||
    durationMin > ACTIVITY_MAX_MINUTES
  ) {
    throw new RangeError(`Invalid duration ${durationMin}`);
  }
  return durationMin;
}

function validNote(note: string | null): string | null {
  const text = (note ?? '').trim();
  if (text.length > ACTIVITY_NOTE_MAX_LENGTH) throw new RangeError('Note too long');
  return text.length === 0 ? null : text;
}

/** A custom name written like one already used ("surf" -> "Surf") takes that spelling. */
async function canonicalSport(db: SqlDatabase, ref: SportRef): Promise<SportRef> {
  if (ref.sport !== 'custom' || ref.customName === null) return ref;
  const key = normalizeSportName(ref.customName);
  const known = (await customSports(db)).find((n) => normalizeSportName(n) === key);
  return known ? { sport: 'custom', customName: known } : ref;
}

/** Logs an activity on `day` (today or earlier); returns its id. */
export async function logActivity(
  db: SqlDatabase,
  input: ActivityInput,
  today: string,
): Promise<number> {
  assertDay(input.day);
  if (input.day > today) throw new RangeError('Cannot log an activity on a future day');
  const ref = await canonicalSport(db, validSportRef(input.sport, input.customName));
  return insertActivity(db, {
    day: input.day,
    sport: ref.sport,
    customName: ref.customName,
    durationMin: validDuration(input.durationMin),
    note: validNote(input.note),
  });
}

/** Changes an activity's sport, duration or note. Changing to a fixed sport drops the name. */
export async function editActivity(
  db: SqlDatabase,
  id: number,
  patch: ActivityPatch,
): Promise<void> {
  const row = await db.get<{ sport: string; custom_name: string | null; duration_min: number }>(
    'SELECT sport, custom_name, duration_min FROM activities WHERE id = ?',
    [id],
  );
  if (!row) throw new Error(`Activity ${id} not found`);
  const sport = patch.sport ?? row.sport;
  const customName =
    patch.customName !== undefined
      ? patch.customName
      : sport === row.sport
        ? row.custom_name
        : null;
  const ref = await canonicalSport(db, validSportRef(sport, customName));
  await updateActivity(db, id, {
    sport: ref.sport,
    customName: ref.customName,
    durationMin: validDuration(patch.durationMin ?? row.duration_min),
    ...(patch.note !== undefined ? { note: validNote(patch.note) } : {}),
  });
}

export async function removeActivity(db: SqlDatabase, id: number): Promise<void> {
  await deleteActivity(db, id);
}

/** Duration of the last activity of that sport (custom names compared loosely), or 60. */
export async function defaultDurationFor(db: SqlDatabase, ref: SportRef): Promise<number> {
  const rows = await db.all<{ custom_name: string | null; duration_min: number }>(
    `SELECT custom_name, duration_min FROM activities WHERE sport = ?
     ORDER BY day DESC, id DESC`,
    [ref.sport],
  );
  const key = ref.sport === 'custom' ? normalizeSportName(ref.customName ?? '') : null;
  const last = rows.find((r) => key === null || normalizeSportName(r.custom_name ?? '') === key);
  return last?.duration_min ?? DEFAULT_ACTIVITY_MINUTES;
}

/** Custom sport names already used, most recent first, one per loose name. */
export async function customSports(db: SqlDatabase): Promise<string[]> {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of await listCustomSportNames(db)) {
    const key = normalizeSportName(name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}
