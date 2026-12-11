import { getExercise, type Exercise } from '../db/exerciseRepo';
import { getRoutine } from '../db/routineRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import {
  addSet,
  addWorkoutExercise,
  completeSet,
  deleteWorkout,
  finishWorkout,
  getExerciseHistory,
  getWorkout,
  insertWorkout,
  localDay,
  reorderWorkoutExercises,
  updateSet,
  writeWorkoutExerciseOrder,
  type NewSet,
  type SetRow,
  type WorkoutExerciseDetail,
} from '../db/workoutRepo';
import type { MovementFamily } from '../domain/families';
import { suggestNext, type Suggestion, type SuggestionReason } from '../domain/overload';
import { prefillSets } from '../domain/prefill';
import { hasAnyValue } from '../domain/stats';
import type { ExerciseType, LoggedSet, SessionLog, SetKind } from '../domain/types';
import { roundKg } from '../domain/units';
import { exerciseImages } from './exercises';
import { toCalendarDay, type CalendarDay } from './consistency';
import { dayStartIso, todayKey } from './days';
import { loadDays } from './plans';
import { getAppSettings } from './settings';

export type { Suggestion, SuggestionReason };

/** Values of the set at the same position in the last finished session of the exercise. */
export interface PreviousSet {
  kind: SetKind;
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
}

/** One set row of the workout screen. Weights in kg. */
export interface SetView {
  id: number;
  /** 0-based, contiguous within the exercise. */
  position: number;
  kind: SetKind;
  /** First set of the drop set for `drop` sub-sets, else null. */
  parentSetId: number | null;
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
  completed: boolean;
  completedAt: string | null;
  /** "Anterior" column; null when the last session had no set at this position. */
  previous: PreviousSet | null;
}

/** Targets copied from the routine when the workout started (all null for ad-hoc exercises). */
export interface WorkoutTargets {
  sets: number | null;
  repMin: number | null;
  repMax: number | null;
  durationS: number | null;
  restS: number | null;
}

/** One exercise card of the workout screen. */
export interface WorkoutExerciseView {
  workoutExerciseId: number;
  exerciseId: number;
  /** 0-based, contiguous. */
  position: number;
  nameEs: string;
  nameEn: string;
  type: ExerciseType;
  muscleGroup: string;
  equipment: string | null;
  /** Library image keys (start, end); empty for custom exercises. */
  images: string[];
  /** Exercises sharing a non-null group form a superset. */
  supersetGroup: number | null;
  targets: WorkoutTargets;
  /** Progressive-overload suggestion from the finished history, or null. */
  suggestion: Suggestion | null;
  sets: SetView[];
}

/** Which set the screen should highlight (the notebook line marked "Ahora") and attach the steppers to. */
export interface ActiveSet {
  workoutExerciseId: number;
  setId: number;
}

/** Everything the "Entreno en curso" screen draws. */
export interface WorkoutView {
  id: number;
  routineId: number | null;
  routineName: string | null;
  startedAt: string;
  finishedAt: string | null;
  exercises: WorkoutExerciseView[];
  completedSets: number;
  totalSets: number;
  /** Next set to do (see `pickActiveSet`), or null when every set is completed. */
  active: ActiveSet | null;
}

/** Thrown when a workout is started while another one is still in progress. */
export class WorkoutInProgressError extends Error {
  constructor(readonly workoutId: number) {
    super(`Workout ${workoutId} is still in progress`);
    this.name = 'WorkoutInProgressError';
  }
}

/** Sessions of history used for the suggestion and the prefill. */
export const HISTORY_SESSIONS = 10;
/** Sets created for an ad-hoc exercise with no history. */
export const AD_HOC_SETS = 3;

const defaultNow = (): string => new Date().toISOString();

interface TargetInput {
  targetSets: number | null;
  repMin: number | null;
  repMax: number | null;
}

