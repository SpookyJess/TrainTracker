/** @jest-environment node */
import { createTestDatabase } from '../testing/testDb';
import { migrate, MIGRATIONS } from '../migrations';
import type { SqlDatabase } from '../SqlDatabase';

async function freshDb(): Promise<SqlDatabase> {
  const db = createTestDatabase();
  await migrate(db);
  return db;
}

async function seedWorkout(db: SqlDatabase): Promise<{ workoutId: number; weId: number }> {
  const ex = await db.run(
    `INSERT INTO exercises (name_es, name_en, name_search, type, muscle_group, is_custom)
     VALUES ('Press', 'Bench', 'press bench', 'weight_reps', 'chest', 0)`,
  );
  const w = await db.run(`INSERT INTO workouts (started_at) VALUES ('2026-01-01T10:00:00Z')`);
  const we = await db.run(
    `INSERT INTO workout_exercises (workout_id, exercise_id, position) VALUES (?, ?, 0)`,
    [w.lastInsertRowId, ex.lastInsertRowId],
  );
  return { workoutId: w.lastInsertRowId, weId: we.lastInsertRowId };
}

describe('migrate', () => {
  it('returns 3 and creates the 9 tables on an empty database', async () => {
    const db = createTestDatabase();
    expect(await migrate(db)).toBe(3);
    const tables = await db.all<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`,
    );
    expect(tables.map((t) => t.name).sort()).toEqual([
      'activities',
      'exercises',
      'plans',
      'routine_exercises',
      'routines',
      'sets',
      'settings',
      'workout_exercises',
      'workouts',
    ]);
    expect(MIGRATIONS).toHaveLength(3);
  });

  it('gives workout_exercises nullable per-exercise targets', async () => {
    const db = await freshDb();
    const cols = await db.all<{ name: string; type: string; notnull: number }>(
      `PRAGMA table_info(workout_exercises)`,
    );
    for (const name of ['target_sets', 'target_duration_s', 'rest_s']) {
      expect(cols.find((c) => c.name === name)).toMatchObject({ type: 'INTEGER', notnull: 0 });
    }
  });

  it('is idempotent', async () => {
    const db = createTestDatabase();
    await migrate(db);
    expect(await migrate(db)).toBe(3);
  });

  it('migration 2 adds nullable muscle columns and keeps existing rows', async () => {
    const db = createTestDatabase();
    await db.exec(MIGRATIONS[0]);
    await db.exec('PRAGMA user_version = 1');
    await db.run(
      `INSERT INTO exercises (name_es, name_en, name_search, type, muscle_group, is_custom)
       VALUES ('Mio', 'Mine', 'mio mine', 'weight_reps', 'back', 1)`,
    );
    expect(await migrate(db)).toBe(3);
    const cols = await db.all<{ name: string; notnull: number }>(`PRAGMA table_info(exercises)`);
    for (const name of ['primary_muscles', 'secondary_muscles']) {
      expect(cols.find((c) => c.name === name)).toMatchObject({ notnull: 0 });
    }
    expect(await db.get(`SELECT name_es FROM exercises`)).toEqual({ name_es: 'Mio' });
  });

  it('migration 2 makes new exercises start at id 100000', async () => {
    const db = await freshDb();
    const r = await db.run(
      `INSERT INTO exercises (name_es, name_en, name_search, type, muscle_group, is_custom)
       VALUES ('A', 'A', 'a a', 'weight_reps', 'back', 1)`,
    );
    expect(r.lastInsertRowId).toBe(100000);
  });

  it('migration 2 keeps a sequence that is already above 100000', async () => {
    const db = createTestDatabase();
    await db.exec(MIGRATIONS[0]);
    await db.exec('PRAGMA user_version = 1');
    await db.run(
      `INSERT INTO exercises (id, name_es, name_en, name_search, type, muscle_group, is_custom)
       VALUES (150000, 'A', 'A', 'a a', 'weight_reps', 'back', 1)`,
    );
    await migrate(db);
    const r = await db.run(
      `INSERT INTO exercises (name_es, name_en, name_search, type, muscle_group, is_custom)
       VALUES ('B', 'B', 'b b', 'weight_reps', 'back', 1)`,
    );
    expect(r.lastInsertRowId).toBe(150001);
  });
});

describe('migration 3', () => {
  it('upgrades a v2 database keeping its data and adding the day index', async () => {
    const db = createTestDatabase();
    await db.exec(MIGRATIONS[0]);
    await db.exec(MIGRATIONS[1]);
    await db.exec('PRAGMA user_version = 2');
    await db.run(`INSERT INTO routines (name, created_at, updated_at) VALUES ('r', 'a', 'a')`);
    expect(await migrate(db)).toBe(3);
    expect(await db.all(`SELECT name FROM routines`)).toEqual([{ name: 'r' }]);
    expect(await db.all(`SELECT id FROM activities`)).toEqual([]);
    expect(await db.all(`SELECT id FROM plans`)).toEqual([]);
    const idx = await db.all<{ name: string }>(`PRAGMA index_list(activities)`);
    expect(idx.map((i) => i.name)).toContain('idx_activities_day');
  });
});

describe('schema', () => {
  it('rejects an unknown set kind', async () => {
    const db = await freshDb();
    const { weId } = await seedWorkout(db);
    await expect(
      db.run(
        `INSERT INTO sets (workout_exercise_id, position, kind, completed) VALUES (?, 0, 'foo', 0)`,
        [weId],
      ),
    ).rejects.toThrow();
  });

  it('rejects an unknown exercise type', async () => {
    const db = await freshDb();
    await expect(
      db.run(
        `INSERT INTO exercises (name_es, name_en, name_search, type, muscle_group, is_custom)
         VALUES ('a', 'a', 'a', 'bogus', 'chest', 0)`,
      ),
    ).rejects.toThrow();
  });

  it('cascades workout deletion to workout_exercises and sets', async () => {
    const db = await freshDb();
    const { workoutId, weId } = await seedWorkout(db);
    await db.run(
      `INSERT INTO sets (workout_exercise_id, position, kind, completed) VALUES (?, 0, 'normal', 1)`,
      [weId],
    );
    await db.run(`DELETE FROM workouts WHERE id = ?`, [workoutId]);
    expect(await db.all(`SELECT id FROM workout_exercises`)).toHaveLength(0);
    expect(await db.all(`SELECT id FROM sets`)).toHaveLength(0);
  });
});

describe('exercise foreign keys', () => {
  it('refuses to delete an exercise referenced by a workout and keeps the history', async () => {
    const db = await freshDb();
    const { weId } = await seedWorkout(db);
    await db.run(
      `INSERT INTO sets (workout_exercise_id, position, kind, completed) VALUES (?, 0, 'normal', 1)`,
      [weId],
    );
    await expect(db.run(`DELETE FROM exercises`)).rejects.toThrow();
    expect(await db.all(`SELECT id FROM exercises`)).toHaveLength(1);
    expect(await db.all(`SELECT id FROM workout_exercises`)).toHaveLength(1);
    expect(await db.all(`SELECT id FROM sets`)).toHaveLength(1);
  });
});

describe('transaction', () => {
  it('rolls back and rethrows when the function throws', async () => {
    const db = await freshDb();
    await expect(
      db.transaction(async () => {
        await db.run(`INSERT INTO routines (name, created_at, updated_at) VALUES ('r', 'a', 'a')`);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.all(`SELECT id FROM routines`)).toHaveLength(0);
  });

  it('commits when the function succeeds', async () => {
    const db = await freshDb();
    await db.transaction(async () => {
      await db.run(`INSERT INTO routines (name, created_at, updated_at) VALUES ('r', 'a', 'a')`);
    });
    expect(await db.all(`SELECT id FROM routines`)).toHaveLength(1);
  });
});
