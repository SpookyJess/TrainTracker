import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

import {
  addExercisesToWorkout,
  addSetLike,
  adjustSet,
  completeExerciseSets,
  DEFAULT_APP_SETTINGS,
  deleteSet,
  deleteWorkoutSession,
  discardActiveWorkout,
  exerciseRecordAfter,
  finishActiveWorkout,
  getActiveWorkoutView,
  getAppSettings,
  getWorkoutView,
  moveExercise,
  removeExercise,
  setSetKind,
  setSetValues,
  type AppSettings,
  type SetAdjustment,
  type SetKind,
  type SetValues,
  type WorkoutView,
} from '../../services';
import { useDatabase } from '../AppDataProvider';
import { t } from '../strings';
import { withExerciseCompleted, withSetAdjusted, withSetValues } from '../workout/logic';
import { enqueue } from './writeQueue';

const report = (e: unknown) =>
  Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));

/**
 * The workout in progress, or with `sessionId` a finished session opened from Historial to
 * correct it (edit mode; view null when it no longer exists). Every change is written to SQLite at once through the services
 * (one queue, in tap order), so closing the app loses nothing. "Siguiente" and −/+ update the screen
 * optimistically first; the view is reloaded from the database once no write is pending, and
 * after a failed write, so the screen always ends up showing what is stored.
 */
export function useWorkout(sessionId: number | null = null) {
  const db = useDatabase();
  /** undefined while loading, null when there is no workout in progress. */
  const [view, setViewState] = useState<WorkoutView | null | undefined>(undefined);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [error, setError] = useState<Error | null>(null);
  // Latest view for handlers fired between renders (several fast taps).
  const latest = useRef<WorkoutView | null | undefined>(undefined);
  const pending = useRef(0);
  const live = useRef(false);
  /** Edit mode: the session was deleted; no reload may show "session not found" before leaving. */
  const deleted = useRef(false);
  /** Edit mode: a delete is running, so a second "Borrar" does nothing. */
  const deleting = useRef(false);

  const setView = useCallback((next: WorkoutView | null | undefined) => {
    latest.current = next;
    setViewState(next);
  }, []);

  const reload = useCallback(() => {
    if (deleted.current) return;
    enqueue(async () => ({
      v: sessionId === null ? await getActiveWorkoutView(db) : await getWorkoutView(db, sessionId),
      s: await getAppSettings(db),
    })).then(
      ({ v, s }) => {
        if (!live.current || deleted.current) return;
        setSettings(s);
        setError(null);
        // A write queued after this read will reload again; showing this now would flash
        // older values over the optimistic ones.
        if (pending.current === 0) setView(v);
      },
      (e: unknown) => {
        if (live.current) setError(e instanceof Error ? e : new Error(String(e)));
      },
    );
  }, [db, sessionId, setView]);

  useFocusEffect(
    useCallback(() => {
      live.current = true;
      reload();
      return () => {
        live.current = false;
      };
    }, [reload]),
  );

  /** Runs a service write after an optional optimistic update, then resyncs. */
  const write = useCallback(
    async <T>(fn: () => Promise<T>, optimistic?: (v: WorkoutView) => WorkoutView) => {
      if (optimistic && latest.current) setView(optimistic(latest.current));
      pending.current += 1;
      try {
        return await enqueue(fn);
      } catch (e) {
        report(e);
        return undefined;
      } finally {
        pending.current -= 1;
        if (pending.current === 0 && !deleted.current) reload();
      }
    },
    [reload, setView],
  );

  /**
   * "Siguiente ejercicio": marks every set of the exercise done (optimistically first). Returns
   * the optimistic view, for choosing the next exercise, and the write (resolves to false if
   * it failed; the failure is already reported).
   */
  const completeExercise = useCallback(
    (workoutExerciseId: number) => {
      const before = latest.current;
      const after = before
        ? withExerciseCompleted(before, workoutExerciseId, new Date().toISOString())
        : null;
      const saved = write(
        async () => {
          await completeExerciseSets(db, workoutExerciseId);
          return true;
        },
        after ? () => after : undefined,
      ).then((ok) => ok === true);
      return { view: after, saved };
    },
    [db, write],
  );

  const adjust = useCallback(
    (setId: number, delta: SetAdjustment) =>
      write(
        () => adjustSet(db, setId, delta),
        (v) => withSetAdjusted(v, setId, delta),
      ),
    [db, write],
  );

  /** A value typed into a stepper: same queue and optimistic update as the −/+. */
  const setValues = useCallback(
    (setId: number, values: SetValues) =>
      write(
        () => setSetValues(db, setId, values),
        (v) => withSetValues(v, setId, values),
      ),
    [db, write],
  );

  const addSet = useCallback(
    (workoutExerciseId: number) => write(() => addSetLike(db, workoutExerciseId)),
    [db, write],
  );
  const changeKind = useCallback(
    (setId: number, kind: SetKind) => write(() => setSetKind(db, setId, kind)),
    [db, write],
  );
  const removeSet = useCallback((setId: number) => write(() => deleteSet(db, setId)), [db, write]);

  const addExercises = useCallback(
    (exerciseIds: number[]) => {
      const id = latest.current?.id;
      if (id === undefined || exerciseIds.length === 0) return Promise.resolve(undefined);
      return write(() => addExercisesToWorkout(db, id, exerciseIds));
    },
    [db, write],
  );
  const remove = useCallback(
    (workoutExerciseId: number) => write(() => removeExercise(db, workoutExerciseId)),
    [db, write],
  );
  const move = useCallback(
    (workoutExerciseId: number, direction: 'up' | 'down') => {
      const id = latest.current?.id;
      if (id === undefined) return Promise.resolve(undefined);
      return write(() => moveExercise(db, id, workoutExerciseId, direction));
    },
    [db, write],
  );

  /**
   * Terminar, once confirmed: marks every set of `workoutExerciseId` done (when given), then
   * finishes the workout, after every queued write. Throws on failure.
   */
  const finish = useCallback(
    (workoutExerciseId: number | null) =>
      enqueue(async () => {
        if (workoutExerciseId !== null) await completeExerciseSets(db, workoutExerciseId);
        return finishActiveWorkout(db);
      }),
    [db],
  );
  /** Deletes the workout in progress. Throws on failure. */
  const discard = useCallback(() => enqueue(() => discardActiveWorkout(db)), [db]);
  /**
   * Edit mode: deletes the session with its sets, after every queued write. Resolves false
   * (doing nothing) while a delete is already running. Throws on failure.
   */
  const deleteSession = useCallback(async (): Promise<boolean> => {
    const id = latest.current?.id;
    if (id === undefined || deleting.current) return false;
    deleting.current = true;
    try {
      await enqueue(() => deleteWorkoutSession(db, id));
      deleted.current = true;
      return true;
    } catch (e) {
      deleting.current = false;
      throw e;
    }
  }, [db]);

  /**
   * Whether the best set of `workoutExerciseId` beats every earlier session (see
   * exerciseRecordAfter). Queued after every pending write, so it sees them. Throws on failure.
   */
  const recordAfter = useCallback(
    (workoutExerciseId: number) => enqueue(() => exerciseRecordAfter(db, workoutExerciseId)),
    [db],
  );

  return {
    view,
    settings,
    error,
    reload,
    completeExercise,
    adjust,
    setValues,
    addSet,
    changeKind,
    removeSet,
    addExercises,
    remove,
    move,
    finish,
    discard,
    deleteSession,
    recordAfter,
  };
}
