import type { SqlDatabase } from '../db/SqlDatabase';
import { localDay } from '../db/workoutRepo';
import { streaks, weekStartKey, type PlanStatus } from '../domain/consistency';
import { routineFamily, type MovementFamily } from '../domain/families';
import { addDays, assertDay } from './days';
import { loadDays, type DayBundle } from './plans';

/** How a day looks in the calendar and the week rack. */
export interface CalendarDay {
  /** A finished gym workout started that local day. */
  gym: boolean;
  /** Family of all that day's gym exercises together; null without gym or exercises. */
  gymFamily: MovementFamily | null;
  /** At least one activity that day. */
  activity: boolean;
  plan: { status: PlanStatus; family: MovementFamily | null; kind: 'routine' | 'sport' } | null;
}

/** Days of a month (1..31) that have a workout, an activity or a plan. */
export type MonthCalendar = Partial<Record<number, CalendarDay>>;

export interface Consistency {
  /** The Monday-to-Sunday week containing today. */
  week: { days: number; goal: number; minutes: number };
  /** The calendar month containing today. */
  month: { days: number; minutes: number; gymMinutes: number; otherMinutes: number };
  /** The calendar year containing today. */
  year: { days: number; minutes: number };
  streak: { current: number; best: number };
}

export function toCalendarDay(b: DayBundle): CalendarDay {
  return {
    gym: b.workouts.length > 0,
    gymFamily: routineFamily(b.workouts.flatMap((w) => w.muscleGroups)),
    activity: b.activities.length > 0,
    plan: b.plan ? { status: b.plan.status, family: b.plan.family, kind: b.plan.kind } : null,
  };
}

/** The calendar of a month (`month0` 0-based, like JS Date), keyed by day number. */
export async function getMonthCalendar(
  db: SqlDatabase,
  year: number,
  month0: number,
  today: string,
): Promise<MonthCalendar> {
  if (!Number.isInteger(year) || !Number.isInteger(month0) || month0 < 0 || month0 > 11) {
    throw new RangeError(`Invalid month ${year}-${month0}`);
  }
  const first = `${String(year).padStart(4, '0')}-${String(month0 + 1).padStart(2, '0')}-01`;
  const last = addDays(addDays(first, 31).slice(0, 8) + '01', -1);
  const out: MonthCalendar = {};
  for (const [day, bundle] of await loadDays(db, first, last, today)) {
    out[Number(day.slice(8, 10))] = toCalendarDay(bundle);
  }
  return out;
}

/** Whole minutes (rounded down) of a session; 0 when its times cannot be read. */
function gymMinutes(startedAt: string, finishedAt: string): number {
  const ms = Date.parse(finishedAt) - Date.parse(startedAt);
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 60000) : 0;
}

/**
 * Trained days and time for this week, month and year, and the weekly streak over all
 * history. A trained day has a finished workout, an activity or a plan marked done; several
 * on one day count once. Days after `today` are ignored.
 */
export async function getConsistency(
  db: SqlDatabase,
  today: string,
  goal: number,
): Promise<Consistency> {
  assertDay(today);
  const trained = new Set<string>();
  const gym = new Map<string, number>();
  const other = new Map<string, number>();
  const add = (map: Map<string, number>, day: string, min: number) => {
    map.set(day, (map.get(day) ?? 0) + min);
  };

  const workouts = await db.all<{ started_at: string; finished_at: string }>(
    'SELECT started_at, finished_at FROM workouts WHERE finished_at IS NOT NULL',
  );
  for (const w of workouts) {
    if (Number.isNaN(Date.parse(w.started_at))) continue;
    const day = localDay(w.started_at);
    if (day > today) continue;
    trained.add(day);
    add(gym, day, gymMinutes(w.started_at, w.finished_at));
  }
  const activities = await db.all<{ day: string; duration_min: number }>(
    'SELECT day, duration_min FROM activities WHERE day <= ?',
    [today],
  );
  for (const a of activities) {
    trained.add(a.day);
    add(other, a.day, a.duration_min);
  }
  const done = await db.all<{ day: string }>(
    "SELECT day FROM plans WHERE status = 'done' AND day <= ?",
    [today],
  );
  for (const p of done) trained.add(p.day);

  const sum = (inRange: (day: string) => boolean) => {
    let days = 0;
    let g = 0;
    let o = 0;
    for (const day of trained) {
      if (!inRange(day)) continue;
      days += 1;
      g += gym.get(day) ?? 0;
      o += other.get(day) ?? 0;
    }
    return { days, gymMinutes: g, otherMinutes: o, minutes: g + o };
  };
  const weekFrom = weekStartKey(today);
  const weekTo = addDays(weekFrom, 6);
  const week = sum((d) => d >= weekFrom && d <= weekTo);
  const month = sum((d) => d.slice(0, 7) === today.slice(0, 7));
  const year = sum((d) => d.slice(0, 4) === today.slice(0, 4));
  return {
    week: { days: week.days, goal, minutes: week.minutes },
    month,
    year: { days: year.days, minutes: year.minutes },
    streak: streaks(trained, goal, today),
  };
}