/** Suggestion for the exercise; rep-based types need a rep range, cardio never has one. */
function suggestionFor(
  type: ExerciseType,
  history: SessionLog[],
  target: TargetInput,
  stepKg: number,
): Suggestion | null {
  if (type === 'cardio') return null;
  if (type === 'time') return suggestNext(type, history, { repMin: 0, repMax: 0 }, stepKg);
  if (target.repMin === null || target.repMax === null) return null;
  return suggestNext(type, history, { repMin: target.repMin, repMax: target.repMax }, stepKg);
}

/** Reads history and computes the prefilled sets for one exercise (no writes). */
async function plannedSets(
  db: SqlDatabase,
  exercise: Exercise,
  target: TargetInput,
  stepKg: number,
): Promise<LoggedSet[]> {
  const history = await getExerciseHistory(db, exercise.id, HISTORY_SESSIONS);
  const last = lastCompletedSession(history);
  const suggestion = suggestionFor(exercise.type, history, target, stepKg);
  const count = target.targetSets ?? (last ? 0 : AD_HOC_SETS);
  return prefillSets(last, suggestion, count);
}

/**
 * The most recent session with at least one completed set, keeping only its completed sets
 * (sets never marked done, or done with no values at all, are not copied nor shown as
 * "previous"). Null when there is none.
 */
function lastCompletedSession(history: SessionLog[]): SessionLog | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const sets = history[i].sets.filter((s) => s.completed && hasAnyValue(s));
    if (sets.length > 0) return { ...history[i], sets };
  }
  return null;
}

/**
 * Drop-set linking rule, by index: a `drop` hangs off the nearest earlier set of kind
 * `normal`; a drop with no normal set before it becomes `normal`. Non-drops have no parent.
 */
function resolveDrops(kinds: SetKind[]): { kind: SetKind; parent: number | null }[] {
  let lastNormal: number | null = null;
  return kinds.map((k, i) => {
    const kind: SetKind = k === 'drop' && lastNormal === null ? 'normal' : k;
    const parent = kind === 'drop' ? lastNormal : null;
    if (kind === 'normal') lastNormal = i;
    return { kind, parent };
  });
}

/**
 * Inserts prefilled sets in order, linking drops with `resolveDrops` (prefill leaves
 * parentSetId null). No transaction of its own.
 */
async function insertSets(db: SqlDatabase, workoutExerciseId: number, sets: LoggedSet[]) {
  const links = resolveDrops(sets.map((s) => s.kind));
  const ids: number[] = [];
  for (let i = 0; i < sets.length; i++) {
    const s = sets[i];
    const { kind, parent } = links[i];
    ids.push(
      await addSet(db, workoutExerciseId, {
        kind,
        parentSetId: parent === null ? null : ids[parent],
        weightKg: s.weightKg,
        reps: s.reps,
        durationS: s.durationS,
        distanceM: s.distanceM,
      }),
    );
  }
}

async function requireExercise(db: SqlDatabase, id: number): Promise<Exercise> {
  const e = await getExercise(db, id);
  if (!e) throw new Error(`Exercise ${id} not found`);
  return e;
}

/** Id of the workout in progress, or null. */
export async function getActiveWorkoutId(db: SqlDatabase): Promise<number | null> {
  const row = await db.get<{ id: number }>(
    'SELECT id FROM workouts WHERE finished_at IS NULL ORDER BY started_at DESC, id DESC LIMIT 1',
  );
  return row ? row.id : null;
}

async function assertNoActiveWorkout(db: SqlDatabase): Promise<void> {
  const active = await getActiveWorkoutId(db);
  if (active !== null) throw new WorkoutInProgressError(active);
}

/**
 * Starts a workout from a routine: copies its exercises and targets, prefills the sets from the
 * last session and the overload suggestion, and re-links drop sets. One transaction.
 */
