import type { SqlDatabase } from './SqlDatabase';

/** Index i holds the SQL for schema version i + 1. */
export const MIGRATIONS: string[] = [
  `
CREATE TABLE exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE,
  name_es TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_search TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('weight_reps','bodyweight','time','cardio')),
  muscle_group TEXT NOT NULL,
  equipment TEXT,
  instructions_es TEXT,
  instructions_en TEXT,
  image_start TEXT,
  image_end TEXT,
  is_custom INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE routines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE routine_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  routine_id INTEGER NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL,
  superset_group INTEGER,
  target_sets INTEGER NOT NULL,
  rep_min INTEGER,
  rep_max INTEGER,
  target_duration_s INTEGER,
  rest_s INTEGER
);
CREATE TABLE workouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  routine_id INTEGER REFERENCES routines(id) ON DELETE SET NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  notes TEXT
);
CREATE TABLE workout_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL,
  superset_group INTEGER,
  target_sets INTEGER,
  rep_min INTEGER,
  rep_max INTEGER,
  target_duration_s INTEGER,
  rest_s INTEGER,
  notes TEXT
);
CREATE TABLE sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workout_exercise_id INTEGER NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('normal','warmup','drop')),
  parent_set_id INTEGER REFERENCES sets(id) ON DELETE CASCADE,
  weight_kg REAL,
  reps INTEGER,
  duration_s INTEGER,
  distance_m REAL,
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT
);
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE INDEX idx_sets_workout_exercise ON sets(workout_exercise_id);
CREATE INDEX idx_workout_exercises_exercise ON workout_exercises(exercise_id);
CREATE INDEX idx_workouts_started_at ON workouts(started_at);
`,
  // 2: muscle lists for the bundled library, and custom exercises start at id 100000 so the
  // library (ids below 100000) can grow without ever colliding with user data.
  `
ALTER TABLE exercises ADD COLUMN primary_muscles TEXT;
ALTER TABLE exercises ADD COLUMN secondary_muscles TEXT;
INSERT INTO sqlite_sequence (name, seq)
  SELECT 'exercises', 99999 WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'exercises');
UPDATE sqlite_sequence SET seq = 99999 WHERE name = 'exercises' AND seq < 99999;`,
  // 3: free activities (sports, any duration) and one plan per day (a routine or a sport).
  `
CREATE TABLE activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  sport TEXT NOT NULL,
  custom_name TEXT,
  duration_min INTEGER NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_activities_day ON activities(day);
CREATE TABLE plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL UNIQUE,
  routine_id INTEGER REFERENCES routines(id) ON DELETE SET NULL,
  routine_name TEXT,
  routine_snapshot TEXT,
  sport TEXT,
  custom_name TEXT,
  status TEXT,
  created_at TEXT NOT NULL
);
`,
];

export async function migrate(db: SqlDatabase): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let i = current; i < MIGRATIONS.length; i++) {
    await db.transaction(async () => {
      await db.exec(MIGRATIONS[i]);
      await db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
  return Math.max(current, MIGRATIONS.length);
}
