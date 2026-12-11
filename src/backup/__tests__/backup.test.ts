/** @jest-environment node */
import { createTestDatabase } from '../../db/testing/testDb';
import { migrate } from '../../db/migrations';
import type { SqlDatabase } from '../../db/SqlDatabase';
import { createCustomExercise } from '../../db/exerciseRepo';
import { createRoutine, listRoutines, getRoutine, setRoutineExercises } from '../../db/routineRepo';
import {
  addSet,
  completeSet,
  finishWorkout,
  getExerciseHistory,
  getWorkout,
  startWorkout,
} from '../../db/workoutRepo';
import { getSetting, setSetting } from '../../db/settingsRepo';
import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  BackupError,
  exportBackup,
  importBackup,
} from '../backup';
import { insertActivity } from '../../db/activityRepo';
import { insertPlan } from '../../db/planRepo';
import { getAppSettings, updateAppSettings } from '../../services/settings';

async function freshDb(): Promise<SqlDatabase> {
  const db = createTestDatabase();
  await migrate(db);
  await db.run(
    `INSERT INTO exercises (id, slug, name_es, name_en, name_search, type, muscle_group, is_custom)
     VALUES (1, 'bench', 'Press banca', 'Bench press', 'press banca bench press', 'weight_reps', 'chest', 0)`,
  );
  return db;
}

interface Seeded {
  customId: number;
  routineId: number;
  workoutId: number;
}

async function populate(db: SqlDatabase): Promise<Seeded> {
  const customId = await createCustomExercise(db, {
    name: 'Mi ejercicio',
    type: 'weight_reps',
    muscleGroup: 'back',
  });
  const routineId = await createRoutine(db, 'Push', () => '2026-01-01T00:00:00.000Z');
  await setRoutineExercises(db, routineId, [
    {
      exerciseId: 1,
      supersetGroup: null,
      targetSets: 3,
      repMin: 5,
      repMax: 8,
      targetDurationS: null,
      restS: 90,
    },
    {
      exerciseId: customId,
      supersetGroup: 1,
      targetSets: 2,
      repMin: null,
      repMax: null,
      targetDurationS: 30,
      restS: null,
    },
  ]);
  const workoutId = await startWorkout(db, routineId, () => '2026-01-02T10:00:00.000Z');
  const weIds = await db.all<{ id: number }>(
    'SELECT id FROM workout_exercises WHERE workout_id = ? ORDER BY position',
    [workoutId],
  );
  const s1 = await addSet(db, weIds[0].id, { weightKg: 100, reps: 5 });
  await addSet(db, weIds[0].id, { kind: 'drop', parentSetId: s1, weightKg: 80, reps: 8 });
  await addSet(db, weIds[1].id, { weightKg: 50, reps: 10 });
  await db.run('UPDATE sets SET completed = 1');
  await completeSet(db, s1, () => '2026-01-02T10:05:00.000Z');
  await finishWorkout(db, workoutId, () => '2026-01-02T11:00:00.000Z');
  await setSetting(db, 'unit', 'lb');
  await setSetting(db, 'rest', { s: 90 });
  return { customId, routineId, workoutId };
}

async function snapshot(db: SqlDatabase): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const t of [
    'exercises',
    'routines',
    'routine_exercises',
    'workouts',
    'workout_exercises',
    'sets',
    'settings',
    'activities',
    'plans',
  ]) {
    out[t] = await db.all(`SELECT * FROM ${t} ORDER BY ${t === 'settings' ? 'key' : 'id'}`);
  }
  return out;
}

async function expectCode(p: Promise<unknown>, code: string): Promise<void> {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(BackupError);
  expect((err as BackupError).name).toBe('BackupError');
  expect((err as BackupError).code).toBe(code);
}

