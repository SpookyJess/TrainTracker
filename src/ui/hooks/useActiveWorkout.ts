import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import {
  finishActiveWorkout,
  getActiveWorkoutView,
  startEmptyWorkout,
  startWorkoutFromRoutine,
  WorkoutInProgressError,
} from '../../services';
import { useDatabase } from '../AppDataProvider';
import { t } from '../strings';
import { useServiceQuery } from './useServiceQuery';

/** The workout in progress (null when none); refetched on focus. */
export function useActiveWorkout() {
  return useServiceQuery(getActiveWorkoutView);
}

/** Route of the workout-in-progress screen. */
export const WORKOUT_ROUTE = '/entreno';

/**
 * Starts a workout and opens it. If one is already in progress, asks to continue that one
 * instead (the service refuses to start a second).
 */
export function useStartWorkout() {
  const db = useDatabase();
  const router = useRouter();

  const run = useCallback(
    async (start: () => Promise<number>) => {
      try {
        await start();
        router.push(WORKOUT_ROUTE);
      } catch (e) {
        if (e instanceof WorkoutInProgressError) {
          Alert.alert(t('workout.inProgressTitle'), t('workout.inProgressBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('workout.continue'), onPress: () => router.push(WORKOUT_ROUTE) },
          ]);
        } else {
          Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
        }
      }
    },
    [router],
  );

  return {
    startRoutine: (routineId: number) => run(() => startWorkoutFromRoutine(db, routineId)),
    startFree: () => run(() => startEmptyWorkout(db)),
    continueWorkout: () => router.push(WORKOUT_ROUTE),
  };
}

/** Finishes the workout in progress (idempotent). */
export function useFinishWorkout() {
  const db = useDatabase();
  return useCallback(() => finishActiveWorkout(db), [db]);
}
