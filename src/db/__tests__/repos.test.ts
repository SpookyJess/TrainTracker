/** @jest-environment node */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { createTestDatabase } from '../testing/testDb';
import { migrate } from '../migrations';
import type { SqlDatabase } from '../SqlDatabase';
import {
  CUSTOM_EXERCISE_ID_START,
  createCustomExercise,
  getExercise,
  listExercises,
  normalizeSearch,
} from '../exerciseRepo';
import {
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  listRoutines,
  renameRoutine,
  setRoutineExercises,
  type RoutineExerciseInput,
} from '../routineRepo';
import {
  addSet,
  addWorkoutExercise,
  completeSet,
  deleteSet,
  finishWorkout,
  getActiveWorkout,
  getExerciseHistory,
  getWorkout,
  listWorkoutDates,
  removeWorkoutExercise,
  reorderWorkoutExercises,
  startWorkout,
  uncompleteSet,
  updateSet,
} from '../workoutRepo';
import { getSetting, setSetting } from '../settingsRepo';

async function freshDb(): Promise<SqlDatabase> {
  const db = createTestDatabase();
  await migrate(db);
  return db;
}

async function seedExercise(
  db: SqlDatabase,
  nameEs: string,
  nameEn = nameEs,
  muscleGroup = 'chest',
): Promise<number> {
  const r = await db.run(
    `INSERT INTO exercises (name_es, name_en, name_search, type, muscle_group, is_custom)
     VALUES (?, ?, ?, 'weight_reps', ?, 0)`,
    [nameEs, nameEn, normalizeSearch(`${nameEs} ${nameEn}`), muscleGroup],
  );
  return r.lastInsertRowId;
}

function item(exerciseId: number, supersetGroup: number | null = null): RoutineExerciseInput {
  return {
    exerciseId,
    supersetGroup,
    targetSets: 3,
    repMin: 8,
    repMax: 12,
    targetDurationS: null,
    restS: 90,
  };
}

/** Creates a finished workout started at `startedAt` with one set for the exercise. */
async function finishedWorkoutWithSet(
  db: SqlDatabase,
  exerciseId: number,
  startedAt: string,
  weightKg: number,
): Promise<number> {
  const id = await startWorkout(db, null, () => startedAt);
  const weId = await addWorkoutExercise(db, id, exerciseId);
  await addSet(db, weId, { weightKg, reps: 5 });
  await finishWorkout(db, id, () => startedAt);
  return id;
}

