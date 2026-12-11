import { CUSTOM_EXERCISE_ID_START } from '../db/exerciseRepo';
import { LIBRARY_VERSION_KEY } from '../db/librarySync';
import type { SqlDatabase } from '../db/SqlDatabase';

export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_APP_ID = 'gym-app'; // provisional, until the app has a name

export interface BackupFile {
  app: string;
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

export type BackupErrorCode = 'invalid_json' | 'wrong_app' | 'future_version' | 'invalid_data';

export class BackupError extends Error {
  readonly code: BackupErrorCode;
  constructor(code: BackupErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'BackupError';
    this.code = code;
    Object.setPrototypeOf(this, BackupError.prototype);
  }
}

/**
 * Column type codes (upper case = NOT NULL, lower case = nullable):
 * I/i integer, R/r finite real, T/t text, B/b boolean stored as 0 or 1.
 * A nullable column missing from a row reads as null, so backups from an older schemaVersion
 * (e.g. 1, before the muscle columns) still import.
 * NOTE: if a future migration adds a NOT NULL column, backups with an older
 * schemaVersion need an explicit upgrade path (defaults) before validation.
 */
const COLUMN_TYPES: Record<string, Record<string, string>> = {
  exercises: {
    id: 'I',
    slug: 't',
    name_es: 'T',
    name_en: 'T',
    name_search: 'T',
    type: 'T',
    muscle_group: 'T',
    equipment: 't',
    instructions_es: 't',
    instructions_en: 't',
    image_start: 't',
    image_end: 't',
    primary_muscles: 't',
    secondary_muscles: 't',
    is_custom: 'B',
  },
  routines: { id: 'I', name: 'T', created_at: 'T', updated_at: 'T' },
  routine_exercises: {
    id: 'I',
    routine_id: 'I',
    exercise_id: 'I',
    position: 'I',
    superset_group: 'i',
    target_sets: 'I',
    rep_min: 'i',
    rep_max: 'i',
    target_duration_s: 'i',
    rest_s: 'i',
  },
  workouts: { id: 'I', routine_id: 'i', started_at: 'T', finished_at: 't', notes: 't' },
  workout_exercises: {
    id: 'I',
    workout_id: 'I',
    exercise_id: 'I',
    position: 'I',
    superset_group: 'i',
    target_sets: 'i',
    rep_min: 'i',
    rep_max: 'i',
    target_duration_s: 'i',
    rest_s: 'i',
    notes: 't',
  },
  sets: {
    id: 'I',
    workout_exercise_id: 'I',
    position: 'I',
    kind: 'T',
    parent_set_id: 'i',
    weight_kg: 'r',
    reps: 'i',
    duration_s: 'i',
    distance_m: 'r',
    completed: 'B',
    completed_at: 't',
  },
  settings: { key: 'T', value: 'T' },
  activities: {
    id: 'I',
    day: 'T',
    sport: 'T',
    custom_name: 't',
    duration_min: 'I',
    note: 't',
    created_at: 'T',
  },
  plans: {
    id: 'I',
    day: 'T',
    routine_id: 'i',
    routine_name: 't',
    routine_snapshot: 't',
    sport: 't',
    custom_name: 't',
    status: 't',
    created_at: 'T',
  },
};

function validValue(code: string, v: unknown): boolean {
  if (v === null || v === undefined) return code === code.toLowerCase();
  switch (code.toUpperCase()) {
    case 'I':
      return typeof v === 'number' && Number.isInteger(v);
    case 'R':
      return typeof v === 'number' && Number.isFinite(v);
    case 'T':
      return typeof v === 'string';
    default:
      return v === 0 || v === 1;
  }
}

/**
 * Parent -> child order (insert order). Deletion uses the reverse. Each table's columns are
 * a fixed whitelist: the keys of its COLUMN_TYPES entry, in that order.
 */
const TABLES: { name: string; columns: string[] }[] = [
  'exercises',
  'routines',
  'routine_exercises',
  'workouts',
  'workout_exercises',
  'sets',
  'settings',
  'activities',
  'plans',
].map((name) => ({ name, columns: Object.keys(COLUMN_TYPES[name]) }));

const TABLE_NAMES = TABLES.map((t) => t.name);

/** Tables that older backups (before the migration that created them) may not contain. */
const OPTIONAL_TABLES = ['activities', 'plans'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

async function userVersion(db: SqlDatabase): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

export async function exportBackup(
  db: SqlDatabase,
  now: () => string = () => new Date().toISOString(),
): Promise<string> {
  let result = '';
  // One transaction so every table is read from the same snapshot.
  await db.transaction(async () => {
    const tables: Record<string, unknown[]> = {};
    for (const t of TABLES) {
      // library_version is device state (which bundle is in SQLite), not user data.
      const where =
        t.name === 'exercises'
          ? ' WHERE is_custom = 1'
          : t.name === 'settings'
            ? ` WHERE key <> '${LIBRARY_VERSION_KEY}'`
            : '';
      const order = t.name === 'settings' ? 'key' : 'id';
      tables[t.name] = await db.all(
        `SELECT ${t.columns.join(', ')} FROM ${t.name}${where} ORDER BY ${order}`,
      );
    }
    const file: BackupFile = {
      app: BACKUP_APP_ID,
      formatVersion: BACKUP_FORMAT_VERSION,
      schemaVersion: await userVersion(db),
      exportedAt: now(),
      tables,
    };
    result = JSON.stringify(file);
  });
  return result;
}

function parseAndValidate(json: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new BackupError('invalid_json');
  }
  if (!isRecord(data)) throw new BackupError('invalid_data', 'backup is not an object');
  if (data.app !== BACKUP_APP_ID) throw new BackupError('wrong_app');
  const { formatVersion, schemaVersion, exportedAt, tables } = data;
  if (!Number.isInteger(formatVersion) || (formatVersion as number) < 1) {
    throw new BackupError('invalid_data', 'bad formatVersion');
  }
  if (!Number.isInteger(schemaVersion) || (schemaVersion as number) < 0) {
    throw new BackupError('invalid_data', 'bad schemaVersion');
  }
  if ((formatVersion as number) > BACKUP_FORMAT_VERSION) throw new BackupError('future_version');
  if (typeof exportedAt !== 'string') throw new BackupError('invalid_data', 'bad exportedAt');
  if (!isRecord(tables)) throw new BackupError('invalid_data', 'tables must be an object');
  for (const key of Object.keys(tables)) {
    if (!TABLE_NAMES.includes(key)) throw new BackupError('invalid_data', `unknown table ${key}`);
  }
  for (const name of TABLE_NAMES) {
    // Tables added by later migrations are absent from older backups: absent means empty.
    if (tables[name] === undefined && OPTIONAL_TABLES.includes(name)) tables[name] = [];
    const rows = tables[name];
    if (!Array.isArray(rows))
      throw new BackupError('invalid_data', `table ${name} must be an array`);
    for (const row of rows) {
      if (!isRecord(row)) throw new BackupError('invalid_data', `bad row in ${name}`);
      for (const [col, code] of Object.entries(COLUMN_TYPES[name])) {
        if (!validValue(code, row[col])) {
          throw new BackupError('invalid_data', `bad value for ${name}.${col}`);
        }
      }
      if (name === 'settings' && !isJson(row.value as string)) {
        throw new BackupError('invalid_data', 'settings.value must be valid JSON');
      }
    }
  }
  return data as unknown as BackupFile;
}

/** Orders sets so every parent precedes its children; unresolvable rows go last (and fail the FK). */
function orderSets(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const done = new Set<unknown>();
  const out: Record<string, unknown>[] = [];
  let pending = rows;
  while (pending.length > 0) {
    const next: Record<string, unknown>[] = [];
    for (const r of pending) {
      const p = r.parent_set_id ?? null;
      if (p === null || done.has(p)) {
        out.push(r);
        done.add(r.id);
      } else {
        next.push(r);
      }
    }
    if (next.length === pending.length) {
      out.push(...next);
      break;
    }
    pending = next;
  }
  return out;
}

/** Custom exercise ids above this are rejected (keeps sqlite_sequence far from its limit). */
const MAX_CUSTOM_EXERCISE_ID = 1_000_000_000;

/**
 * Schema 1 gave custom exercises ids from 1 upwards, which now belong to the library. Moves them
 * to CUSTOM_EXERCISE_ID_START and up, and rewrites the references in routines and workouts.
 */
function renumberOldCustomExercises(file: BackupFile): void {
  const exercises = file.tables.exercises as Record<string, unknown>[];
  const used = new Set(exercises.map((r) => r.id as number));
  let next = CUSTOM_EXERCISE_ID_START;
  const map = new Map<number, number>();
  for (const row of exercises) {
    const id = row.id as number;
    if (id >= CUSTOM_EXERCISE_ID_START) continue;
    while (used.has(next)) next++;
    map.set(id, next);
    used.add(next);
    row.id = next;
  }
  for (const name of ['routine_exercises', 'workout_exercises']) {
    for (const row of file.tables[name] as Record<string, unknown>[]) {
      const moved = map.get(row.exercise_id as number);
      if (moved !== undefined) row.exercise_id = moved;
    }
  }
}

/** Replaces all user data (everything except library exercises) with the backup's contents. */
export async function importBackup(db: SqlDatabase, json: string): Promise<void> {
  const file = parseAndValidate(json);
  if (file.schemaVersion > (await userVersion(db))) throw new BackupError('future_version');

  const exercises = file.tables.exercises as Record<string, unknown>[];
  for (const row of exercises) {
    if (row.is_custom !== 1)
      throw new BackupError('invalid_data', 'only custom exercises are allowed');
    if ((row.id as number) >= MAX_CUSTOM_EXERCISE_ID)
      throw new BackupError('invalid_data', 'custom exercise id is too large');
    // Slugs identify library exercises only; a custom slug could block a future library sync.
    row.slug = null;
  }
  if (file.schemaVersion < 2) {
    renumberOldCustomExercises(file);
  } else if (exercises.some((r) => (r.id as number) < CUSTOM_EXERCISE_ID_START)) {
    throw new BackupError('invalid_data', 'custom exercise id is in the library range');
  }
  file.tables.settings = (file.tables.settings as Record<string, unknown>[]).filter(
    (r) => r.key !== LIBRARY_VERSION_KEY,
  );

  try {
    await db.transaction(async () => {
      for (const t of [...TABLES].reverse()) {
        await db.run(
          t.name === 'exercises'
            ? 'DELETE FROM exercises WHERE is_custom = 1'
            : t.name === 'settings'
              ? `DELETE FROM settings WHERE key <> '${LIBRARY_VERSION_KEY}'`
              : `DELETE FROM ${t.name}`,
        );
      }
      for (const t of TABLES) {
        let rows = file.tables[t.name] as Record<string, unknown>[];
        if (t.name === 'sets') rows = orderSets(rows);
        const sql = `INSERT INTO ${t.name} (${t.columns.join(', ')}) VALUES (${t.columns.map(() => '?').join(', ')})`;
        for (const row of rows) {
          await db.run(
            sql,
            t.columns.map((c) => row[c] ?? null),
          );
        }
      }
    });
  } catch (e) {
    if (e instanceof BackupError) throw e;
    throw new BackupError('invalid_data', e instanceof Error ? e.message : String(e));
  }
}
