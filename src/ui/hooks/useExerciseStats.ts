import { useCallback } from 'react';

import { getExerciseDetail, getExerciseStatsView, type AppDatabase } from '../../services';
import { useServiceQuery } from './useServiceQuery';

/**
 * Statistics of one exercise, with its names (shown per language), what its pictogram needs
 * and the moment they were computed (the end of the
 * 8-week window). `data` is null when the exercise does not exist. Recomputed on every focus,
 * so corrections to past sessions show at once.
 */
export function useExerciseStats(id: number) {
  const load = useCallback(
    async (db: AppDatabase) => {
      const detail = await getExerciseDetail(db, id);
      if (!detail) return null;
      const now = new Date().toISOString();
      const view = await getExerciseStatsView(db, id, () => now);
      return {
        names: { nameEs: detail.nameEs, nameEn: detail.nameEn },
        exercise: {
          id: detail.id,
          muscleGroup: detail.muscleGroup,
          type: detail.type,
          equipment: detail.equipment,
        },
        view,
        now,
      };
    },
    [id],
  );
  return useServiceQuery(load);
}
