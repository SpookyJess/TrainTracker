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

/** Parent -> child order (insert order). Deletion uses the reverse. Columns are a fixed whitelist. */
const TABLES: { name: string; columns: string[] }[] = [
  {
    name: 'exercises',
    columns: [
      'id',
      'slug',
      'name_es',
      'name_en',
      'name_search',
      'type',
      'muscle_group',
      'equipment',
      'instructions_es',
      'instructions_en',
      'image_start',
      'image_end',
      'is_custom',
    ],
  },
  { name: 'routines', columns: ['id', 'name', 'created_at', 'updated_at'] },
  {
    name: 'routine_exercises',
    columns: [
      'id',
      'routine_id',
      'exercise_id',
      'position',
      'superset_group',
      'target_sets',
      'rep_min',
      'rep_max',
      'target_duration_s',
      'rest_s',
    ],
  },
  { name: 'workouts', columns: ['id', 'routine_id', 'started_at', 'finished_at', 'notes'] },
  {
    name: 'workout_exercises',
    columns: [
      'id',
      'workout_id',
      'exercise_id',
      'position',
      'superset_group',
      'target_sets',
      'rep_min',
      'rep_max',
      'target_duration_s',
      'rest_s',
      'notes',
    ],
  },
  {
    name: 'sets',
    columns: [
      'id',
      'workout_exercise_id',
      'position',
      'kind',
      'parent_set_id',
      'weight_kg',
      'reps',
      'duration_s',
      'distance_m',
      'completed',
      'completed_at',
    ],
  },
  { name: 'settings', columns: ['key', 'value'] },
];

const TABLE_NAMES = TABLES.map((t) => t.name);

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
      const where = t.name === 'exercises' ? ' WHERE is_custom = 1' : '';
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

/** Replaces all user data (everything except library exercises) with the backup's contents. */
export async function importBackup(db: SqlDatabase, json: string): Promise<void> {
  const file = parseAndValidate(json);
  if (file.schemaVersion > (await userVersion(db))) throw new BackupError('future_version');

  for (const row of file.tables.exercises as Record<string, unknown>[]) {
    if (row.is_custom !== 1)
      throw new BackupError('invalid_data', 'only custom exercises are allowed');
  }

  try {
    await db.transaction(async () => {
      for (const t of [...TABLES].reverse()) {
        await db.run(
          t.name === 'exercises'
            ? 'DELETE FROM exercises WHERE is_custom = 1'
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
