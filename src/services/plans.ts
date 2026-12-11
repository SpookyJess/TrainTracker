import { listActivitiesBetween, type ActivityRow } from '../db/activityRepo';
import {
  deletePlan,
  getPlanByDay,
  insertPlan,
  listPlansBetween,
  updatePlan,
  type PlanRow,
} from '../db/planRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import { planStatus, type PlanStatus } from '../domain/consistency';
import { routineFamily, type MovementFamily } from '../domain/families';
import { sameSport, type SportRef } from '../domain/sports';
import { toActivityView, validSportRef, type ActivityView } from './activities';
import { assertDay, finishedWorkoutsBetween, type DayWorkout } from './days';
import { sessionDurationMin, type SessionSummary } from './history';
import { saveRoutine, type RoutineEditorItem, type RoutineEditorModel } from './routines';

export type { PlanStatus } from '../domain/consistency';

/** What a plan is for: a routine, or a sport. */
export type PlanTarget = { routineId: number } | SportRef;

/** A day's plan as the UI shows it. */
export interface PlanView {
  id: number;
  day: string;
  status: PlanStatus;
  /** What the user marked ("Ya lo hice" / "Hoy no"); `status` may differ (fulfilled wins). */
  storedStatus: 'done' | 'skipped' | null;
  kind: 'routine' | 'sport';
  /** Routine name (current, or as it was when deleted); for a sport, its key or custom name. */
  title: string;
  /** Family of the routine's exercises; null for a sport plan or an empty routine. */
  family: MovementFamily | null;
  /** null for a sport plan, or for a routine that was deleted. */
  routineId: number | null;
  /** Only for a sport plan. */
  sport: SportRef | null;
  exerciseCount: number;
  /** A deleted routine whose copy was kept: "Copiar rutina" can recreate it. */
  canCopyRoutine: boolean;
}

/** Everything that happened (or is planned) on one local day. */
export interface DayDetail {
  day: string;
  /** Finished workouts started that local day, in start order. */
  workouts: SessionSummary[];
  activities: ActivityView[];
  plan: PlanView | null;
}

/** What `routine_snapshot` holds: the routine editor model without its id. */
type RoutineSnapshot = Omit<RoutineEditorModel, 'id'>;

function parseSnapshot(json: string | null): RoutineSnapshot | null {
  if (json === null) return null;
  try {
    const v = JSON.parse(json) as Partial<RoutineSnapshot>;
    if (typeof v.name !== 'string' || !Array.isArray(v.exercises)) return null;
    return { name: v.name, exercises: v.exercises as RoutineEditorItem[] };
  } catch {
    return null;
  }
}

/** Current name and muscle groups (in routine order) of existing routines. */
async function routineInfo(
  db: SqlDatabase,
  ids: number[],
): Promise<Map<number, { name: string; groups: string[] }>> {
  const unique = [...new Set(ids)];
  const out = new Map<number, { name: string; groups: string[] }>();
  if (unique.length === 0) return out;
  const marks = unique.map(() => '?').join(', ');
  for (const r of await db.all<{ id: number; name: string }>(
    `SELECT id, name FROM routines WHERE id IN (${marks})`,
    unique,
  )) {
    out.set(r.id, { name: r.name, groups: [] });
  }
  for (const g of await db.all<{ routine_id: number; muscle_group: string }>(
    `SELECT re.routine_id, e.muscle_group FROM routine_exercises re
     JOIN exercises e ON e.id = re.exercise_id
     WHERE re.routine_id IN (${marks}) ORDER BY re.routine_id, re.position, re.id`,
    unique,
  )) {
    out.get(g.routine_id)?.groups.push(g.muscle_group);
  }
  return out;
}

/**
 * A routine plan is fulfilled by a finished workout of that routine that day; a plan whose
 * routine was deleted, by any finished workout that day. A sport plan, by an activity of
 * that sport that day.
 */
function isFulfilled(plan: PlanRow, workouts: DayWorkout[], activities: ActivityRow[]): boolean {
  if (plan.sport !== null) {
    const ref: SportRef = { sport: plan.sport as SportRef['sport'], customName: plan.customName };
    return activities.some((a) =>
      sameSport({ sport: a.sport as SportRef['sport'], customName: a.customName }, ref),
    );
  }
  if (plan.routineId === null) return workouts.length > 0;
  return workouts.some((w) => w.routineId === plan.routineId);
}

/** One local day's workouts, activities and plan, for days with at least one of them. */
export interface DayBundle {
  workouts: DayWorkout[];
  activities: ActivityRow[];
  plan: PlanView | null;
}

