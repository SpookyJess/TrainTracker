import type { ExerciseType } from '../domain/types';
import type { SqlDatabase } from './SqlDatabase';

/** Library exercises use ids below this; custom (user-created) exercises use ids from it upwards. */
export const CUSTOM_EXERCISE_ID_START = 100000;

export interface Exercise {
  id: number;
  slug: string | null;
  nameEs: string;
  nameEn: string;
  type: ExerciseType;
  muscleGroup: string;
  equipment: string | null;
  instructionsEs: string | null;
  instructionsEn: string | null;
  imageStart: string | null;
  imageEnd: string | null;
  /** Muscle keys (e.g. 'chest', 'middle_back'); empty for custom exercises. */
  primaryMuscles: string[];
  secondaryMuscles: string[];
  isCustom: boolean;
}

export interface ExerciseFilter {
  muscleGroup?: string;
  search?: string;
}

interface ExerciseRow {
  id: number;
  slug: string | null;
  name_es: string;
  name_en: string;
  type: ExerciseType;
  muscle_group: string;
  equipment: string | null;
  instructions_es: string | null;
  instructions_en: string | null;
  image_start: string | null;
  image_end: string | null;
  primary_muscles: string | null;
  secondary_muscles: string | null;
  is_custom: number;
}

const COLUMNS = `id, slug, name_es, name_en, type, muscle_group, equipment,
  instructions_es, instructions_en, image_start, image_end, primary_muscles, secondary_muscles,
  is_custom`;

function splitList(value: string | null): string[] {
  return value ? value.split(',').filter((v) => v.length > 0) : [];
}

function toExercise(r: ExerciseRow): Exercise {
  return {
    id: r.id,
    slug: r.slug,
    nameEs: r.name_es,
    nameEn: r.name_en,
    type: r.type,
    muscleGroup: r.muscle_group,
    equipment: r.equipment,
    instructionsEs: r.instructions_es,
    instructionsEn: r.instructions_en,
    imageStart: r.image_start,
    imageEnd: r.image_end,
    primaryMuscles: splitList(r.primary_muscles),
    secondaryMuscles: splitList(r.secondary_muscles),
    isCustom: r.is_custom === 1,
  };
}

/** Lowercase, strip diacritics and collapse whitespace; used for accent-insensitive search. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sort key that follows Spanish alphabetical order: accents are ignored and ñ sorts after n
 * ('{' is the character right after 'z').
 */
export function spanishSortKey(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/ñ/g, 'n{')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export async function listExercises(
  db: SqlDatabase,
  filter: ExerciseFilter = {},
): Promise<Exercise[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.muscleGroup) {
    where.push('muscle_group = ?');
    params.push(filter.muscleGroup);
  }
  const words = normalizeSearch(filter.search ?? '')
    .split(' ')
    .filter((w) => w.length > 0);
  for (const word of words) {
    where.push(`name_search LIKE ? ESCAPE '\\'`);
    params.push(`%${word.replace(/[\\%_]/g, '\\$&')}%`);
  }
  const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const rows = await db.all<ExerciseRow>(
    `SELECT ${COLUMNS} FROM exercises ${clause} ORDER BY id`,
    params,
  );
  const keyed = rows.map((r) => ({ key: spanishSortKey(r.name_es), row: r }));
  keyed.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.row.id - b.row.id));
  return keyed.map((k) => toExercise(k.row));
}

export async function getExercise(db: SqlDatabase, id: number): Promise<Exercise | null> {
  const row = await db.get<ExerciseRow>(`SELECT ${COLUMNS} FROM exercises WHERE id = ?`, [id]);
  return row ? toExercise(row) : null;
}

export async function createCustomExercise(
  db: SqlDatabase,
  input: { name: string; type: ExerciseType; muscleGroup: string },
): Promise<number> {
  const name = input.name.trim();
  const r = await db.run(
    `INSERT INTO exercises (name_es, name_en, name_search, type, muscle_group, is_custom)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [name, name, normalizeSearch(`${name} ${name}`), input.type, input.muscleGroup],
  );
  return r.lastInsertRowId;
}