export async function startWorkoutFromRoutine(
  db: SqlDatabase,
  routineId: number,
  now: () => string = defaultNow,
): Promise<number> {
  await assertNoActiveWorkout(db);
  const routine = await getRoutine(db, routineId);
  if (!routine) throw new Error(`Routine ${routineId} not found`);
  const { weightStepKg } = await getAppSettings(db);
  const plans: LoggedSet[][] = [];
  for (const item of routine.exercises) {
    const exercise = await requireExercise(db, item.exerciseId);
    plans.push(await plannedSets(db, exercise, item, weightStepKg));
  }
  let workoutId = 0;
  await db.transaction(async () => {
    await assertNoActiveWorkout(db);
    workoutId = await insertWorkout(db, routineId, now);
    const rows = await db.all<{ id: number }>(
      'SELECT id FROM workout_exercises WHERE workout_id = ? ORDER BY position, id',
      [workoutId],
    );
    if (rows.length !== plans.length) throw new Error('Routine changed while starting');
    for (let i = 0; i < rows.length; i++) await insertSets(db, rows[i].id, plans[i]);
  });
  return workoutId;
}

/** Starts a workout with no exercises ("Entreno libre"). */
export async function startEmptyWorkout(
  db: SqlDatabase,
  now: () => string = defaultNow,
): Promise<number> {
  await assertNoActiveWorkout(db);
  let workoutId = 0;
  await db.transaction(async () => {
    await assertNoActiveWorkout(db);
    workoutId = await insertWorkout(db, null, now);
  });
  return workoutId;
}

/** The superset-aware choice of the next set to do (pure; see WorkoutView.active). */
export function pickActiveSet(
  exercises: Pick<WorkoutExerciseView, 'workoutExerciseId' | 'supersetGroup' | 'sets'>[],
): ActiveSet | null {
  // Exercises are visited in order; a superset is handled as one block the first time one
  // of its members is reached. Inside the block the member with the fewest completed sets
  // goes next (ties: the earlier one), so A1, B1, A2, B2... alternate.
  const done = new Set<number>();
  for (const ex of exercises) {
    if (done.has(ex.workoutExerciseId)) continue;
    const block =
      ex.supersetGroup === null
        ? [ex]
        : exercises.filter((e) => e.supersetGroup === ex.supersetGroup);
    block.forEach((e) => done.add(e.workoutExerciseId));
    let best: { ex: (typeof block)[number]; completed: number } | null = null;
    for (const e of block) {
      if (!e.sets.some((s) => !s.completed)) continue;
      const completed = e.sets.filter((s) => s.completed).length;
      if (!best || completed < best.completed) best = { ex: e, completed };
    }
    if (best) {
      const set = best.ex.sets.find((s) => !s.completed)!;
      return { workoutExerciseId: best.ex.workoutExerciseId, setId: set.id };
    }
  }
  return null;
}

function toPrevious(s: LoggedSet | undefined): PreviousSet | null {
  if (!s) return null;
  return {
    kind: s.kind,
    weightKg: s.weightKg,
    reps: s.reps,
    durationS: s.durationS,
    distanceM: s.distanceM,
  };
}

async function exerciseView(
  db: SqlDatabase,
  workoutId: number,
  startedAt: string,
  we: WorkoutExerciseDetail,
  position: number,
  stepKg: number,
): Promise<WorkoutExerciseView> {
  const exercise = await requireExercise(db, we.exerciseId);
  // Only sessions started before this workout, so an old workout shows its own "previous".
  const history = (
    await getExerciseHistory(db, we.exerciseId, HISTORY_SESSIONS, { before: startedAt })
  ).filter((h) => h.workoutId !== workoutId);
  const last = lastCompletedSession(history);
  return {
    workoutExerciseId: we.id,
    exerciseId: we.exerciseId,
    position,
    nameEs: exercise.nameEs,
    nameEn: exercise.nameEn,
    type: exercise.type,
    muscleGroup: exercise.muscleGroup,
    equipment: exercise.equipment,
    images: exerciseImages(exercise),
    supersetGroup: we.supersetGroup,
    targets: {
      sets: we.targetSets,
      repMin: we.repMin,
      repMax: we.repMax,
      durationS: we.targetDurationS,
      restS: we.restS,
    },
    suggestion: suggestionFor(exercise.type, history, we, stepKg),
    sets: we.sets.map((s: SetRow, i) => ({
      id: s.id,
      position: i,
      kind: s.kind,
      parentSetId: s.parentSetId,
      weightKg: s.weightKg,
      reps: s.reps,
      durationS: s.durationS,
      distanceM: s.distanceM,
      completed: s.completed,
      completedAt: s.completedAt,
      previous: toPrevious(last?.sets[i]),
    })),
  };
}