describe('exerciseRepo', () => {
  it('normalizeSearch lowercases, strips accents and collapses whitespace', () => {
    expect(normalizeSearch('  Press   de BANCA Ñandú á ')).toBe('press de banca nandu a');
  });

  it('finds "Press de banca" with "press banca" and with "PRESS"', async () => {
    const db = await freshDb();
    const id = await seedExercise(db, 'Press de banca', 'Bench press');
    await seedExercise(db, 'Sentadilla', 'Squat', 'legs');
    expect((await listExercises(db, { search: 'press banca' })).map((e) => e.id)).toEqual([id]);
    expect((await listExercises(db, { search: 'PRESS' })).map((e) => e.id)).toContain(id);
    expect((await listExercises(db, { search: 'sentadílla' })).map((e) => e.nameEs)).toEqual([
      'Sentadilla',
    ]);
  });

  it('filters by muscle group', async () => {
    const db = await freshDb();
    await seedExercise(db, 'Press de banca', 'Bench press', 'chest');
    await seedExercise(db, 'Sentadilla', 'Squat', 'legs');
    const legs = await listExercises(db, { muscleGroup: 'legs' });
    expect(legs.map((e) => e.nameEs)).toEqual(['Sentadilla']);
    expect(await listExercises(db)).toHaveLength(2);
  });

  it('creates a custom exercise searchable by its name', async () => {
    const db = await freshDb();
    const id = await createCustomExercise(db, {
      name: 'Remo Pendlay',
      type: 'weight_reps',
      muscleGroup: 'back',
    });
    const ex = await getExercise(db, id);
    expect(ex).toMatchObject({
      nameEs: 'Remo Pendlay',
      nameEn: 'Remo Pendlay',
      type: 'weight_reps',
      muscleGroup: 'back',
      isCustom: true,
    });
    expect((await listExercises(db, { search: 'pendlay' })).map((e) => e.id)).toEqual([id]);
    expect(await getExercise(db, 9999)).toBeNull();
    expect(id).toBeGreaterThanOrEqual(CUSTOM_EXERCISE_ID_START);
    expect(ex?.primaryMuscles).toEqual([]);
  });

  it('treats % and _ in the search as literal text', async () => {
    const db = await freshDb();
    const pct = await seedExercise(db, 'Curl 50% rango');
    const und = await seedExercise(db, 'Remo a_b');
    await seedExercise(db, 'Curl 500 rango');
    await seedExercise(db, 'Remo axb');
    expect((await listExercises(db, { search: '50%' })).map((e) => e.id)).toEqual([pct]);
    expect((await listExercises(db, { search: 'a_b' })).map((e) => e.id)).toEqual([und]);
  });

  it('sorts in Spanish alphabetical order (accents ignored, ñ after n)', async () => {
    const db = await freshDb();
    for (const name of ['Ñandú', 'Bola', 'Nube', 'Ábaco', 'Oso', 'nata', 'Eco', 'Ébano'])
      await seedExercise(db, name);
    expect((await listExercises(db)).map((e) => e.nameEs)).toEqual([
      'Ábaco',
      'Bola',
      'Ébano',
      'Eco',
      'nata',
      'Nube',
      'Ñandú',
      'Oso',
    ]);
  });

  it('reads library muscle lists', async () => {
    const db = await freshDb();
    const id = await seedExercise(db, 'Press');
    await db.run(
      `UPDATE exercises SET primary_muscles = 'chest', secondary_muscles = 'triceps,shoulders' WHERE id = ?`,
      [id],
    );
    expect(await getExercise(db, id)).toMatchObject({
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps', 'shoulders'],
    });
  });
});

describe('routineRepo', () => {
  it('creates, renames, lists and deletes routines', async () => {
    const db = await freshDb();
    const id = await createRoutine(db, 'Push', () => '2026-01-01T00:00:00.000Z');
    await renameRoutine(db, id, 'Push A', () => '2026-01-02T00:00:00.000Z');
    const list = await listRoutines(db);
    expect(list).toEqual([
      {
        id,
        name: 'Push A',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
      },
    ]);
    await deleteRoutine(db, id);
    expect(await listRoutines(db)).toHaveLength(0);
    expect(await getRoutine(db, id)).toBeNull();
  });

  it('setRoutineExercises replaces the list in order', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const b = await seedExercise(db, 'B');
    const c = await seedExercise(db, 'C');
    const id = await createRoutine(db, 'R');
    await setRoutineExercises(db, id, [item(a), item(b)]);
    await setRoutineExercises(db, id, [item(c, 1), item(a, 1), item(b)]);
    const r = await getRoutine(db, id);
    expect(r?.exercises.map((e) => [e.exerciseId, e.position, e.supersetGroup])).toEqual([
      [c, 0, 1],
      [a, 1, 1],
      [b, 2, null],
    ]);
    expect(r?.exercises[0]).toMatchObject({ targetSets: 3, repMin: 8, repMax: 12, restS: 90 });
  });

  it('duplicateRoutine copies the exercises; deleting the original does not affect the copy', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const b = await seedExercise(db, 'B');
    const id = await createRoutine(db, 'Push');
    await setRoutineExercises(db, id, [item(a, 1), item(b, 1)]);
    const copyId = await duplicateRoutine(db, id);
    expect(copyId).not.toBe(id);
    await deleteRoutine(db, id);
    const copy = await getRoutine(db, copyId);
    expect(copy?.name).toBe('Push (copy)');
    expect(copy?.exercises.map((e) => [e.exerciseId, e.supersetGroup])).toEqual([
      [a, 1],
      [b, 1],
    ]);
  });
});

