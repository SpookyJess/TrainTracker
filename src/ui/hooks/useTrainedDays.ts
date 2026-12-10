import { useCallback } from 'react';

import { listTrainedDays, type AppDatabase } from '../../services';
import { useServiceQuery } from './useServiceQuery';

/** Local days with a finished workout between two local dates (inclusive), with their family. */
export function useTrainedDays(from: Date, to: Date) {
  const fromIso = new Date(from.getFullYear(), from.getMonth(), from.getDate()).toISOString();
  const toIso = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1).toISOString();
  const load = useCallback(
    (db: AppDatabase) => listTrainedDays(db, fromIso, toIso),
    [fromIso, toIso],
  );
  return useServiceQuery(load);
}
