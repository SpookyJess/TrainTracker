import { getExercise, listExercises } from '../db/exerciseRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import { listCompletedSets } from '../db/workoutRepo';
import { bestSet, isBetterSet } from '../domain/records';
import type { ExerciseType, LoggedSet } from '../domain/types';

/**
 * Values of a record set (weights in kg). Only the fields of the exercise type are filled:
 * weight_reps → weightKg + reps; bodyweight → reps + weightKg (ballast, null when none);
 * time → durationS; cardio → distanceM + durationS (its time, if logged).
 */
export interface RecordBest {
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
}

/** Best set ("récord") of one exercise. */
export interface RecordRow {
  exerciseId: number;
  /** Spanish name (the user's name for custom exercises). */
  name: string;
  /** English name (same as `name` for custom exercises). */
  nameEn: string;
  type: ExerciseType;
  best: RecordBest;
  /** `started_at` (ISO) of the session where the record set was done (the first one on a tie). */
  date: string;
}

export interface RecordCheck {
  /**
   * True when the exercise's best set in this workout beats every earlier session. False when
   * there is no earlier counting set (first time).
   */
  isNew: boolean;
  best: RecordBest;
}

/** The record fields of a set for its exercise type (see RecordBest). */
export function toRecordBest(type: ExerciseType, s: LoggedSet): RecordBest {
  switch (type) {
    case 'weight_reps':
      return { weightKg: s.weightKg, reps: s.reps, durationS: null, distanceM: null };
    case 'bodyweight':
      return {
        weightKg: s.weightKg !== null && s.weightKg > 0 ? s.weightKg : null,
        reps: s.reps,
        durationS: null,
        distanceM: null,
      };
    case 'time':
      return { weightKg: null, reps: null, durationS: s.durationS, distanceM: null };
    case 'cardio':
      return {
        weightKg: null,
        reps: null,
        durationS: s.durationS !== null && s.durationS > 0 ? s.durationS : null,
        distanceM: s.distanceM,
      };
  }
}

/**
 * Records of every exercise with at least one counting set in a finished workout, in Spanish
 * alphabetical order. `query` filters by name like the exercise search (accents and case
 * ignored, every word must match). Computed from the logged sets each time (no cache), so
 * edits to past sessions are reflected at once.
 */
export async function listRecords(db: SqlDatabase, query?: string): Promise<RecordRow[]> {
  const exercises = await listExercises(db, { search: query });
  if (exercises.length === 0) return [];
  const byExercise = new Map<number, { sets: LoggedSet[]; dates: string[] }>();
  for (const row of await listCompletedSets(db)) {
    const entry = byExercise.get(row.exerciseId) ?? { sets: [], dates: [] };
    entry.sets.push(row.set);
    entry.dates.push(row.startedAt);
    byExercise.set(row.exerciseId, entry);
  }
  const records: RecordRow[] = [];
  for (const e of exercises) {
    const entry = byExercise.get(e.id);
    if (!entry) continue;
    const best = bestSet(e.type, entry.sets);
    if (!best) continue;
    records.push({
      exerciseId: e.id,
      name: e.nameEs,
      nameEn: e.nameEn,
      type: e.type,
      best: toRecordBest(e.type, best),
      date: entry.dates[entry.sets.indexOf(best)],
    });
  }
  return records;
}

interface SetFields {
  kind: LoggedSet['kind'];
  parent_set_id: number | null;
  weight_kg: number | null;
  reps: number | null;
  duration_s: number | null;
  distance_m: number | null;
  completed: number;
}

function toLogged(s: SetFields): LoggedSet {
  return {
    kind: s.kind,
    parentSetId: s.parent_set_id,
    weightKg: s.weight_kg,
    reps: s.reps,
    durationS: s.duration_s,
    distanceM: s.distance_m,
    completed: s.completed === 1,
  };
}

/**
 * Record check for "Siguiente ejercicio" / "Terminar": the best set of this workout exercise
 * against the completed sets of the same exercise in every finished workout started before
 * this one, and in earlier entries of the same exercise within this workout. `isNew` needs an
 * earlier counting set to beat: the first session of an exercise is never a new record.
 * Null when the workout exercise does not exist or has no counting set.
 */
export async function exerciseRecordAfter(
  db: SqlDatabase,
  workoutExerciseId: number,
): Promise<RecordCheck | null> {
  const we = await db.get<{
    exercise_id: number;
    workout_id: number;
    position: number;
    started_at: string;
  }>(
    `SELECT we.exercise_id, we.workout_id, we.position, w.started_at FROM workout_exercises we
     JOIN workouts w ON w.id = we.workout_id WHERE we.id = ?`,
    [workoutExerciseId],
  );
  if (!we) return null;
  const exercise = await getExercise(db, we.exercise_id);
  if (!exercise) return null;
  const sets = await db.all<SetFields>(
    `SELECT kind, parent_set_id, weight_kg, reps, duration_s, distance_m, completed FROM sets
     WHERE workout_exercise_id = ? ORDER BY position, id`,
    [workoutExerciseId],
  );
  const current = bestSet(exercise.type, sets.map(toLogged));
  if (!current) return null;
  const earlier = await listCompletedSets(db, { exerciseId: exercise.id, before: we.started_at });
  const sameWorkout = await db.all<SetFields>(
    `SELECT s.kind, s.parent_set_id, s.weight_kg, s.reps, s.duration_s, s.distance_m, s.completed
     FROM sets s JOIN workout_exercises other ON other.id = s.workout_exercise_id
     WHERE other.workout_id = ? AND other.exercise_id = ? AND s.completed = 1
       AND (other.position < ? OR (other.position = ? AND other.id < ?))`,
    [we.workout_id, exercise.id, we.position, we.position, workoutExerciseId],
  );
  const previous = bestSet(exercise.type, [
    ...earlier.map((r) => r.set),
    ...sameWorkout.map(toLogged),
  ]);
  return {
    // The first time an exercise is done there is nothing to beat: not a record.
    isNew: previous !== null && isBetterSet(exercise.type, current, previous),
    best: toRecordBest(exercise.type, current),
  };
}
