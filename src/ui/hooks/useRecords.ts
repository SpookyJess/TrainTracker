import { useCallback } from 'react';

import { listRecords, type AppDatabase } from '../../services';
import { useServiceQuery } from './useServiceQuery';

/**
 * Every exercise's record (best set), in Spanish alphabetical order, refetched on focus. The
 * screen filters this list in memory as the user types, so typing never hits the database.
 */
export function useRecords() {
  const load = useCallback((db: AppDatabase) => listRecords(db), []);
  return useServiceQuery(load);
}
