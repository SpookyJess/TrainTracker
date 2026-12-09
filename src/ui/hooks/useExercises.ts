import { useCallback } from 'react';

import { getExerciseDetail, listExercisesBy, type AppDatabase } from '../../services';
import { useServiceQuery } from './useServiceQuery';

/** Library exercises filtered by muscle group and optional search, in Spanish order. */
export function useExerciseList(muscleGroup: string | null, search: string) {
  const load = useCallback(
    (db: AppDatabase) =>
      listExercisesBy(db, {
        muscleGroup: muscleGroup ?? undefined,
        search: search.trim() === '' ? undefined : search.trim(),
      }),
    [muscleGroup, search],
  );
  return useServiceQuery(load);
}

/** One exercise with its steps and images; `data` is null when it does not exist. */
export function useExerciseDetail(id: number) {
  const load = useCallback((db: AppDatabase) => getExerciseDetail(db, id), [id]);
  return useServiceQuery(load);
}
