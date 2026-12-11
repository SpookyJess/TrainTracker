import type { LoggedSet, SessionLog, SetKind } from '../domain/types';
import type { SqlDatabase } from './SqlDatabase';

export interface Workout {
  id: number;
  routineId: number | null;
  startedAt: string;
  finishedAt: string | null;
  notes: string | null;
}

export interface SetRow {
  id: number;
  workoutExerciseId: number;
  position: number;
  kind: SetKind;
  parentSetId: number | null;
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
  completed: boolean;
  completedAt: string | null;
}

/** Per-exercise targets of a workout, copied from the routine when the workout starts. */
export interface WorkoutExerciseOptions {
  supersetGroup?: number | null;
  targetSets?: number | null;
  repMin?: number | null;
  repMax?: number | null;
  targetDurationS?: number | null;
  restS?: number | null;
}

export interface WorkoutExerciseDetail {
  id: number;
  workoutId: number;
  exerciseId: number;
  position: number;
  supersetGroup: number | null;
  targetSets: number | null;
  repMin: number | null;
  repMax: number | null;
  targetDurationS: number | null;
  restS: number | null;
  notes: string | null;
  sets: SetRow[];
}

export interface WorkoutDetail extends Workout {
  exercises: WorkoutExerciseDetail[];
}

export interface NewSet {
  kind?: SetKind;
  parentSetId?: number | null;
  weightKg?: number | null;
  reps?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
}

/** Editable set fields. Completion is changed only through completeSet / uncompleteSet. */
export type SetPatch = NewSet;

interface WorkoutRow {
  id: number;
  routine_id: number | null;
  started_at: string;
  finished_at: string | null;
  notes: string | null;
}

interface WorkoutExerciseRow {
  id: number;
  workout_id: number;
  exercise_id: number;
  position: number;
  superset_group: number | null;
  target_sets: number | null;
  rep_min: number | null;
  rep_max: number | null;
  target_duration_s: number | null;
  rest_s: number | null;
  notes: string | null;
}

interface SetDbRow {
  id: number;
  workout_exercise_id: number;
  position: number;
  kind: SetKind;
  parent_set_id: number | null;
  weight_kg: number | null;
  reps: number | null;
  duration_s: number | null;
  distance_m: number | null;
  completed: number;
  completed_at: string | null;
}

const defaultNow = (): string => new Date().toISOString();

const WORKOUT_COLUMNS = 'id, routine_id, started_at, finished_at, notes';

function toWorkout(r: WorkoutRow): Workout {
  return {
    id: r.id,
    routineId: r.routine_id,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    notes: r.notes,
  };
}

function toSetRow(r: SetDbRow): SetRow {
  return {
    id: r.id,
    workoutExerciseId: r.workout_exercise_id,
    position: r.position,
    kind: r.kind,
    parentSetId: r.parent_set_id,
    weightKg: r.weight_kg,
    reps: r.reps,
    durationS: r.duration_s,
    distanceM: r.distance_m,
    completed: r.completed === 1,
    completedAt: r.completed_at,
  };
}

function toLoggedSet(r: SetDbRow): LoggedSet {
  return {
    kind: r.kind,
    parentSetId: r.parent_set_id,
    weightKg: r.weight_kg,
    reps: r.reps,
    durationS: r.duration_s,
    distanceM: r.distance_m,
    completed: r.completed === 1,
  };
}

/**
 * Starts a workout; when a routine is given its exercises are copied in order with their
 * targets (superset group, sets, rep range, duration, rest). No sets are created.
 * Opens its own transaction; inside another transaction use `insertWorkout`.
 */
export async function startWorkout(
  db: SqlDatabase,
  routineId: number | null,
  now: () => string = defaultNow,
): Promise<number> {
  let workoutId = 0;
  await db.transaction(async () => {
    workoutId = await insertWorkout(db, routineId, now);
  });
  return workoutId;
}

/**
 * Same as `startWorkout` but without a transaction of its own: for callers that are already
 * inside one (transactions are not re-entrant).
 */
