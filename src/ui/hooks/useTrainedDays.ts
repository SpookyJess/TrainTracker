import { useCallback } from 'react';

import { listTrainedDays, type AppDatabase } from '../../services';
import { useServiceQuery } from './useServiceQuery';

/** Week rack days between two local dates (inclusive): gym (with family), activity and plan. */
export function useTrainedDays(from: Date, to: Date) {
  const fromIso = new Date(from.getFullYear(), from.getMonth(), from.getDate()).toISOString();
  const toIso = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1).toISOString();
  const load = useCallback(
    (db: AppDatabase) => listTrainedDays(db, fromIso, toIso),
    [fromIso, toIso],
  );
  return useServiceQuery(load);
}
