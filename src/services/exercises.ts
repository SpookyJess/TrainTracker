import { getExercise, listExercises, type Exercise, type ExerciseFilter } from '../db/exerciseRepo';
import type { SqlDatabase } from '../db/SqlDatabase';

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