/** Full view model of a workout (active or finished), or null if it does not exist. */
export async function getWorkoutView(db: SqlDatabase, id: number): Promise<WorkoutView | null> {
  const w = await getWorkout(db, id);
  if (!w) return null;
  const { weightStepKg } = await getAppSettings(db);
  const routine =
    w.routineId === null
      ? null
      : await db.get<{ name: string }>('SELECT name FROM routines WHERE id = ?', [w.routineId]);
  const exercises: WorkoutExerciseView[] = [];
  for (let i = 0; i < w.exercises.length; i++) {
    exercises.push(await exerciseView(db, w.id, w.startedAt, w.exercises[i], i, weightStepKg));
  }
  const sets = exercises.flatMap((e) => e.sets);
  return {
    id: w.id,
    routineId: w.routineId,
    routineName: routine?.name ?? null,
    startedAt: w.startedAt,
    finishedAt: w.finishedAt,
    exercises,
    completedSets: sets.filter((s) => s.completed).length,
    totalSets: sets.length,
    active: pickActiveSet(exercises),
  };
}

/** View model of the workout in progress, or null when there is none. */
export async function getActiveWorkoutView(db: SqlDatabase): Promise<WorkoutView | null> {
  const id = await getActiveWorkoutId(db);
  return id === null ? null : getWorkoutView(db, id);
}

interface SetContext {
  id: number;
  kind: SetKind;
  weight_kg: number | null;
  reps: number | null;
  duration_s: number | null;
  distance_m: number | null;
  parent_set_id: number | null;
  workout_exercise_id: number;
  workout_id: number;
  position: number;
  superset_group: number | null;
  rest_s: number | null;
}

async function setContext(db: SqlDatabase, setId: number): Promise<SetContext> {
  const row = await db.get<SetContext>(
    `SELECT s.id, s.kind, s.weight_kg, s.reps, s.duration_s, s.distance_m, s.parent_set_id,
       s.workout_exercise_id, we.workout_id, we.position, we.superset_group, we.rest_s
     FROM sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
     WHERE s.id = ?`,
    [setId],
  );
  if (!row) throw new Error(`Set ${setId} not found`);
  return row;
}

/**
 * "Siguiente ejercicio": marks every set of one workout exercise as done, in one transaction.
 * Sets already done keep their completion time. In a superset only that member is touched.
 */
export async function completeExerciseSets(
  db: SqlDatabase,
  workoutExerciseId: number,
  now: () => string = defaultNow,
): Promise<void> {
  await db.transaction(async () => {
    const we = await db.get<{ id: number }>('SELECT id FROM workout_exercises WHERE id = ?', [
      workoutExerciseId,
    ]);
    if (!we) throw new Error(`Workout exercise ${workoutExerciseId} not found`);
    const pending = await db.all<{ id: number }>(
      'SELECT id FROM sets WHERE workout_exercise_id = ? AND completed = 0 ORDER BY position',
      [workoutExerciseId],
    );
    for (const { id } of pending) await completeSet(db, id, now);
  });
}

/** Deltas for the −/+ steppers; null values count as 0 and results never go below 0. */
export interface SetAdjustment {
  weightDeltaKg?: number;
  repsDelta?: number;
  durationDeltaS?: number;
}