describe('backup', () => {
  it('exports a versioned header and omits library exercises', async () => {
    const db = await freshDb();
    const { customId } = await populate(db);
    const file = JSON.parse(await exportBackup(db, () => 'T')) as {
      app: string;
      formatVersion: number;
      schemaVersion: number;
      exportedAt: string;
      tables: Record<string, { id?: number }[]>;
    };
    expect(file.app).toBe(BACKUP_APP_ID);
    expect(file.formatVersion).toBe(BACKUP_FORMAT_VERSION);
    expect(file.schemaVersion).toBe(3);
    expect(file.exportedAt).toBe('T');
    expect(file.tables.exercises.map((e) => e.id)).toEqual([customId]);
  });

  it('round-trips into a fresh database', async () => {
    const src = await freshDb();
    const { customId, routineId, workoutId } = await populate(src);
    const json = await exportBackup(src);

    const dst = await freshDb();
    await importBackup(dst, json);

    expect(await snapshot(dst)).toEqual(await snapshot(src));
    expect(await listRoutines(dst)).toEqual(await listRoutines(src));
    expect(await getRoutine(dst, routineId)).toEqual(await getRoutine(src, routineId));
    expect(await getWorkout(dst, workoutId)).toEqual(await getWorkout(src, workoutId));
    expect(
      (await getWorkout(dst, workoutId))?.exercises.map((e) => [
        e.targetSets,
        e.targetDurationS,
        e.restS,
      ]),
    ).toEqual([
      [3, null, 90],
      [2, 30, null],
    ]);
    expect(await getExerciseHistory(dst, 1)).toEqual(await getExerciseHistory(src, 1));
    expect(await getExerciseHistory(dst, customId)).toEqual(
      await getExerciseHistory(src, customId),
    );
    expect(await getSetting(dst, 'unit', 'kg')).toBe('lb');
    expect(await getSetting(dst, 'rest', null)).toEqual({ s: 90 });
    // library row untouched
    const lib = await dst.get<{ n: number }>(
      'SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 0',
    );
    expect(lib?.n).toBe(1);
  });

  it('replaces existing user data and keeps the library', async () => {
    const src = await freshDb();
    await populate(src);
    const json = await exportBackup(src);
    const dst = await freshDb();
    await createCustomExercise(dst, { name: 'Otro', type: 'time', muscleGroup: 'core' });
    await createRoutine(dst, 'Vieja');
    await setSetting(dst, 'extra', 1);
    await importBackup(dst, json);
    expect(await snapshot(dst)).toEqual(await snapshot(src));
  });

  it('rejects bad headers without touching the database', async () => {
    const db = await freshDb();
    await populate(db);
    const before = await snapshot(db);
    const good = JSON.parse(await exportBackup(db)) as Record<string, unknown>;
    const mk = (over: Record<string, unknown>): string => JSON.stringify({ ...good, ...over });

    await expectCode(importBackup(db, 'no es json'), 'invalid_json');
    await expectCode(importBackup(db, '[1,2]'), 'invalid_data');
    await expectCode(importBackup(db, '{"app":"otra"}'), 'wrong_app');
    await expectCode(importBackup(db, mk({ formatVersion: 2 })), 'future_version');
    await expectCode(importBackup(db, mk({ schemaVersion: 99 })), 'future_version');
    await expectCode(importBackup(db, mk({ formatVersion: 'x' })), 'invalid_data');
    await expectCode(importBackup(db, mk({ tables: null })), 'invalid_data');
    await expectCode(
      importBackup(db, mk({ tables: { ...(good.tables as object), sets: {} } })),
      'invalid_data',
    );
    await expectCode(
      importBackup(db, mk({ tables: { ...(good.tables as object), evil: [] } })),
      'invalid_data',
    );
    expect(await snapshot(db)).toEqual(before);
  });

  it('rolls back completely when the import fails midway', async () => {
    const db = await freshDb();
    const { routineId, workoutId } = await populate(db);
    const before = await snapshot(db);
    const historyBefore = await getExerciseHistory(db, 1);

    const other = await freshDb();
    await populate(other);
    const bad = JSON.parse(await exportBackup(other)) as {
      tables: Record<string, Record<string, unknown>[]>;
    };
    bad.tables.sets[0].kind = 'bogus';
    await expectCode(importBackup(db, JSON.stringify(bad)), 'invalid_data');

    expect(await snapshot(db)).toEqual(before);
    expect((await listRoutines(db)).map((r) => r.id)).toEqual([routineId]);
    expect(await getExerciseHistory(db, 1)).toEqual(historyBefore);
    expect((await getWorkout(db, workoutId))?.exercises.length).toBe(2);
    expect(await getSetting(db, 'unit', 'kg')).toBe('lb');
  });

  it('fails with invalid_data and no changes when a referenced library exercise is missing', async () => {
    const src = await freshDb();
    await populate(src);
    const json = await exportBackup(src);
    const dst = createTestDatabase();
    await migrate(dst); // no library exercise
    await createRoutine(dst, 'Mia');
    const before = await snapshot(dst);
    await expectCode(importBackup(dst, json), 'invalid_data');
    expect(await snapshot(dst)).toEqual(before);
  });

  it('rejects rows with missing columns, library-flagged exercises and dangling parents', async () => {
    const src = await freshDb();
    await populate(src);
    const dst = await freshDb();
    await createRoutine(dst, 'Mia');
    const before = await snapshot(dst);
    const fresh = async (): Promise<{ tables: Record<string, Record<string, unknown>[]> }> =>
      JSON.parse(await exportBackup(src)) as { tables: Record<string, Record<string, unknown>[]> };

    let f = await fresh();
    delete f.tables.routines[0].name;
    await expectCode(importBackup(dst, JSON.stringify(f)), 'invalid_data');

    f = await fresh();
    f.tables.exercises[0].is_custom = 0;
    await expectCode(importBackup(dst, JSON.stringify(f)), 'invalid_data');

    f = await fresh();
    f.tables.exercises[0].id = 5;
    await expectCode(importBackup(dst, JSON.stringify(f)), 'invalid_data');

    f = await fresh();
    f.tables.routines[0] = 5 as unknown as Record<string, unknown>;
    await expectCode(importBackup(dst, JSON.stringify(f)), 'invalid_data');

    f = await fresh();
    const drop = f.tables.sets.find((s) => s.parent_set_id !== null);
    if (drop) drop.parent_set_id = 9999;
    await expectCode(importBackup(dst, JSON.stringify(f)), 'invalid_data');

    expect(await snapshot(dst)).toEqual(before);
  });

  it('imports sets whose parent has a higher id than the child', async () => {
    const src = await freshDb();
    await populate(src);
    const f = JSON.parse(await exportBackup(src)) as {
      tables: Record<string, Record<string, unknown>[]>;
    };
    const parent = f.tables.sets.find((s) => s.parent_set_id === null)!;
    const child = f.tables.sets.find((s) => s.parent_set_id !== null)!;
    parent.id = 100;
    child.id = 50;
    child.parent_set_id = 100;
    const dst = await freshDb();
    await importBackup(dst, JSON.stringify(f));
    const rows = await dst.all<{ id: number; parent_set_id: number | null }>(
      'SELECT id, parent_set_id FROM sets WHERE id IN (50,100)',
    );
    expect(rows).toHaveLength(2);
  });

  it('rejects wrong value types before touching the database', async () => {
    const src = await freshDb();
    await populate(src);
    const dst = await freshDb();
    await populate(dst);
    const before = await snapshot(dst);
    const cases: [string, string, unknown][] = [
      ['sets', 'weight_kg', 'abc'],
      ['sets', 'completed', 7],
      ['sets', 'id', null],
      ['workouts', 'started_at', 123],
      ['sets', 'reps', 1.5],
      ['workout_exercises', 'target_sets', 'x'],
      ['workout_exercises', 'rest_s', 2.5],
      ['settings', 'value', 5],
      ['settings', 'value', 'not json'],
      ['settings', 'value', ''],
    ];
    for (const [table, col, val] of cases) {
      const f = JSON.parse(await exportBackup(src)) as {
        tables: Record<string, Record<string, unknown>[]>;
      };
      f.tables[table][0][col] = val;
      await expectCode(importBackup(dst, JSON.stringify(f)), 'invalid_data');
      expect(await snapshot(dst)).toEqual(before);
    }
  });

  it('imports a schemaVersion 1 backup that lacks the muscle columns', async () => {
    const src = await freshDb();
    const { customId } = await populate(src);
    const old = JSON.parse(await exportBackup(src)) as {
      schemaVersion: number;
      tables: Record<string, Record<string, unknown>[]>;
    };
    old.schemaVersion = 1;
    for (const row of old.tables.exercises) {
      delete row.primary_muscles;
      delete row.secondary_muscles;
    }
    const dst = await freshDb();
    await importBackup(dst, JSON.stringify(old));
    expect(
      await dst.get('SELECT name_es, primary_muscles FROM exercises WHERE id = ?', [customId]),
    ).toEqual({
      name_es: 'Mi ejercicio',
      primary_muscles: null,
    });
  });

  it('renumbers schema 1 custom exercises (ids from 1) into the custom range', async () => {
    const src = await freshDb();
    const { customId, routineId } = await populate(src);
    const old = JSON.parse(await exportBackup(src)) as {
      schemaVersion: number;
      tables: Record<string, Record<string, unknown>[]>;
    };
    old.schemaVersion = 1;
    const ex = old.tables.exercises.find((r) => r.id === customId);
    if (!ex) throw new Error('custom exercise missing');
    ex.id = 2;
    ex.slug = 'my-slug';
    let refs = 0;
    for (const name of ['routine_exercises', 'workout_exercises']) {
      for (const r of old.tables[name]) {
        if (r.exercise_id === customId) {
          r.exercise_id = 2;
          refs++;
        }
      }
    }
    expect(refs).toBeGreaterThan(0);

    const dst = await freshDb();
    await importBackup(dst, JSON.stringify(old));
    expect(await dst.get('SELECT id, slug FROM exercises WHERE is_custom = 1')).toEqual({
      id: 100000,
      slug: null,
    });
    const routine = await getRoutine(dst, routineId);
    expect(routine?.exercises.map((e) => e.exerciseId)).toContain(100000);
    expect(await dst.get('SELECT COUNT(*) AS n FROM exercises WHERE id = 2')).toEqual({ n: 0 });
  });

  it('neither exports nor overwrites the library_version setting', async () => {
    const db = await freshDb();
    await populate(db);
    await setSetting(db, 'library_version', 7);
    const file = JSON.parse(await exportBackup(db)) as {
      tables: { settings: { key: string }[] };
    };
    expect(file.tables.settings.map((r) => r.key)).not.toContain('library_version');
    file.tables.settings.push({ key: 'library_version', value: '1' } as { key: string });
    await importBackup(db, JSON.stringify(file));
    expect(await getSetting(db, 'library_version', 0)).toBe(7);
  });

  it('rejects custom exercise ids that are absurdly large', async () => {
    const src = await freshDb();
    await populate(src);
    const f = JSON.parse(await exportBackup(src)) as {
      tables: Record<string, Record<string, unknown>[]>;
    };
    f.tables.exercises[0].id = 2 ** 40;
    await expectCode(importBackup(await freshDb(), JSON.stringify(f)), 'invalid_data');
  });

  it('round-trips the gym settings (plates and bar per unit)', async () => {
    const src = await freshDb();
    await populate(src);
    const gym = {
      platesKg: [20, 10, 5, 2.5],
      platesLb: [45, 25, 10],
      barWeightKg: 15,
      barWeightLb: 35,
    };
    await updateAppSettings(src, gym);

    const dst = await freshDb();
    await importBackup(dst, await exportBackup(src));
    expect(await getAppSettings(dst)).toMatchObject(gym);
    expect(await getAppSettings(dst)).toEqual(await getAppSettings(src));
  });

  it('round-trips activities, plans and the weekly goal', async () => {
    const src = await freshDb();
    const { routineId } = await populate(src);
    await insertActivity(src, {
      day: '2026-03-02',
      sport: 'custom',
      customName: 'Padel',
      durationMin: 90,
      note: 'n',
      createdAt: 'c',
    });
    await insertPlan(src, { day: '2026-03-03', routineId, routineName: 'Push', createdAt: 'c' });
    await insertPlan(src, { day: '2026-03-04', sport: 'running', status: 'done', createdAt: 'c' });
    await updateAppSettings(src, { weeklyGoal: 5 });

    const dst = await freshDb();
    await importBackup(dst, await exportBackup(src));
    expect(await snapshot(dst)).toEqual(await snapshot(src));
    expect((await snapshot(dst)).activities).toHaveLength(1);
    expect((await snapshot(dst)).plans).toHaveLength(2);
    expect((await getAppSettings(dst)).weeklyGoal).toBe(5);
    expect(await getSetting(dst, 'weekly_goal', 0)).toBe(5);
  });

  it('imports a schema 2 backup without the new tables and empties them', async () => {
    const src = await freshDb();
    await populate(src);
    const old = JSON.parse(await exportBackup(src)) as {
      schemaVersion: number;
      tables: Record<string, unknown[]>;
    };
    old.schemaVersion = 2;
    delete old.tables.activities;
    delete old.tables.plans;

    const dst = await freshDb();
    await insertActivity(dst, { day: '2026-03-02', sport: 'running', durationMin: 30 });
    await insertPlan(dst, { day: '2026-03-03', sport: 'running' });
    await importBackup(dst, JSON.stringify(old));
    expect(await dst.all('SELECT id FROM activities')).toEqual([]);
    expect(await dst.all('SELECT id FROM plans')).toEqual([]);
    expect(await listRoutines(dst)).toEqual(await listRoutines(src));
  });

  it('rejects a plan that points at a missing routine without changes', async () => {
    const src = await freshDb();
    await populate(src);
    await insertPlan(src, { day: '2026-03-03', sport: 'running' });
    const bad = JSON.parse(await exportBackup(src)) as {
      tables: Record<string, Record<string, unknown>[]>;
    };
    bad.tables.plans[0].routine_id = 9999;
    const dst = await freshDb();
    await createRoutine(dst, 'Mia');
    const before = await snapshot(dst);
    await expectCode(importBackup(dst, JSON.stringify(bad)), 'invalid_data');
    expect(await snapshot(dst)).toEqual(before);
  });
});
