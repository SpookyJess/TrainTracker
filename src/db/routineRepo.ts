import type { SqlDatabase } from './SqlDatabase';

export interface Routine {
  id: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoutineExerciseInput {
  exerciseId: number;
  supersetGroup: number | null;
  targetSets: number;
  repMin: number | null;
  repMax: number | null;
  targetDurationS: number | null;
  restS: number | null;
}

export interface RoutineExerciseDetail extends RoutineExerciseInput {
  id: number;
  routineId: number;
  position: number;
}

export interface RoutineDetail extends Routine {
  exercises: RoutineExerciseDetail[];
}

interface RoutineRow {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

interface RoutineExerciseRow {
  id: number;
  routine_id: number;
  exercise_id: number;
  position: number;
  superset_group: number | null;
  target_sets: number;
  rep_min: number | null;
  rep_max: number | null;
  target_duration_s: number | null;
  rest_s: number | null;
}

const defaultNow = (): string => new Date().toISOString();

function toRoutine(r: RoutineRow): Routine {
  return { id: r.id, name: r.name, createdAt: r.created_at, updatedAt: r.updated_at };
}

function toRoutineExercise(r: RoutineExerciseRow): RoutineExerciseDetail {
  return {
    id: r.id,
    routineId: r.routine_id,
    exerciseId: r.exercise_id,
    position: r.position,
    supersetGroup: r.superset_group,
    targetSets: r.target_sets,
    repMin: r.rep_min,
    repMax: r.rep_max,
    targetDurationS: r.target_duration_s,
    restS: r.rest_s,
  };
}

const INSERT_ITEM = `INSERT INTO routine_exercises
  (routine_id, exercise_id, position, superset_group, target_sets, rep_min, rep_max, target_duration_s, rest_s)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function itemParams(routineId: number, position: number, i: RoutineExerciseInput): unknown[] {
  return [
    routineId,
    i.exerciseId,
    position,
    i.supersetGroup,
    i.targetSets,
    i.repMin,
    i.repMax,
    i.targetDurationS,
    i.restS,
  ];
}

export async function createRoutine(
  db: SqlDatabase,
  name: string,
  now: () => string = defaultNow,
): Promise<number> {
  const ts = now();
  const r = await db.run('INSERT INTO routines (name, created_at, updated_at) VALUES (?, ?, ?)', [
    name,
    ts,
    ts,
  ]);
  return r.lastInsertRowId;
}

export async function renameRoutine(
  db: SqlDatabase,
  id: number,
  name: string,
  now: () => string = defaultNow,
): Promise<void> {
  await db.run('UPDATE routines SET name = ?, updated_at = ? WHERE id = ?', [name, now(), id]);
}

export async function deleteRoutine(db: SqlDatabase, id: number): Promise<void> {
  await db.run('DELETE FROM routines WHERE id = ?', [id]);
}

export async function listRoutines(db: SqlDatabase): Promise<Routine[]> {
  const rows = await db.all<RoutineRow>(
    'SELECT id, name, created_at, updated_at FROM routines ORDER BY name COLLATE NOCASE, id',
  );
  return rows.map(toRoutine);
}

export async function getRoutine(db: SqlDatabase, id: number): Promise<RoutineDetail | null> {
  const row = await db.get<RoutineRow>(
    'SELECT id, name, created_at, updated_at FROM routines WHERE id = ?',
    [id],
  );
  if (!row) return null;
  const items = await db.all<RoutineExerciseRow>(
    'SELECT * FROM routine_exercises WHERE routine_id = ? ORDER BY position, id',
    [id],
  );
  return { ...toRoutine(row), exercises: items.map(toRoutineExercise) };
}

/**
 * Replaces the routine's exercise list; array order becomes the position. Opens its own
 * transaction; inside another one use `replaceRoutineExercises`.
 */
export async function setRoutineExercises(
  db: SqlDatabase,
  routineId: number,
  items: RoutineExerciseInput[],
  now: () => string = defaultNow,
): Promise<void> {
  await db.transaction(() => replaceRoutineExercises(db, routineId, items, now));
}

/** Same as `setRoutineExercises` without a transaction of its own. */
export async function replaceRoutineExercises(
  db: SqlDatabase,
  routineId: number,
  items: RoutineExerciseInput[],
  now: () => string = defaultNow,
): Promise<void> {
  await db.run('DELETE FROM routine_exercises WHERE routine_id = ?', [routineId]);
  for (let i = 0; i < items.length; i++) {
    await db.run(INSERT_ITEM, itemParams(routineId, i, items[i]));
  }
  await db.run('UPDATE routines SET updated_at = ? WHERE id = ?', [now(), routineId]);
}

/**
 * Copies a routine with its exercises. `name` defaults to the original name plus " (copy)";
 * the app passes a translated name (see the routines service). Opens its own transaction.
 */
export async function duplicateRoutine(
  db: SqlDatabase,
  id: number,
  now: () => string = defaultNow,
  name?: string,
): Promise<number> {
  const source = await getRoutine(db, id);
  if (!source) throw new Error(`Routine ${id} not found`);
  let copyId = 0;
  await db.transaction(async () => {
    copyId = await createRoutine(db, name ?? `${source.name} (copy)`, now);
    for (const e of source.exercises) {
      await db.run(INSERT_ITEM, itemParams(copyId, e.position, e));
    }
  });
  return copyId;
}
