import type { SqlDatabase } from './SqlDatabase';

export type PlanStatus = 'done' | 'skipped';

export interface PlanRow {
  id: number;
  day: string;
  routineId: number | null;
  routineName: string | null;
  routineSnapshot: string | null;
  sport: string | null;
  customName: string | null;
  status: PlanStatus | null;
  createdAt: string;
}

export interface NewPlanRow {
  day: string;
  routineId?: number | null;
  routineName?: string | null;
  routineSnapshot?: string | null;
  sport?: string | null;
  customName?: string | null;
  status?: PlanStatus | null;
  /** Defaults to now. */
  createdAt?: string;
}

export type PlanPatch = Partial<Omit<PlanRow, 'id' | 'createdAt'>>;

interface DbPlan {
  id: number;
  day: string;
  routine_id: number | null;
  routine_name: string | null;
  routine_snapshot: string | null;
  sport: string | null;
  custom_name: string | null;
  status: PlanStatus | null;
  created_at: string;
}

const COLUMNS =
  'id, day, routine_id, routine_name, routine_snapshot, sport, custom_name, status, created_at';

function toRow(r: DbPlan): PlanRow {
  return {
    id: r.id,
    day: r.day,
    routineId: r.routine_id,
    routineName: r.routine_name,
    routineSnapshot: r.routine_snapshot,
    sport: r.sport,
    customName: r.custom_name,
    status: r.status,
    createdAt: r.created_at,
  };
}

/** Throws when the day already has a plan (`plans.day` is unique). */
export async function insertPlan(db: SqlDatabase, p: NewPlanRow): Promise<number> {
  const r = await db.run(
    `INSERT INTO plans (day, routine_id, routine_name, routine_snapshot, sport, custom_name, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      p.day,
      p.routineId ?? null,
      p.routineName ?? null,
      p.routineSnapshot ?? null,
      p.sport ?? null,
      p.customName ?? null,
      p.status ?? null,
      p.createdAt ?? new Date().toISOString(),
    ],
  );
  return r.lastInsertRowId;
}

const PATCH_COLUMNS: Record<keyof PlanPatch, string> = {
  day: 'day',
  routineId: 'routine_id',
  routineName: 'routine_name',
  routineSnapshot: 'routine_snapshot',
  sport: 'sport',
  customName: 'custom_name',
  status: 'status',
};

/** Fields set to `undefined` are left alone; pass `null` to clear one. */
export async function updatePlan(db: SqlDatabase, id: number, patch: PlanPatch): Promise<void> {
  const keys = (Object.keys(PATCH_COLUMNS) as (keyof PlanPatch)[]).filter(
    (k) => patch[k] !== undefined,
  );
  if (keys.length === 0) return;
  await db.run(
    `UPDATE plans SET ${keys.map((k) => `${PATCH_COLUMNS[k]} = ?`).join(', ')} WHERE id = ?`,
    [...keys.map((k) => patch[k] ?? null), id],
  );
}

export async function deletePlan(db: SqlDatabase, id: number): Promise<void> {
  await db.run('DELETE FROM plans WHERE id = ?', [id]);
}

export async function getPlanByDay(db: SqlDatabase, day: string): Promise<PlanRow | null> {
  const row = await db.get<DbPlan>(`SELECT ${COLUMNS} FROM plans WHERE day = ?`, [day]);
  return row ? toRow(row) : null;
}

/** Plans with `fromDay <= day <= toDay` (inclusive), by day. */
export async function listPlansBetween(
  db: SqlDatabase,
  fromDay: string,
  toDay: string,
): Promise<PlanRow[]> {
  const rows = await db.all<DbPlan>(
    `SELECT ${COLUMNS} FROM plans WHERE day >= ? AND day <= ? ORDER BY day`,
    [fromDay, toDay],
  );
  return rows.map(toRow);
}

export async function listPlansForRoutine(db: SqlDatabase, routineId: number): Promise<PlanRow[]> {
  const rows = await db.all<DbPlan>(
    `SELECT ${COLUMNS} FROM plans WHERE routine_id = ? ORDER BY day`,
    [routineId],
  );
  return rows.map(toRow);
}
