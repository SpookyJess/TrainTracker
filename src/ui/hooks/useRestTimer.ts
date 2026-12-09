import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import {
  clearRestTimer,
  extendRestTimer,
  getRestTimer,
  startRestTimer,
  type RestTimer,
} from '../../services';
import { useDatabase } from '../AppDataProvider';
import { restEndHaptic } from '../haptics';
import {
  cancelRestNotification,
  configureNotifications,
  scheduleRestNotification,
} from '../notifications';
import { t } from '../strings';
import { remainingSeconds } from '../workout/logic';
import { enqueue } from './writeQueue';

/** An end noticed later than this (app was in the background) does not vibrate. */
const LATE_END_MS = 2000;

const report = (e: unknown) =>
  Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));

/**
 * The rest timer of the workout screen. Its end time lives in the settings table
 * (`rest_ends_at`), so it survives closing the app; the screen shows what is left by
 * recomputing from that time (useSecondsLeft), never by counting ticks. Starting or extending
 * it (re)schedules the single rest notification; clearing it cancels the notification.
 */
export function useRestTimer() {
  const db = useDatabase();
  const [timer, setTimerState] = useState<RestTimer | null>(null);
  // The latest timer for callbacks fired between renders (fast taps).
  const current = useRef<RestTimer | null>(null);
  const setTimer = useCallback((next: RestTimer | null) => {
    current.current = next;
    setTimerState(next);
  }, []);

  useEffect(() => configureNotifications(), []);

  // Load the persisted timer (e.g. after reopening the app). One that ended while the app
  // was closed is dropped silently: its notification already did the job.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      enqueue(() => getRestTimer(db)).then((stored) => {
        if (!live) return;
        if (stored && remainingSeconds(stored.endsAt, Date.now()) === 0) {
          setTimer(null);
          enqueue(() => clearRestTimer(db)).catch(report);
        } else {
          setTimer(stored);
        }
      }, report);
      return () => {
        live = false;
      };
    }, [db, setTimer]),
  );

  /** Starts a rest of `restS` seconds now, replacing any running one. */
  const start = useCallback(
    (restS: number) => {
      const startIso = new Date().toISOString();
      const endsAt = new Date(Date.parse(startIso) + restS * 1000).toISOString();
      setTimer({ endsAt, totalS: restS });
      scheduleRestNotification(endsAt);
      enqueue(() => startRestTimer(db, restS, () => startIso)).catch(report);
    },
    [db, setTimer],
  );

  /** "+15 s": adds time to the running rest. */
  const extend = useCallback(
    (seconds: number) => {
      const timerNow = current.current;
      const tapIso = new Date().toISOString();
      const left = timerNow ? remainingSeconds(timerNow.endsAt, Date.parse(tapIso)) : 0;
      if (!timerNow || left === 0) return;
      const endsAt = new Date(Date.parse(timerNow.endsAt) + seconds * 1000).toISOString();
      setTimer({ endsAt, totalS: (timerNow.totalS ?? left) + seconds });
      scheduleRestNotification(endsAt);
      enqueue(() => extendRestTimer(db, seconds, () => tapIso)).catch(report);
    },
    [db, setTimer],
  );

  /** Stops the rest (skip, superset member done, workout finished). */
  const clear = useCallback(() => {
    const had = current.current !== null;
    setTimer(null);
    cancelRestNotification();
    if (had) enqueue(() => clearRestTimer(db)).catch(report);
  }, [db, setTimer]);

  /**
   * Called by the rest bar when the countdown reaches 0. `seen` is false when the bar first
   * showed an already finished timer (no vibration then).
   */
  const ended = useCallback(
    (endsAt: string, seen: boolean) => {
      if (current.current?.endsAt !== endsAt) return;
      // Buzz only when the end is seen live, not when coming back long after it (the
      // notification already told the user).
      if (seen && Date.now() - Date.parse(endsAt) < LATE_END_MS) restEndHaptic();
      setTimer(null);
      cancelRestNotification();
      enqueue(async () => {
        // Only if no newer rest was started in the meantime.
        const stored = await getRestTimer(db);
        if (stored?.endsAt === endsAt) await clearRestTimer(db);
      }).catch(report);
    },
    [db, setTimer],
  );

  return { timer, start, extend, clear, ended };
}
