import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { elapsedSeconds, remainingSeconds } from '../workout/logic';

/** How often the clock is read. Only small components (header clock, rest bar) use it. */
const POLL_MS = 250;

/**
 * The current time in ms, refreshed every POLL_MS and as soon as the app returns to the
 * foreground (JS timers do not run in the background). Values are always derived from
 * timestamps, never by counting ticks, so a paused JS thread cannot make them drift.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const id = setInterval(update, POLL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return now;
}

/** Whole seconds since `startedAt` (ISO), ticking. */
export function useSecondsSince(startedAt: string): number {
  return elapsedSeconds(startedAt, useNow());
}

/** Whole seconds left until `endsAt` (ISO), rounded up; 0 once it has passed. */
export function useSecondsLeft(endsAt: string): number {
  return remainingSeconds(endsAt, useNow());
}