function bump(
  value: number | null,
  delta: number | undefined,
  round: (n: number) => number,
): number | undefined {
  if (delta === undefined) return undefined;
  return Math.max(0, round((value ?? 0) + delta));
}

/**
 * Applies stepper deltas to a set. The weight is rounded to 1e-9 kg (`roundKg`), so lb steps
 * stored in kg read back as exact lb values; reps and seconds are whole numbers.
 */
export async function adjustSet(
  db: SqlDatabase,
  setId: number,
  delta: SetAdjustment,
): Promise<void> {
  const s = await setContext(db, setId);
  await updateSet(db, setId, {
    weightKg: bump(s.weight_kg, delta.weightDeltaKg, roundKg),
    reps: bump(s.reps, delta.repsDelta, Math.round),
    durationS: bump(s.duration_s, delta.durationDeltaS, Math.round),
  });
}

/** Absolute values typed into a set (tap the number of a stepper); undefined leaves it alone. */
export interface SetValues {
  weightKg?: number;
  reps?: number;
  durationS?: number;
}

function absolute(value: number | undefined, round: (n: number) => number): number | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return Math.max(0, round(value));
}

/**
 * Writes typed values to a set: the same rules as `adjustSet` (weight rounded to 1e-9 kg so a
 * weight typed in lb reads back as the same lb, whole reps and seconds, never below 0). Values
 * that are not finite numbers are ignored.
 */
export async function setSetValues(
  db: SqlDatabase,
  setId: number,
  values: SetValues,
): Promise<void> {
  await setContext(db, setId);
  await updateSet(db, setId, {
    weightKg: absolute(values.weightKg, roundKg),
    reps: absolute(values.reps, Math.round),
    durationS: absolute(values.durationS, Math.round),
  });
}

/**
 * Re-links the drop sets of a workout exercise with `resolveDrops` (a drop hangs off the
 * nearest earlier normal set, or becomes normal). No transaction of its own.
 */
async function relinkDrops(db: SqlDatabase, workoutExerciseId: number): Promise<void> {
  const sets = await db.all<{ id: number; kind: SetKind; parent_set_id: number | null }>(
    'SELECT id, kind, parent_set_id FROM sets WHERE workout_exercise_id = ? ORDER BY position, id',
    [workoutExerciseId],
  );
  const links = resolveDrops(sets.map((s) => s.kind));
  for (let i = 0; i < sets.length; i++) {
    const s = sets[i];
    const kind = links[i].kind;
    const p = links[i].parent;
    const parent = p === null ? null : sets[p].id;
    if (kind !== s.kind || parent !== s.parent_set_id) {
      await updateSet(db, s.id, { kind, parentSetId: parent });
    }
  }
}

/** Rewrites set positions to 0..n-1 in their current order. No transaction of its own. */
async function compactSetPositions(db: SqlDatabase, workoutExerciseId: number): Promise<void> {
  const sets = await db.all<{ id: number }>(
    'SELECT id FROM sets WHERE workout_exercise_id = ? ORDER BY position, id',
    [workoutExerciseId],
  );
  for (let i = 0; i < sets.length; i++) {
    await db.run('UPDATE sets SET position = ? WHERE id = ?', [i, sets[i].id]);
  }
}

/**
 * Changes a set's type (Normal / Calentamiento / Drop set) and re-links the exercise's drops.
 * The first set cannot be a drop: it stays normal.
 */
export async function setSetKind(db: SqlDatabase, setId: number, kind: SetKind): Promise<void> {
  const s = await setContext(db, setId);
  await db.transaction(async () => {
    await updateSet(db, setId, { kind, parentSetId: null });
    await relinkDrops(db, s.workout_exercise_id);
  });
}

/**
 * First set to add to an exercise with no sets in a finished workout: the first normal set
 * (else the first set) of the exercise's last session started before that workout, as a
 * normal set; null values when there is no such session.
 */