export async function insertWorkout(
  db: SqlDatabase,
  routineId: number | null,
  now: () => string = defaultNow,
): Promise<number> {
  const w = await db.run('INSERT INTO workouts (routine_id, started_at) VALUES (?, ?)', [
    routineId,
    now(),
  ]);
  const workoutId = w.lastInsertRowId;
  if (routineId !== null) {
    await db.run(
      `INSERT INTO workout_exercises (workout_id, exercise_id, position, superset_group,
         target_sets, rep_min, rep_max, target_duration_s, rest_s)
       SELECT ?, exercise_id, position, superset_group,
         target_sets, rep_min, rep_max, target_duration_s, rest_s
       FROM routine_exercises WHERE routine_id = ? ORDER BY position, id`,
      [workoutId, routineId],
    );
  }
  return workoutId;
}

export async function getWorkout(db: SqlDatabase, id: number): Promise<WorkoutDetail | null> {
  const row = await db.get<WorkoutRow>(`SELECT ${WORKOUT_COLUMNS} FROM workouts WHERE id = ?`, [
    id,
  ]);
  if (!row) return null;
  const exercises = await db.all<WorkoutExerciseRow>(
    'SELECT * FROM workout_exercises WHERE workout_id = ? ORDER BY position, id',
    [id],
  );
  // One query for all sets of the workout, then grouped in memory.
  const sets = await db.all<SetDbRow>(
    `SELECT s.* FROM sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id
     WHERE we.workout_id = ? ORDER BY s.position, s.id`,
    [id],
  );
  const byExercise = new Map<number, SetRow[]>();
  for (const s of sets) {
    const list = byExercise.get(s.workout_exercise_id) ?? [];
    list.push(toSetRow(s));
    byExercise.set(s.workout_exercise_id, list);
  }
  return {
    ...toWorkout(row),
    exercises: exercises.map((e) => ({
      id: e.id,
      workoutId: e.workout_id,
      exerciseId: e.exercise_id,
      position: e.position,
      supersetGroup: e.superset_group,
      targetSets: e.target_sets,
      repMin: e.rep_min,
      repMax: e.rep_max,
      targetDurationS: e.target_duration_s,
      restS: e.rest_s,
      notes: e.notes,
      sets: byExercise.get(e.id) ?? [],
    })),
  };
}

/** The most recent workout that has not been finished, or null. */
export async function getActiveWorkout(db: SqlDatabase): Promise<WorkoutDetail | null> {
  const row = await db.get<{ id: number }>(
    'SELECT id FROM workouts WHERE finished_at IS NULL ORDER BY started_at DESC, id DESC LIMIT 1',
  );
  return row ? getWorkout(db, row.id) : null;
}

/** Sets the finish time; a workout that is already finished keeps its original time. */
export async function finishWorkout(
  db: SqlDatabase,
  id: number,
  now: () => string = defaultNow,
): Promise<void> {
  await db.run('UPDATE workouts SET finished_at = ? WHERE id = ? AND finished_at IS NULL', [
    now(),
    id,
  ]);
}

/** Deletes a workout with its exercises and sets (cascade). */
export async function deleteWorkout(db: SqlDatabase, id: number): Promise<void> {
  await db.run('DELETE FROM workouts WHERE id = ?', [id]);
}

/** Appends an exercise at the end of the workout; omitted targets are null. Returns the workout_exercise id. */
export async function addWorkoutExercise(
  db: SqlDatabase,
  workoutId: number,
  exerciseId: number,
  options: WorkoutExerciseOptions = {},
): Promise<number> {
  const r = await db.run(
    `INSERT INTO workout_exercises (workout_id, exercise_id, position, superset_group,
       target_sets, rep_min, rep_max, target_duration_s, rest_s)
     VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM workout_exercises WHERE workout_id = ?),
       ?, ?, ?, ?, ?, ?)`,
    [
      workoutId,
      exerciseId,
      workoutId,
      options.supersetGroup ?? null,
      options.targetSets ?? null,
      options.repMin ?? null,
      options.repMax ?? null,
      options.targetDurationS ?? null,
      options.restS ?? null,
    ],
  );
  return r.lastInsertRowId;
}

