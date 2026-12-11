import { useCallback, useMemo } from 'react';

import {
  changePlan,
  copyRoutineFromPlan,
  getDayDetail,
  getTodayPlan,
  markPlanDone,
  movePlan,
  planDay,
  removePlan,
  skipPlan,
  undoPlanStatus,
  type AppDatabase,
  type DayDetail,
  type PlanView,
  type PlanTarget,
} from '../../services';
import { useDatabase } from '../AppDataProvider';
import { dayKey } from '../format';
import { useServiceQuery } from './useServiceQuery';
import { enqueue } from './writeQueue';

/** One local day's workouts, activities and plan (the day sheet); nothing while `day` is null. */
export function useDayDetail(day: string | null) {
  const load = useCallback(
    async (db: AppDatabase): Promise<DayDetail | null> =>
      day === null ? null : getDayDetail(db, day, dayKey(new Date())),
    [day],
  );
  const query = useServiceQuery(load);
  // Never show another day's content while the new one loads.
  const data = query.data && query.data.day === day ? query.data : undefined;
  return { ...query, data };
}

/** "Hoy toca": today's plan while it is pending, else null; reloaded on focus and per day. */
export function useTodayPlan(today: string) {
  const load = useCallback(
    (db: AppDatabase): Promise<PlanView | null> => getTodayPlan(db, today),
    [today],
  );
  return useServiceQuery(load);
}

/**
 * The plan use cases bound to the app's database, through the shared write queue. "Today" is
 * read at each call. The functions are stable for the database's lifetime.
 */
export function usePlanActions() {
  const db = useDatabase();
  return useMemo(() => {
    const today = () => dayKey(new Date());
    return {
      plan: (day: string, target: PlanTarget) => enqueue(() => planDay(db, day, target, today())),
      change: (day: string, target: PlanTarget) =>
        enqueue(() => changePlan(db, day, target, today())),
      move: (fromDay: string, toDay: string) =>
        enqueue(() => movePlan(db, fromDay, toDay, today())),
      remove: (day: string) => enqueue(() => removePlan(db, day)),
      markDone: (day: string) => enqueue(() => markPlanDone(db, day, today())),
      skip: (day: string) => enqueue(() => skipPlan(db, day, today())),
      undo: (day: string) => enqueue(() => undoPlanStatus(db, day)),
      /** Recreates the deleted routine kept in the day's plan; returns its id. */
      copyRoutine: (day: string) => enqueue(() => copyRoutineFromPlan(db, day)),
    };
  }, [db]);
}