describe('workoutRepo', () => {
  it('startWorkout copies the 3 routine exercises in order with the same superset_group', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const b = await seedExercise(db, 'B');
    const c = await seedExercise(db, 'C');
    const routineId = await createRoutine(db, 'R');
    await setRoutineExercises(db, routineId, [item(a, 1), item(b, 1), item(c)]);
    const id = await startWorkout(db, routineId, () => '2026-03-01T10:00:00.000Z');
    const w = await getWorkout(db, id);
    expect(w).toMatchObject({
      routineId,
      startedAt: '2026-03-01T10:00:00.000Z',
      finishedAt: null,
    });
    expect(w?.exercises.map((e) => [e.exerciseId, e.position, e.supersetGroup])).toEqual([
      [a, 0, 1],
      [b, 1, 1],
      [c, 2, null],
    ]);
    expect(w?.exercises[0]).toMatchObject({ repMin: 8, repMax: 12 });
    expect(w?.exercises.every((e) => e.sets.length === 0)).toBe(true);
  });

  it('startWorkout keeps the routine per-exercise targets (sets, duration, rest)', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const b = await seedExercise(db, 'B');
    const routineId = await createRoutine(db, 'R');
    await setRoutineExercises(db, routineId, [
      item(a),
      { ...item(b), targetSets: 2, repMin: null, repMax: null, targetDurationS: 45, restS: null },
    ]);
    const w = await getWorkout(db, await startWorkout(db, routineId));
    expect(
      w?.exercises.map((e) => [e.targetSets, e.repMin, e.repMax, e.targetDurationS, e.restS]),
    ).toEqual([
      [3, 8, 12, null, 90],
      [2, null, null, 45, null],
    ]);
  });

  it('addWorkoutExercise stores optional targets and defaults them to null', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const id = await startWorkout(db, null);
    await addWorkoutExercise(db, id, a);
    await addWorkoutExercise(db, id, a, {
      supersetGroup: 2,
      targetSets: 4,
      repMin: 6,
      repMax: 10,
      targetDurationS: 60,
      restS: 120,
    });
    const w = await getWorkout(db, id);
    expect(w?.exercises[0]).toMatchObject({
      supersetGroup: null,
      targetSets: null,
      repMin: null,
      repMax: null,
      targetDurationS: null,
      restS: null,
    });
    expect(w?.exercises[1]).toMatchObject({
      supersetGroup: 2,
      targetSets: 4,
      repMin: 6,
      repMax: 10,
      targetDurationS: 60,
      restS: 120,
    });
  });

  it('startWorkout without a routine creates an empty workout', async () => {
    const db = await freshDb();
    const id = await startWorkout(db, null);
    const w = await getWorkout(db, id);
    expect(w?.routineId).toBeNull();
    expect(w?.exercises).toEqual([]);
    expect(w?.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('after an app restart getActiveWorkout returns the workout with its exercises and sets', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gym-app-test-'));
    const file = join(dir, 'gym.db');
    try {
      const before = createTestDatabase(file);
      await migrate(before);
      const a = await seedExercise(before, 'A');
      const b = await seedExercise(before, 'B');
      const routineId = await createRoutine(before, 'R');
      await setRoutineExercises(before, routineId, [item(a, 1), item(b, 1)]);
      const id = await startWorkout(before, routineId, () => '2026-03-01T10:00:00.000Z');
      const [weA, weB] = (await getWorkout(before, id))?.exercises.map((e) => e.id) ?? [];
      const s1 = await addSet(before, weA, { weightKg: 60, reps: 10 });
      await addSet(before, weA, { kind: 'drop', parentSetId: s1, weightKg: 40, reps: 8 });
      await addSet(before, weB, { weightKg: 20, reps: 12 });
      await completeSet(before, s1, () => '2026-03-01T10:05:00.000Z');
      const expected = await getWorkout(before, id);
      before.close();

      // "Restart": a new connection to the same file, migrated as on app startup.
      const after = createTestDatabase(file);
      await migrate(after);
      const active = await getActiveWorkout(after);
      after.close();

      expect(active).toEqual(expected);
      expect(active?.exercises.map((e) => [e.exerciseId, e.supersetGroup, e.targetSets])).toEqual([
        [a, 1, 3],
        [b, 1, 3],
      ]);
      expect(active?.exercises.map((e) => e.sets.length)).toEqual([2, 1]);
      expect(active?.exercises[0].sets[0]).toMatchObject({
        weightKg: 60,
        reps: 10,
        completed: true,
        completedAt: '2026-03-01T10:05:00.000Z',
      });
      expect(active?.exercises[0].sets[1]).toMatchObject({ kind: 'drop', parentSetId: s1 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('getActiveWorkout returns the unfinished workout, and null after finishing', async () => {
    const db = await freshDb();
    expect(await getActiveWorkout(db)).toBeNull();
    const id = await startWorkout(db, null);
    expect((await getActiveWorkout(db))?.id).toBe(id);
    await finishWorkout(db, id, () => '2026-03-01T11:00:00.000Z');
    expect(await getActiveWorkout(db)).toBeNull();
    expect((await getWorkout(db, id))?.finishedAt).toBe('2026-03-01T11:00:00.000Z');
  });

  it('adds, removes and reorders workout exercises', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const b = await seedExercise(db, 'B');
    const c = await seedExercise(db, 'C');
    const id = await startWorkout(db, null);
    const w1 = await addWorkoutExercise(db, id, a);
    const w2 = await addWorkoutExercise(db, id, b);
    const w3 = await addWorkoutExercise(db, id, c);
    await reorderWorkoutExercises(db, id, [w3, w1, w2]);
    expect((await getWorkout(db, id))?.exercises.map((e) => [e.id, e.position])).toEqual([
      [w3, 0],
      [w1, 1],
      [w2, 2],
    ]);
    await removeWorkoutExercise(db, w1);
    expect((await getWorkout(db, id))?.exercises.map((e) => e.id)).toEqual([w3, w2]);
    const w4 = await addWorkoutExercise(db, id, a);
    expect((await getWorkout(db, id))?.exercises.map((e) => e.id)).toEqual([w3, w2, w4]);
  });

  it('adds, updates, completes and deletes sets with 0-based append positions', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const id = await startWorkout(db, null);
    const weId = await addWorkoutExercise(db, id, a);
    const s1 = await addSet(db, weId, { weightKg: 60, reps: 10 });
    const s2 = await addSet(db, weId, { kind: 'warmup', weightKg: 20, reps: 12 });
    const s3 = await addSet(db, weId, { kind: 'drop', parentSetId: s1, weightKg: 40, reps: 8 });
    await updateSet(db, s1, { weightKg: 62.5, reps: 9 });
    await completeSet(db, s1, () => '2026-03-01T10:05:00.000Z');
    let sets = (await getWorkout(db, id))?.exercises[0].sets ?? [];
    expect(sets.map((s) => [s.id, s.position, s.kind])).toEqual([
      [s1, 0, 'normal'],
      [s2, 1, 'warmup'],
      [s3, 2, 'drop'],
    ]);
    expect(sets[0]).toMatchObject({
      weightKg: 62.5,
      reps: 9,
      completed: true,
      completedAt: '2026-03-01T10:05:00.000Z',
    });
    expect(sets[1].completed).toBe(false);
    expect(sets[2].parentSetId).toBe(s1);
    await deleteSet(db, s2);
    sets = (await getWorkout(db, id))?.exercises[0].sets ?? [];
    expect(sets.map((s) => s.id)).toEqual([s1, s3]);
  });

  it('updateSet with a partial patch leaves other fields untouched', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const id = await startWorkout(db, null);
    const weId = await addWorkoutExercise(db, id, a);
    const s = await addSet(db, weId, { weightKg: 60, reps: 10 });
    await updateSet(db, s, { reps: 8 });
    const set = (await getWorkout(db, id))?.exercises[0].sets[0];
    expect(set).toMatchObject({ weightKg: 60, reps: 8 });
    await updateSet(db, s, {});
  });

  it('only completeSet completes a set; uncompleteSet clears completed and completed_at', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const id = await startWorkout(db, null);
    const weId = await addWorkoutExercise(db, id, a);
    const s = await addSet(db, weId, { weightKg: 60, reps: 10 });
    // @ts-expect-error `completed` is not part of SetPatch: use completeSet / uncompleteSet.
    await updateSet(db, s, { completed: true });
    let set = (await getWorkout(db, id))?.exercises[0].sets[0];
    expect(set).toMatchObject({ completed: false, completedAt: null });

    await completeSet(db, s, () => '2026-03-01T10:05:00.000Z');
    set = (await getWorkout(db, id))?.exercises[0].sets[0];
    expect(set).toMatchObject({ completed: true, completedAt: '2026-03-01T10:05:00.000Z' });

    await uncompleteSet(db, s);
    set = (await getWorkout(db, id))?.exercises[0].sets[0];
    expect(set).toMatchObject({ completed: false, completedAt: null, weightKg: 60, reps: 10 });
  });

  it('getWorkout returns null for an unknown id', async () => {
    const db = await freshDb();
    expect(await getWorkout(db, 42)).toBeNull();
  });

  it('runs the tests in Europe/Madrid (TZ set in jest.config.js)', () => {
    // Winter: UTC+1, summer: UTC+2. Guards the timezone-dependent tests below.
    expect(new Date('2026-01-15T12:00:00.000Z').getTimezoneOffset()).toBe(-60);
    expect(new Date('2026-07-15T12:00:00.000Z').getTimezoneOffset()).toBe(-120);
  });

  it('listWorkoutDates groups workouts of the same day, only finished, within range', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    await finishedWorkoutWithSet(db, a, '2026-03-01T08:00:00.000Z', 50);
    await finishedWorkoutWithSet(db, a, '2026-03-01T19:00:00.000Z', 50);
    await finishedWorkoutWithSet(db, a, '2026-03-05T09:00:00.000Z', 50);
    await finishedWorkoutWithSet(db, a, '2026-04-01T09:00:00.000Z', 50);
    await startWorkout(db, null, () => '2026-03-06T09:00:00.000Z'); // unfinished
    expect(
      await listWorkoutDates(db, '2026-03-01T00:00:00.000Z', '2026-03-31T23:59:59.999Z'),
    ).toEqual(['2026-03-01', '2026-03-05']);
  });

  it('listWorkoutDates uses the local calendar day, not the UTC one', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    // 23:30 UTC on 1 March is 00:30 on 2 March in Madrid (UTC+1).
    await finishedWorkoutWithSet(db, a, '2026-03-01T23:30:00.000Z', 50);
    // 22:30 UTC on 9 June is 00:30 on 10 June in Madrid (UTC+2, summer time).
    await finishedWorkoutWithSet(db, a, '2026-06-09T22:30:00.000Z', 50);
    // 21:30 UTC on 9 June is still 23:30 on 9 June in Madrid.
    await finishedWorkoutWithSet(db, a, '2026-06-09T21:30:00.000Z', 50);
    expect(
      await listWorkoutDates(db, '2026-01-01T00:00:00.000Z', '2026-12-31T23:59:59.999Z'),
    ).toEqual(['2026-03-02', '2026-06-09', '2026-06-10']);
    // Range bounds are instants and inclusive.
    expect(
      await listWorkoutDates(db, '2026-06-09T22:30:00.000Z', '2026-06-09T22:30:00.000Z'),
    ).toEqual(['2026-06-10']);
  });

  it('getExerciseHistory is chronological, respects limit and excludes the active workout', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const other = await seedExercise(db, 'Other');
    const w1 = await finishedWorkoutWithSet(db, a, '2026-03-01T10:00:00.000Z', 50);
    const w2 = await finishedWorkoutWithSet(db, a, '2026-03-08T10:00:00.000Z', 55);
    const w3 = await finishedWorkoutWithSet(db, a, '2026-03-15T10:00:00.000Z', 60);
    await finishedWorkoutWithSet(db, other, '2026-03-16T10:00:00.000Z', 99);
    const active = await startWorkout(db, null, () => '2026-03-20T10:00:00.000Z');
    const weId = await addWorkoutExercise(db, active, a);
    await addSet(db, weId, { weightKg: 70, reps: 5 });

    const all = await getExerciseHistory(db, a);
    expect(all.map((s) => s.workoutId)).toEqual([w1, w2, w3]);
    expect(all[0]).toEqual({
      workoutId: w1,
      date: '2026-03-01T10:00:00.000Z',
      sets: [
        {
          kind: 'normal',
          parentSetId: null,
          weightKg: 50,
          reps: 5,
          durationS: null,
          distanceM: null,
          completed: false,
        },
      ],
    });
    expect((await getExerciseHistory(db, a, 2)).map((s) => s.workoutId)).toEqual([w2, w3]);
  });

  it('getExerciseHistory merges sets when the exercise appears twice in a workout', async () => {
    const db = await freshDb();
    const a = await seedExercise(db, 'A');
    const b = await seedExercise(db, 'B');
    const id = await startWorkout(db, null, () => '2026-03-01T10:00:00.000Z');
    const first = await addWorkoutExercise(db, id, a);
    const mid = await addWorkoutExercise(db, id, b);
    const second = await addWorkoutExercise(db, id, a);
    await addSet(db, second, { weightKg: 70, reps: 3 });
    await addSet(db, first, { weightKg: 50, reps: 10 });
    await addSet(db, mid, { weightKg: 1, reps: 1 });
    await addSet(db, first, { weightKg: 60, reps: 8 });
    await finishWorkout(db, id);
    const history = await getExerciseHistory(db, a);
    expect(history).toHaveLength(1);
    expect(history[0].sets.map((s) => s.weightKg)).toEqual([50, 60, 70]);
  });
});

describe('settingsRepo', () => {
  it('returns the fallback when the key does not exist', async () => {
    const db = await freshDb();
    expect(await getSetting(db, 'unit', 'kg')).toBe('kg');
  });

  it('stores values as JSON and overwrites them', async () => {
    const db = await freshDb();
    await setSetting(db, 'unit', 'lb');
    await setSetting(db, 'rest', { s: 90, auto: true });
    expect(await getSetting(db, 'unit', 'kg')).toBe('lb');
    expect(await getSetting(db, 'rest', { s: 0, auto: false })).toEqual({ s: 90, auto: true });
    await setSetting(db, 'unit', 'kg');
    expect(await getSetting(db, 'unit', 'lb')).toBe('kg');
    const raw = await db.get<{ value: string }>(`SELECT value FROM settings WHERE key = 'unit'`);
    expect(raw?.value).toBe('"kg"');
  });

  it('returns the fallback when the stored value is not valid JSON', async () => {
    const db = await freshDb();
    await db.run(`INSERT INTO settings (key, value) VALUES ('unit', 'not json')`);
    expect(await getSetting(db, 'unit', 'kg')).toBe('kg');
  });
});
