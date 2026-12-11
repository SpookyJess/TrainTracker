import type { SqlDatabase } from '../db/SqlDatabase';
import { routineFamily, type MovementFamily } from '../domain/families';
import { deleteWorkout, listFinishedWorkouts } from '../db/workoutRepo';

/** One finished session in the history list. */
export interface SessionSummary {
  id: number;
  /** Routine name; null for a free workout ("Entreno libre", translated by the UI). */
  name: string | null;
  /** ISO instant (UTC). */
  startedAt: string;
  /** Whole minutes from start to finish; null if the times cannot be read. */
  durationMin: number | null;
  exerciseCount: number;
  /** The movement family most of its exercises belong to; null with no exercises. */
  family: MovementFamily | null;
}

export interface MonthWorkouts {
  /** Local days of the month (1-31) with at least one finished session, ascending. */
  days: number[];
  /**
   * Family of what was trained each day (all of the day's sessions together, in start order).
   * Days whose sessions have no exercises are left out.
   */
  dayFamilies: Partial<Record<number, MovementFamily>>;
  /** Finished sessions started in the month (local time), newest first. */
  sessions: SessionSummary[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole minutes (rounded) from start to finish of a session; null if unreadable. */
export function sessionDurationMin(startedAt: string, finishedAt: string): number | null {
  const ms = Date.parse(finishedAt) - Date.parse(startedAt);
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 60000) : null;
}

/**
 * Finished sessions of a calendar month in the device's local time zone: a session at 23:30
 * local counts on that day even when `started_at` (UTC) is already the next day.
 */
export async function listMonthWorkouts(
  db: SqlDatabase,
  year: number,
  month: number /* 1-12 */,
): Promise<MonthWorkouts> {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid month ${year}-${month}`);
  }
  // Local month bounds, widened by a day so the SQL range never cuts a session off; the
  // exact local month is checked below.
  const from = new Date(new Date(year, month - 1, 1).getTime() - DAY_MS).toISOString();
  const to = new Date(new Date(year, month, 1).getTime() + DAY_MS).toISOString();
  const rows = await listFinishedWorkouts(db, from, to);
  const days = new Set<number>();
  const dayGroups = new Map<number, string[]>();
  const sessions: SessionSummary[] = [];
  for (const r of rows) {
    const local = new Date(r.startedAt);
    if (Number.isNaN(local.getTime())) continue;
    if (local.getFullYear() !== year || local.getMonth() !== month - 1) continue;
    const day = local.getDate();
    days.add(day);
    // Rows run newest first: prepend, so each day's groups end up in start order.
    dayGroups.set(day, [...r.muscleGroups, ...(dayGroups.get(day) ?? [])]);
    sessions.push({
      id: r.id,
      name: r.routineName,
      startedAt: r.startedAt,
      durationMin: sessionDurationMin(r.startedAt, r.finishedAt),
      exerciseCount: r.exerciseCount,
      family: routineFamily(r.muscleGroups),
    });
  }
  const dayFamilies: Partial<Record<number, MovementFamily>> = {};
  for (const [day, groups] of dayGroups) {
    const family = routineFamily(groups);
    if (family) dayFamilies[day] = family;
  }
  return { days: [...days].sort((a, b) => a - b), dayFamilies, sessions };
}

/**
 * Deletes a past session with its exercises and sets. Refuses the workout in progress (use
 * `discardActiveWorkout` for it). An unknown id does nothing.
 */
export async function deleteWorkoutSession(db: SqlDatabase, id: number): Promise<void> {
  const row = await db.get<{ finished_at: string | null }>(
    'SELECT finished_at FROM workouts WHERE id = ?',
    [id],
  );
  if (!row) return;
  if (row.finished_at === null) throw new Error(`Workout ${id} is in progress`);
  await db.transaction(() => deleteWorkout(db, id));
}
