import data from './exercises.json';
import type { LibraryExercise } from './types';

export * from './types';

/** Bump whenever exercises.json changes, so syncLibrary copies it into the database again. */
export const LIBRARY_VERSION = 1;

export const LIBRARY: readonly LibraryExercise[] = data as unknown as LibraryExercise[];