async function pastPrefill(
  db: SqlDatabase,
  exerciseId: number,
  workoutId: number,
  startedAt: string,
): Promise<NewSet> {
  const history = (
    await getExerciseHistory(db, exerciseId, HISTORY_SESSIONS, { before: startedAt })
  ).filter((h) => h.workoutId !== workoutId);
  const sets = prefillSets(lastCompletedSession(history), null, 0);
  const s = sets.find((x) => x.kind === 'normal') ?? sets[0];
  if (!s) return {};
  return { weightKg: s.weightKg, reps: s.reps, durationS: s.durationS, distanceM: s.distanceM };
}

/**
 * Appends a copy of the exercise's last set (a drop keeps its parent); returns its id. In the
 * workout in progress the copy is not completed. In a finished workout (editing a past
 * session) it is added already completed, at the workout's finish time, so it counts (also
 * when the copied set was never completed); with no set to copy it is prefilled from the
 * exercise's previous session, or left empty.
 */
export async function addSetLike(db: SqlDatabase, workoutExerciseId: number): Promise<number> {
  const workout = await db.get<{
    id: number;
    started_at: string;
    finished_at: string | null;
    exercise_id: number;
  }>(
    `SELECT w.id, w.started_at, w.finished_at, we.exercise_id FROM workouts w
     JOIN workout_exercises we ON we.workout_id = w.id WHERE we.id = ?`,
    [workoutExerciseId],
  );
  const finishedAt = workout?.finished_at ?? null;
  const last = await db.get<{
    kind: SetKind;
    parent_set_id: number | null;
    weight_kg: number | null;
    reps: number | null;
    duration_s: number | null;
    distance_m: number | null;
  }>(
    `SELECT kind, parent_set_id, weight_kg, reps, duration_s, distance_m FROM sets
     WHERE workout_exercise_id = ? ORDER BY position DESC, id DESC LIMIT 1`,
    [workoutExerciseId],
  );
  const input: NewSet = last
    ? {
        kind: last.kind,
        parentSetId: last.parent_set_id,
        weightKg: last.weight_kg,
        reps: last.reps,
        durationS: last.duration_s,
        distanceM: last.distance_m,
      }
    : {};
  if (finishedAt === null || !workout) return addSet(db, workoutExerciseId, input);
  const values = last
    ? input
    : await pastPrefill(db, workout.exercise_id, workout.id, workout.started_at);
  let id = 0;
  await db.transaction(async () => {
    id = await addSet(db, workoutExerciseId, values);
    await completeSet(db, id, () => finishedAt);
  });
  return id;
}

/**
 * Deletes a set and keeps positions 0..n-1. Deleting the first set of a drop set also deletes
 * its drop sub-sets (schema cascade).
 */
export async function deleteSet(db: SqlDatabase, setId: number): Promise<void> {
  const s = await setContext(db, setId);
  await db.transaction(async () => {
    await db.run('DELETE FROM sets WHERE id = ?', [setId]);
    await compactSetPositions(db, s.workout_exercise_id);
  });
}

/**
 * Appends exercises to a workout, each prefilled from its last session (or AD_HOC_SETS empty
 * sets). Targets are null. Returns the workout_exercise ids.
 * Throws if the workout does not exist or is already finished.
 */
export async function addExercisesToWorkout(
  db: SqlDatabase,
  workoutId: number,
  exerciseIds: number[],
): Promise<number[]> {
  const workout = await db.get<{ finished_at: string | null }>(
    'SELECT finished_at FROM workouts WHERE id = ?',
    [workoutId],
  );
  if (!workout) throw new Error(`Workout ${workoutId} not found`);
  if (workout.finished_at !== null) throw new Error(`Workout ${workoutId} is already finished`);
  const { weightStepKg } = await getAppSettings(db);
  const noTarget: TargetInput = { targetSets: null, repMin: null, repMax: null };
  const plans: LoggedSet[][] = [];
  for (const id of exerciseIds) {
    plans.push(await plannedSets(db, await requireExercise(db, id), noTarget, weightStepKg));
  }
  const ids: number[] = [];
  await db.transaction(async () => {
    for (let i = 0; i < exerciseIds.length; i++) {
      const weId = await addWorkoutExercise(db, workoutId, exerciseIds[i]);
      await insertSets(db, weId, plans[i]);
      ids.push(weId);
    }
  });
  return ids;
}

