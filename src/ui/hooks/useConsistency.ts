import { useCallback } from 'react';

import { getAppSettings, getConsistency, type AppDatabase } from '../../services';
import { useServiceQuery } from './useServiceQuery';

/**
 * Trained days, time and the weekly streak up to `today` (local YYYY-MM-DD), against the
 * weekly goal stored in Perfil. Reloaded on focus, so a new goal shows on coming back.
 */
export function useConsistency(today: string) {
  const load = useCallback(
    async (db: AppDatabase) => {
      const { weeklyGoal } = await getAppSettings(db);
      return getConsistency(db, today, weeklyGoal);
    },
    [today],
  );
  return useServiceQuery(load);
}
