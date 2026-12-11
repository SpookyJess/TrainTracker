import { useCallback } from 'react';

import {
  getMonthCalendar,
  listMonthWorkouts,
  type AppDatabase,
  type MonthCalendar,
  type MonthWorkouts,
} from '../../services';
import { dayKey } from '../format';
import { useServiceQuery } from './useServiceQuery';

export interface HistoryMonth extends MonthWorkouts {
  /** How each day looks: gym, activity and plan. */
  calendar: MonthCalendar;
}

/**
 * Finished sessions and the calendar (gym, activities, plans) of one local month (1-12),
 * refetched on focus. `data` is undefined until that month has loaded, so a month change never
 * shows the previous month's days.
 */
export function useHistory(year: number, month: number) {
  const load = useCallback(
    async (db: AppDatabase) => {
      const today = dayKey(new Date());
      const [workouts, calendar] = await Promise.all([
        listMonthWorkouts(db, year, month),
        getMonthCalendar(db, year, month - 1, today),
      ]);
      return { year, month, ...workouts, calendar };
    },
    [year, month],
  );
  const query = useServiceQuery(load);
  const current = query.data?.year === year && query.data.month === month;
  const data: HistoryMonth | undefined = current ? query.data : undefined;
  return { ...query, data };
}

/** Just the calendar of one local month (1-12), e.g. to pick a free day for a plan. */
export function useMonthCalendar(year: number, month: number) {
  const load = useCallback(
    async (db: AppDatabase) => ({
      year,
      month,
      calendar: await getMonthCalendar(db, year, month - 1, dayKey(new Date())),
    }),
    [year, month],
  );
  const query = useServiceQuery(load);
  const current = query.data?.year === year && query.data.month === month;
  return { ...query, data: current ? query.data?.calendar : undefined };
}