/** Removes an exercise (and its sets) from the workout and keeps positions 0..n-1. */
export async function removeExercise(db: SqlDatabase, workoutExerciseId: number): Promise<void> {
  const row = await db.get<{ workout_id: number }>(
    'SELECT workout_id FROM workout_exercises WHERE id = ?',
    [workoutExerciseId],
  );
  if (!row) return;
  await db.transaction(async () => {
    await db.run('DELETE FROM workout_exercises WHERE id = ?', [workoutExerciseId]);
    await writeWorkoutExerciseOrder(db, row.workout_id, []);
  });
}

/** Moves an exercise one place up or down; always rewrites every position to 0..n-1. */
export async function moveExercise(
  db: SqlDatabase,
  workoutId: number,
  workoutExerciseId: number,
  direction: 'up' | 'down',
): Promise<void> {
  const order = (
    await db.all<{ id: number }>(
      'SELECT id FROM workout_exercises WHERE workout_id = ? ORDER BY position, id',
      [workoutId],
    )
  ).map((r) => r.id);
  const i = order.indexOf(workoutExerciseId);
  const j = direction === 'up' ? i - 1 : i + 1;
  if (i >= 0 && j >= 0 && j < order.length) [order[i], order[j]] = [order[j], order[i]];
  await reorderWorkoutExercises(db, workoutId, order);
}

/**
 * Finishes the workout in progress. Idempotent: with no workout in
 * progress it does nothing and returns null; otherwise returns the finished workout's id.
 */
export async function finishActiveWorkout(
  db: SqlDatabase,
  now: () => string = defaultNow,
): Promise<number | null> {
  const id = await getActiveWorkoutId(db);
  if (id === null) return null;
  await db.transaction(async () => {
    await finishWorkout(db, id, now);
  });
  return id;
}

/** Deletes the workout in progress with all its sets. */
export async function discardActiveWorkout(db: SqlDatabase): Promise<void> {
  const id = await getActiveWorkoutId(db);
  await db.transaction(async () => {
    if (id !== null) await deleteWorkout(db, id);
  });
}

/**
 * A local day of the week rack: its finished workouts (and the movement family of what was
 * trained), activities and plan, shown like a calendar day.
 */
export interface TrainedDay extends Omit<CalendarDay, 'gymFamily'> {
  /** Local YYYY-MM-DD. */
  day: string;
  /** The family most of the day's gym exercises belong to; null when it had none. */
  family: MovementFamily | null;
}

/**
 * Local days within [fromIso, toIso] with a finished workout started in that span, an
 * activity or a plan, ascending. Activities and plans count for the days that start within
 * [fromIso, toIso). `today` (local YYYY-MM-DD) sets the plans' status.
 */
export async function listTrainedDays(
  db: SqlDatabase,
  fromIso: string,
  toIso: string,
  today: string = todayKey(),
): Promise<TrainedDay[]> {
  const out: TrainedDay[] = [];
  for (const [day, b] of await loadDays(db, localDay(fromIso), localDay(toIso), today)) {
    const start = dayStartIso(day);
    const wholeDay = start >= fromIso && start < toIso;
    const bundle = {
      workouts: b.workouts.filter((w) => w.startedAt >= fromIso && w.startedAt <= toIso),
      activities: wholeDay ? b.activities : [],
      plan: wholeDay ? b.plan : null,
    };
    if (bundle.workouts.length === 0 && bundle.activities.length === 0 && !bundle.plan) continue;
    const { gymFamily, ...rest } = toCalendarDay(bundle);
    out.push({ day, ...rest, family: gymFamily });
  }
  return out;
}