export async function removeWorkoutExercise(
  db: SqlDatabase,
  workoutExerciseId: number,
): Promise<void> {
  await db.run('DELETE FROM workout_exercises WHERE id = ?', [workoutExerciseId]);
}

/**
 * Rewrites positions to 0..n-1: the workout exercises in `orderedIds` come first, in that
 * order, then any others of the workout in their current order. So a partial list never
 * leaves duplicate positions. Opens its own transaction; inside another one use
 * `writeWorkoutExerciseOrder`.
 */
export async function reorderWorkoutExercises(
  db: SqlDatabase,
  workoutId: number,
  orderedIds: number[],
): Promise<void> {
  await db.transaction(() => writeWorkoutExerciseOrder(db, workoutId, orderedIds));
}

/** Same as `reorderWorkoutExercises` without a transaction of its own. */
export async function writeWorkoutExerciseOrder(
  db: SqlDatabase,
  workoutId: number,
  orderedIds: number[],
): Promise<void> {
  const current = await db.all<{ id: number }>(
    'SELECT id FROM workout_exercises WHERE workout_id = ? ORDER BY position, id',
    [workoutId],
  );
  const known = new Set(current.map((r) => r.id));
  const listed = [...new Set(orderedIds)].filter((id) => known.has(id));
  const listedSet = new Set(listed);
  const order = [...listed, ...current.map((r) => r.id).filter((id) => !listedSet.has(id))];
  for (let i = 0; i < order.length; i++) {
    await db.run('UPDATE workout_exercises SET position = ? WHERE id = ?', [i, order[i]]);
  }
}

/** Appends a set (0-based position) to a workout exercise; returns the set id. */
export async function addSet(
  db: SqlDatabase,
  workoutExerciseId: number,
  input: NewSet = {},
): Promise<number> {
  const r = await db.run(
    `INSERT INTO sets (workout_exercise_id, position, kind, parent_set_id, weight_kg, reps, duration_s, distance_m, completed)
     VALUES (?, (SELECT COALESCE(MAX(position), -1) + 1 FROM sets WHERE workout_exercise_id = ?), ?, ?, ?, ?, ?, ?, 0)`,
    [
      workoutExerciseId,
      workoutExerciseId,
      input.kind ?? 'normal',
      input.parentSetId ?? null,
      input.weightKg ?? null,
      input.reps ?? null,
      input.durationS ?? null,
      input.distanceM ?? null,
    ],
  );
  return r.lastInsertRowId;
}

const PATCH_COLUMNS: Record<keyof SetPatch, string> = {
  kind: 'kind',
  parentSetId: 'parent_set_id',
  weightKg: 'weight_kg',
  reps: 'reps',
  durationS: 'duration_s',
  distanceM: 'distance_m',
};

/** Updates only the fields present in the patch. */
export async function updateSet(db: SqlDatabase, setId: number, patch: SetPatch): Promise<void> {
  const assignments: string[] = [];
  const params: unknown[] = [];
  for (const key of Object.keys(PATCH_COLUMNS) as (keyof SetPatch)[]) {
    const value = patch[key];
    if (value === undefined) continue;
    assignments.push(`${PATCH_COLUMNS[key]} = ?`);
    params.push(value);
  }
  if (assignments.length === 0) return;
  await db.run(`UPDATE sets SET ${assignments.join(', ')} WHERE id = ?`, [...params, setId]);
}

/** Marks a set as completed at `now()`. The only way to complete a set. */
export async function completeSet(
  db: SqlDatabase,
  setId: number,
  now: () => string = defaultNow,
): Promise<void> {
  await db.run('UPDATE sets SET completed = 1, completed_at = ? WHERE id = ?', [now(), setId]);
}

/** Marks a set as not completed and clears its completion time. */
export async function uncompleteSet(db: SqlDatabase, setId: number): Promise<void> {
  await db.run('UPDATE sets SET completed = 0, completed_at = NULL WHERE id = ?', [setId]);
}

