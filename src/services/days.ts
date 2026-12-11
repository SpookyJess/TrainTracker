// Internal helpers shared by the activities, plans and consistency services (not re-exported
// from index.ts). A "day" is a local YYYY-MM-DD key; workouts belong to the local day of
// their `started_at`, as in the history service.
import type { SqlDatabase } from '../db/SqlDatabase';
import { localDay } from '../db/workoutRepo';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Today's local day key. */
export function todayKey(): string {
  return localDay(new Date().toISOString());
}

/** Throws unless `day` is a real calendar date written YYYY-MM-DD. */
export function assertDay(day: string): void {
  const m = DAY_RE.exec(day);
  if (m) {
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (d.toISOString().slice(0, 10) === day) return;
  }
  throw new RangeError(`Invalid day ${day}`);
}

/** `day` moved by `n` calendar days (UTC arithmetic, so DST cannot shift it). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** ISO instant of local midnight starting `day`. */
export function dayStartIso(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toISOString();
}

/** A finished workout with the local day it belongs to. */
export interface DayWorkout {
  id: number;
  day: string;
  routineId: number | null;
  /** Current name of its routine; null for a free workout or a deleted routine. */
  routineName: string | null;
  startedAt: string;
  finishedAt: string;
  exerciseCount: number;
  /** Muscle groups of its exercises, in exercise order. */
  muscleGroups: string[];
}

/**
 * Finished workouts whose local start day is within [fromDay, toDay] (inclusive), in start
 * order. The SQL range is widened by a day on each side and the exact local day checked here.
 */
export async function finishedWorkoutsBetween(
  db: SqlDatabase,
  fromDay: string,
  toDay: string,
): Promise<DayWorkout[]> {
  const fromIso = new Date(Date.parse(dayStartIso(fromDay)) - DAY_MS).toISOString();
  const toIso = new Date(Date.parse(dayStartIso(addDays(toDay, 1))) + DAY_MS).toISOString();
  const rows = await db.all<{
    id: number;
    routine_id: number | null;
    routine_name: string | null;
    started_at: string;
    finished_at: string;
    exercise_count: number;
  }>(
    `SELECT w.id, w.routine_id, r.name AS routine_name, w.started_at, w.finished_at,
       (SELECT COUNT(*) FROM workout_exercises we WHERE we.workout_id = w.id) AS exercise_count
     FROM workouts w LEFT JOIN routines r ON r.id = w.routine_id
     WHERE w.finished_at IS NOT NULL AND w.started_at >= ? AND w.started_at < ?
     ORDER BY w.started_at, w.id`,
    [fromIso, toIso],
  );
  const groups = await db.all<{ workout_id: number; muscle_group: string }>(
    `SELECT we.workout_id, e.muscle_group FROM workout_exercises we
     JOIN workouts w ON w.id = we.workout_id
     JOIN exercises e ON e.id = we.exercise_id
     WHERE w.finished_at IS NOT NULL AND w.started_at >= ? AND w.started_at < ?
     ORDER BY we.workout_id, we.position, we.id`,
    [fromIso, toIso],
  );
  const byWorkout = new Map<number, string[]>();
  for (const g of groups) {
    byWorkout.set(g.workout_id, [...(byWorkout.get(g.workout_id) ?? []), g.muscle_group]);
  }
  const out: DayWorkout[] = [];
  for (const r of rows) {
    if (Number.isNaN(Date.parse(r.started_at))) continue;
    const day = localDay(r.started_at);
    if (day < fromDay || day > toDay) continue;
    out.push({
      id: r.id,
      day,
      routineId: r.routine_id,
      routineName: r.routine_name,
      startedAt: r.started_at,
      finishedAt: r.finished_at,
      exerciseCount: r.exercise_count,
      muscleGroups: byWorkout.get(r.id) ?? [],
    });
  }
  return out;
}
