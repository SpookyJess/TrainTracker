import {
  getExercise,
  listExercises,
  spanishSortKey,
  type Exercise,
  type ExerciseFilter,
} from '../db/exerciseRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import type { Language } from './settings';

export type { Exercise, ExerciseFilter };

/** An exercise with its instructions split into steps and its image keys, for the detail screen. */
export interface ExerciseDetail extends Exercise {
  /** Spanish steps; null when not translated (the UI then shows `stepsEn`). */
  stepsEs: string[] | null;
  stepsEn: string[];
  /** Library image keys (start, end) for LIBRARY_IMAGES; empty for custom exercises. */
  images: string[];
}

/** Splits stored instructions (one step per line) into steps; null when there are none. */
export function splitSteps(text: string | null): string[] | null {
  if (text === null) return null;
  const steps = text
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return steps.length > 0 ? steps : null;
}

/** Image keys of an exercise, start first. */
export function exerciseImages(e: Pick<Exercise, 'imageStart' | 'imageEnd'>): string[] {
  return [e.imageStart, e.imageEnd].filter((k): k is string => k !== null);
}

/**
 * The exercise's name in `language`: `name_en` in English, `name_es` in Spanish. A custom
 * exercise has one name (the user's, stored in both columns), so it reads the same in both.
 */
export function exerciseName(e: { nameEs: string; nameEn: string }, language: Language): string {
  return language === 'en' && e.nameEn.trim() !== '' ? e.nameEn : e.nameEs;
}

/**
 * Steps to show in `language`. English uses `instructions_en`. Spanish uses `instructions_es`
 * and falls back to the English steps (`untranslated` true) when they are missing.
 */
export function exerciseSteps(
  e: Pick<ExerciseDetail, 'stepsEs' | 'stepsEn'>,
  language: Language,
): { steps: string[]; untranslated: boolean } {
  if (language === 'en') {
    return e.stepsEn.length > 0
      ? { steps: e.stepsEn, untranslated: false }
      : { steps: e.stepsEs ?? [], untranslated: false };
  }
  if (e.stepsEs !== null) return { steps: e.stepsEs, untranslated: false };
  return { steps: e.stepsEn, untranslated: e.stepsEn.length > 0 };
}

/**
 * `items` in alphabetical order of `name(item)` (accents and case ignored), ties in their
 * original order. Used to re-sort lists, which the services return in Spanish order, by their
 * English names.
 */
export function sortByName<T>(items: T[], name: (item: T) => string): T[] {
  return items
    .map((item, i) => ({ item, i, key: spanishSortKey(name(item)) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.i - b.i))
    .map((k) => k.item);
}

/** Exercises filtered by muscle group and accent-insensitive search, in Spanish order. */
export async function listExercisesBy(
  db: SqlDatabase,
  filter: ExerciseFilter = {},
): Promise<Exercise[]> {
  return listExercises(db, filter);
}

/** The exercise with its steps and images, or null when it does not exist. */
export async function getExerciseDetail(
  db: SqlDatabase,
  id: number,
): Promise<ExerciseDetail | null> {
  const e = await getExercise(db, id);
  if (!e) return null;
  return {
    ...e,
    stepsEs: splitSteps(e.instructionsEs),
    stepsEn: splitSteps(e.instructionsEn) ?? [],
    images: exerciseImages(e),
  };
}
