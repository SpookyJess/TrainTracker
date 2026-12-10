import { useCallback } from 'react';

import { listMonthWorkouts, type AppDatabase, type MonthWorkouts } from '../../services';
import { useServiceQuery } from './useServiceQuery';

/**
 * Trained days and finished sessions of one local month (1-12), refetched on focus. `data` is
 * undefined until that month has loaded, so a month change never shows the previous month's
 * days.
 */
export function useHistory(year: number, month: number) {
  const load = useCallback(
    async (db: AppDatabase) => ({ year, month, ...(await listMonthWorkouts(db, year, month)) }),
    [year, month],
  );
  const query = useServiceQuery(load);
  const current = query.data?.year === year && query.data.month === month;
  const data: MonthWorkouts | undefined = current ? query.data : undefined;
  return { ...query, data };
}