/** Workouts, activities and plans of [fromDay, toDay], grouped by local day (ascending). */
export async function loadDays(
  db: SqlDatabase,
  fromDay: string,
  toDay: string,
  today: string,
): Promise<Map<string, DayBundle>> {
  const workouts = await finishedWorkoutsBetween(db, fromDay, toDay);
  const activities = await listActivitiesBetween(db, fromDay, toDay);
  const plans = await listPlansBetween(db, fromDay, toDay);
  const days = new Map<string, DayBundle>();
  const bundle = (day: string): DayBundle => {
    let b = days.get(day);
    if (!b) {
      b = { workouts: [], activities: [], plan: null };
      days.set(day, b);
    }
    return b;
  };
  for (const w of workouts) bundle(w.day).workouts.push(w);
  for (const a of activities) bundle(a.day).activities.push(a);
  const info = await routineInfo(
    db,
    plans.flatMap((p) => (p.routineId !== null ? [p.routineId] : [])),
  );
  const names = new Set(
    (await db.all<{ name: string }>('SELECT name FROM routines')).map((r) => normName(r.name)),
  );
  for (const p of plans) {
    const b = bundle(p.day);
    b.plan = toPlanView(p, info, names, isFulfilled(p, b.workouts, b.activities), today);
  }
  return new Map([...days.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

const normName = (name: string): string => name.trim().toLowerCase();

function toPlanView(
  p: PlanRow,
  info: Map<number, { name: string; groups: string[] }>,
  routineNames: Set<string>,
  fulfilled: boolean,
  today: string,
): PlanView {
  const status = planStatus({ day: p.day, today, stored: p.status, fulfilled });
  if (p.sport !== null) {
    const sport: SportRef = { sport: p.sport as SportRef['sport'], customName: p.customName };
    return {
      id: p.id,
      day: p.day,
      status,
      storedStatus: p.status,
      kind: 'sport',
      title: sport.sport === 'custom' ? (sport.customName ?? '') : sport.sport,
      family: null,
      routineId: null,
      sport,
      exerciseCount: 0,
      canCopyRoutine: false,
    };
  }
  const routine = p.routineId !== null ? info.get(p.routineId) : undefined;
  const snapshot = routine ? null : parseSnapshot(p.routineSnapshot);
  const groups = routine?.groups ?? snapshot?.exercises.map((e) => e.muscleGroup) ?? [];
  return {
    id: p.id,
    day: p.day,
    status,
    storedStatus: p.status,
    kind: 'routine',
    title: routine?.name ?? p.routineName ?? snapshot?.name ?? '',
    family: routineFamily(groups),
    routineId: routine ? p.routineId : null,
    sport: null,
    exerciseCount: groups.length,
    // A routine with the same name already exists: copying again would only duplicate it.
    canCopyRoutine: !routine && snapshot !== null && !routineNames.has(normName(snapshot.name)),
  };
}

function toSession(w: DayWorkout): SessionSummary {
  return {
    id: w.id,
    name: w.routineName,
    startedAt: w.startedAt,
    durationMin: sessionDurationMin(w.startedAt, w.finishedAt),
    exerciseCount: w.exerciseCount,
    family: routineFamily(w.muscleGroups),
  };
}

/** The day sheet: that local day's workouts, activities and plan. */
export async function getDayDetail(
  db: SqlDatabase,
  day: string,
  today: string,
): Promise<DayDetail> {
  assertDay(day);
  const b = (await loadDays(db, day, day, today)).get(day);
  return {
    day,
    workouts: (b?.workouts ?? []).map(toSession),
    activities: (b?.activities ?? []).map(toActivityView),
    plan: b?.plan ?? null,
  };
}

/** "Hoy toca": today's plan while it is still pending, else null. */
export async function getTodayPlan(db: SqlDatabase, today: string): Promise<PlanView | null> {
  const plan = (await getDayDetail(db, today, today)).plan;
  return plan?.status === 'pending' ? plan : null;
}

/** Plan columns for a target; a routine target must exist (its name is copied). */
async function targetColumns(
  db: SqlDatabase,
  target: PlanTarget,
): Promise<
  Pick<PlanRow, 'routineId' | 'routineName' | 'routineSnapshot' | 'sport' | 'customName'>
> {
  if ('routineId' in target) {
    const r = await db.get<{ name: string }>('SELECT name FROM routines WHERE id = ?', [
      target.routineId,
    ]);
    if (!r) throw new Error(`Routine ${target.routineId} not found`);
    return {
      routineId: target.routineId,
      routineName: r.name,
      routineSnapshot: null,
      sport: null,
      customName: null,
    };
  }
  const ref = validSportRef(target.sport, target.customName);
  return {
    routineId: null,
    routineName: null,
    routineSnapshot: null,
    sport: ref.sport,
    customName: ref.customName,
  };
}

async function requirePlan(db: SqlDatabase, day: string): Promise<PlanRow> {
  const plan = await getPlanByDay(db, day);
  if (!plan) throw new Error(`No plan on ${day}`);
  return plan;
}

/** Plans a routine or a sport on `day` (today or later, with no plan yet); returns its id. */
export async function planDay(
  db: SqlDatabase,
  day: string,
  target: PlanTarget,
  today: string,
): Promise<number> {
  assertDay(day);
  if (day < today) throw new RangeError('Cannot plan a past day');
  if (await getPlanByDay(db, day)) throw new Error(`${day} already has a plan`);
  return insertPlan(db, { day, ...(await targetColumns(db, target)) });
}

/**
 * "Cambiar": replaces what the plan of `day` (today or later) is for; its stored status is
 * cleared. Past plans stay as history.
 */
export async function changePlan(
  db: SqlDatabase,
  day: string,
  target: PlanTarget,
  today: string,
): Promise<void> {
  if (day < today) throw new RangeError('Cannot change a past plan');
  const plan = await requirePlan(db, day);
  await updatePlan(db, plan.id, { ...(await targetColumns(db, target)), status: null });
}

/**
 * "Mover a otro día": a plan of today or later, to a free day today or later. Past plans stay
 * as history. The stored status is cleared.
 */
export async function movePlan(
  db: SqlDatabase,
  fromDay: string,
  toDay: string,
  today: string,
): Promise<void> {
  assertDay(toDay);
  if (fromDay < today) throw new RangeError('Cannot move a past plan');
  const plan = await requirePlan(db, fromDay);
  if (toDay < today) throw new RangeError('Cannot move a plan to a past day');
  if (await getPlanByDay(db, toDay)) throw new Error(`${toDay} already has a plan`);
  await updatePlan(db, plan.id, { day: toDay, status: null });
}

/** "Quitar". A day with no plan is left alone. */
export async function removePlan(db: SqlDatabase, day: string): Promise<void> {
  const plan = await getPlanByDay(db, day);
  if (plan) await deletePlan(db, plan.id);
}

/**
 * "Ya lo hice": today or a past day (a missed plan can be marked later), routine plans only (a
 * sport plan is done by logging the activity).
 */
export async function markPlanDone(db: SqlDatabase, day: string, today: string): Promise<void> {
  if (day > today) throw new RangeError('Cannot mark a future plan done');
  const plan = await requirePlan(db, day);
  if (plan.sport !== null) throw new Error('Sport plans are done by logging the activity');
  await updatePlan(db, plan.id, { status: 'done' });
}

/** "Hoy no": today or a future day. */
export async function skipPlan(db: SqlDatabase, day: string, today: string): Promise<void> {
  if (day < today) throw new RangeError('Cannot skip a past plan');
  const plan = await requirePlan(db, day);
  await updatePlan(db, plan.id, { status: 'skipped' });
}

/** Undoes "Ya lo hice" or "Hoy no", on any day. */
export async function undoPlanStatus(db: SqlDatabase, day: string): Promise<void> {
  const plan = await requirePlan(db, day);
  await updatePlan(db, plan.id, { status: null });
}

/**
 * "Copiar rutina": recreates the deleted routine kept in the day's plan, leaving out exercises
 * that no longer exist. Returns the new routine's id.
 */
export async function copyRoutineFromPlan(db: SqlDatabase, day: string): Promise<number> {
  const plan = await requirePlan(db, day);
  const snapshot = plan.routineId === null ? parseSnapshot(plan.routineSnapshot) : null;
  if (!snapshot) throw new Error(`The plan on ${day} has no routine to copy`);
  const ids = [...new Set(snapshot.exercises.map((e) => e.exerciseId))];
  const existing = new Set(
    ids.length === 0
      ? []
      : (
          await db.all<{ id: number }>(
            `SELECT id FROM exercises WHERE id IN (${ids.map(() => '?').join(', ')})`,
            ids,
          )
        ).map((r) => r.id),
  );
  return saveRoutine(db, {
    id: null,
    name: snapshot.name,
    exercises: snapshot.exercises.filter((e) => existing.has(e.exerciseId)),
  });
}
