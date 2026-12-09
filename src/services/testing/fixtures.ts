// Test-only helpers for the services tests (Node, better-sqlite3). Not used by the app.
import { syncLibrary } from '../../db/librarySync';
import { migrate } from '../../db/migrations';
import { createTestDatabase, type TestDatabase } from '../../db/testing/testDb';
import { addSet, addWorkoutExercise, completeSet, finishWorkout } from '../../db/workoutRepo';
import type { SqlDatabase } from '../../db/SqlDatabase';
import type { ExerciseType, LoggedSet } from '../../domain/types';
import { LIBRARY, LIBRARY_VERSION } from '../../library';

/** A migrated in-memory database with the bundled library (245 exercises) loaded. */
export async function libraryDb(): Promise<TestDatabase> {
  const db = createTestDatabase();
  await migrate(db);
  await syncLibrary(db, LIBRARY, LIBRARY_VERSION);
  return db;
}

/** Id of the first library exercise of the given type. */
export async function exerciseOfType(
  db: SqlDatabase,
  type: ExerciseType,
  skip = 0,
): Promise<number> {
  const row = await db.get<{ id: number }>(
    'SELECT id FROM exercises WHERE type = ? ORDER BY id LIMIT 1 OFFSET ?',
    [type, skip],
  );
  if (!row) throw new Error(`no exercise of type ${type}`);
  return row.id;
}

/**
 * Logs a finished workout (started and finished at `startedAt`) with one exercise and the given
 * sets. Sets are completed unless `completed: false`. A drop set with `parentSetId: -1` is linked
 * to the previous set inserted. Returns the workout id.
 */
export async function logSession(
  db: SqlDatabase,
  exerciseId: number,
  startedAt: string,
  sets: Partial<LoggedSet>[],
  routineId: number | null = null,
): Promise<number> {
  const w = await db.run('INSERT INTO workouts (routine_id, started_at) VALUES (?, ?)', [
    routineId,
    startedAt,
  ]);
  const workoutId = w.lastInsertRowId;
  const weId = await addWorkoutExercise(db, workoutId, exerciseId);
  let previous: number | null = null;
  for (const s of sets) {
    const parentSetId = s.parentSetId === -1 ? previous : (s.parentSetId ?? null);
    const id = await addSet(db, weId, { ...s, parentSetId });
    if (s.completed !== false) await completeSet(db, id, () => startedAt);
    previous = id;
  }
  await finishWorkout(db, workoutId, () => startedAt);
  return workoutId;
}

/** A clock that returns increasing ISO instants, one minute apart, starting at `start`. */
export function clock(start = '2026-12-01T10:00:00.000Z'): () => string {
  let t = Date.parse(start);
  return () => {
    const iso = new Date(t).toISOString();
    t += 60_000;
    return iso;
  };
}
