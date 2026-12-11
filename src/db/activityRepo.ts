import type { SqlDatabase } from './SqlDatabase';

export interface ActivityRow {
  id: number;
  day: string;
  sport: string;
  customName: string | null;
  durationMin: number;
  note: string | null;
  createdAt: string;
}

export interface NewActivityRow {
  day: string;
  sport: string;
  customName?: string | null;
  durationMin: number;
  note?: string | null;
  /** Defaults to now. */
  createdAt?: string;
}

export type ActivityPatch = Partial<Omit<ActivityRow, 'id' | 'createdAt'>>;

interface DbActivity {
  id: number;
  day: string;
  sport: string;
  custom_name: string | null;
  duration_min: number;
  note: string | null;
  created_at: string;
}

const COLUMNS = 'id, day, sport, custom_name, duration_min, note, created_at';

function toRow(r: DbActivity): ActivityRow {
  return {
    id: r.id,
    day: r.day,
    sport: r.sport,
    customName: r.custom_name,
    durationMin: r.duration_min,
    note: r.note,
    createdAt: r.created_at,
  };
}

export async function insertActivity(db: SqlDatabase, a: NewActivityRow): Promise<number> {
  const r = await db.run(
    `INSERT INTO activities (day, sport, custom_name, duration_min, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      a.day,
      a.sport,
      a.customName ?? null,
      a.durationMin,
      a.note ?? null,
      a.createdAt ?? new Date().toISOString(),
    ],
  );
  return r.lastInsertRowId;
}

const PATCH_COLUMNS: Record<keyof ActivityPatch, string> = {
  day: 'day',
  sport: 'sport',
  customName: 'custom_name',
  durationMin: 'duration_min',
  note: 'note',
};

export async function updateActivity(
  db: SqlDatabase,
  id: number,
  patch: ActivityPatch,
): Promise<void> {
  const keys = (Object.keys(PATCH_COLUMNS) as (keyof ActivityPatch)[]).filter(
    (k) => patch[k] !== undefined,
  );
  if (keys.length === 0) return;
  await db.run(
    `UPDATE activities SET ${keys.map((k) => `${PATCH_COLUMNS[k]} = ?`).join(', ')} WHERE id = ?`,
    [...keys.map((k) => patch[k] ?? null), id],
  );
}

export async function deleteActivity(db: SqlDatabase, id: number): Promise<void> {
  await db.run('DELETE FROM activities WHERE id = ?', [id]);
}

/** Activities with `fromDay <= day <= toDay` (inclusive day keys), by day then id. */
export async function listActivitiesBetween(
  db: SqlDatabase,
  fromDay: string,
  toDay: string,
): Promise<ActivityRow[]> {
  const rows = await db.all<DbActivity>(
    `SELECT ${COLUMNS} FROM activities WHERE day >= ? AND day <= ? ORDER BY day, id`,
    [fromDay, toDay],
  );
  return rows.map(toRow);
}

/** Duration of the most recent activity of that sport (and custom name), or null. */
export async function lastDurationFor(
  db: SqlDatabase,
  sport: string,
  customName: string | null,
): Promise<number | null> {
  const row = await db.get<{ duration_min: number }>(
    `SELECT duration_min FROM activities
     WHERE sport = ? AND custom_name IS ?
     ORDER BY day DESC, id DESC LIMIT 1`,
    [sport, customName],
  );
  return row?.duration_min ?? null;
}

/** Distinct custom sport names, most recently used first. */
export async function listCustomSportNames(db: SqlDatabase): Promise<string[]> {
  const rows = await db.all<{ custom_name: string }>(
    `SELECT custom_name FROM activities
     WHERE sport = 'custom' AND custom_name IS NOT NULL
     GROUP BY custom_name ORDER BY MAX(day) DESC, MAX(id) DESC`,
  );
  return rows.map((r) => r.custom_name);
}