export async function deleteSet(db: SqlDatabase, setId: number): Promise<void> {
  await db.run('DELETE FROM sets WHERE id = ?', [setId]);
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** YYYY-MM-DD of an ISO instant in the device's local timezone. */
export function localDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Distinct local calendar days (YYYY-MM-DD, device timezone) with a finished workout
 * started within [fromIso, toIso], ascending. The bounds are ISO instants, inclusive.
 * Grouping happens in JS because `started_at` is stored in UTC: its first 10 characters
 * are the UTC day, which is wrong near midnight.
 */
export async function listWorkoutDates(
  db: SqlDatabase,
  fromIso: string,
  toIso: string,
): Promise<string[]> {
  const rows = await db.all<{ started_at: string }>(
    `SELECT started_at FROM workouts
     WHERE finished_at IS NOT NULL AND started_at >= ? AND started_at <= ?`,
    [fromIso, toIso],
  );
  return [...new Set(rows.map((r) => localDay(r.started_at)))].sort();
}

/**
 * Finished sessions containing the exercise, oldest to newest; `limit` keeps the most recent
 * ones (null: all of them). With `before` (ISO instant), only sessions started strictly before it.
 */
export async function getExerciseHistory(
  db: SqlDatabase,
  exerciseId: number,
  limit: number | null = 10,
  options: { before?: string } = {},
): Promise<SessionLog[]> {
  const before = options.before !== undefined ? 'AND w.started_at < ?' : '';
  const workouts = await db.all<{ id: number; started_at: string }>(
    `SELECT w.id, w.started_at FROM workouts w
     WHERE w.finished_at IS NOT NULL ${before}
       AND EXISTS (SELECT 1 FROM workout_exercises we WHERE we.workout_id = w.id AND we.exercise_id = ?)
     ORDER BY w.started_at DESC, w.id DESC LIMIT ?`,
    // LIMIT -1 means no limit in SQLite.
    options.before !== undefined
      ? [options.before, exerciseId, limit ?? -1]
      : [exerciseId, limit ?? -1],
  );
  if (workouts.length === 0) return [];
  const ids = workouts.map((w) => w.id);
  const sets = await db.all<SetDbRow & { workout_id: number }>(
    `SELECT s.*, we.workout_id FROM sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id
     WHERE we.exercise_id = ? AND we.workout_id IN (${ids.map(() => '?').join(', ')})
     ORDER BY we.position, we.id, s.position, s.id`,
    [exerciseId, ...ids],
  );
  const byWorkout = new Map<number, LoggedSet[]>();
  for (const s of sets) {
    const list = byWorkout.get(s.workout_id) ?? [];
    list.push(toLoggedSet(s));
    byWorkout.set(s.workout_id, list);
  }
  return workouts
    .reverse()
    .map((w) => ({ workoutId: w.id, date: w.started_at, sets: byWorkout.get(w.id) ?? [] }));
}

/** A finished workout as listed in the history. */
export interface WorkoutSummaryRow {
  id: number;
  routineName: string | null;
  startedAt: string;
  finishedAt: string;
  exerciseCount: number;
  /** Muscle group of each exercise, in workout order (one entry per exercise). */
  muscleGroups: string[];
}

/** Muscle groups of each finished workout started within [fromIso, toIso], in workout order. */
async function workoutGroups(
  db: SqlDatabase,
  fromIso: string,
  toIso: string,
): Promise<Map<number, string[]>> {
  const rows = await db.all<{ workout_id: number; muscle_group: string }>(
    `SELECT we.workout_id, e.muscle_group FROM workout_exercises we
     JOIN workouts w ON w.id = we.workout_id
     JOIN exercises e ON e.id = we.exercise_id
     WHERE w.finished_at IS NOT NULL AND w.started_at >= ? AND w.started_at <= ?
     ORDER BY we.workout_id, we.position, we.id`,
    [fromIso, toIso],
  );
  const byWorkout = new Map<number, string[]>();
  for (const r of rows) {
    const list = byWorkout.get(r.workout_id) ?? [];
    list.push(r.muscle_group);
    byWorkout.set(r.workout_id, list);
  }
  return byWorkout;
}

/**
 * Local days (YYYY-MM-DD) with a finished workout started within [fromIso, toIso] (inclusive),
 * ascending, each with the muscle groups of that day's exercises: workouts in start order, then
 * exercise order.
 */
export async function listWorkoutDayGroups(
  db: SqlDatabase,
  fromIso: string,
  toIso: string,
): Promise<{ day: string; muscleGroups: string[] }[]> {
  const workouts = await db.all<{ id: number; started_at: string }>(
    `SELECT id, started_at FROM workouts
     WHERE finished_at IS NOT NULL AND started_at >= ? AND started_at <= ?
     ORDER BY started_at, id`,
    [fromIso, toIso],
  );
  const groups = await workoutGroups(db, fromIso, toIso);
  const byDay = new Map<string, string[]>();
  for (const w of workouts) {
    const day = localDay(w.started_at);
    byDay.set(day, [...(byDay.get(day) ?? []), ...(groups.get(w.id) ?? [])]);
  }
  return [...byDay.keys()].sort().map((day) => ({ day, muscleGroups: byDay.get(day) ?? [] }));
}

/**
 * Finished workouts started within [fromIso, toIso) (ISO instants), newest first, with the
 * name of their routine (null for a free workout or a deleted routine) and exercise count.
 */
export async function listFinishedWorkouts(
  db: SqlDatabase,
  fromIso: string,
  toIso: string,
): Promise<WorkoutSummaryRow[]> {
  const rows = await db.all<{
    id: number;
    routine_name: string | null;
    started_at: string;
    finished_at: string;
    exercise_count: number;
  }>(
    `SELECT w.id, r.name AS routine_name, w.started_at, w.finished_at,
       (SELECT COUNT(*) FROM workout_exercises we WHERE we.workout_id = w.id) AS exercise_count
     FROM workouts w LEFT JOIN routines r ON r.id = w.routine_id
     WHERE w.finished_at IS NOT NULL AND w.started_at >= ? AND w.started_at < ?
     ORDER BY w.started_at DESC, w.id DESC`,
    [fromIso, toIso],
  );
  const groups = await workoutGroups(db, fromIso, toIso);
  return rows.map((r) => ({
    id: r.id,
    routineName: r.routine_name,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    exerciseCount: r.exercise_count,
    muscleGroups: groups.get(r.id) ?? [],
  }));
}

/** One completed set of a finished workout, with where and when it was done. */
export interface CompletedSetRow {
  exerciseId: number;
  workoutId: number;
  workoutExerciseId: number;
  startedAt: string;
  set: LoggedSet;
}

/**
 * Completed sets of finished workouts, oldest first (by workout start, then exercise and set
 * position). Optional filters: one exercise, and only workouts started strictly before
 * `before` (ISO instant).
 */
export async function listCompletedSets(
  db: SqlDatabase,
  options: { exerciseId?: number; before?: string } = {},
): Promise<CompletedSetRow[]> {
  const where = ['w.finished_at IS NOT NULL', 's.completed = 1'];
  const params: unknown[] = [];
  if (options.exerciseId !== undefined) {
    where.push('we.exercise_id = ?');
    params.push(options.exerciseId);
  }
  if (options.before !== undefined) {
    where.push('w.started_at < ?');
    params.push(options.before);
  }
  const rows = await db.all<
    SetDbRow & { exercise_id: number; workout_id: number; started_at: string }
  >(
    `SELECT s.*, we.exercise_id, we.workout_id, w.started_at FROM sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     WHERE ${where.join(' AND ')}
     ORDER BY w.started_at, w.id, we.position, we.id, s.position, s.id`,
    params,
  );
  return rows.map((r) => ({
    exerciseId: r.exercise_id,
    workoutId: r.workout_id,
    workoutExerciseId: r.workout_exercise_id,
    startedAt: r.started_at,
    set: toLoggedSet(r),
  }));
}
