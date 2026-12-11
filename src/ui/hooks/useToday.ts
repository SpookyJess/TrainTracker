import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayKey } from '../format';

/**
 * The current date, re-read when the screen gains focus and when the app returns to the
 * foreground, so "today" does not go stale past midnight. The Date object only changes when
 * the day does, so effects keyed on it do not re-run on every focus.
 */
export function useToday(): Date {
  const [now, setNow] = useState(() => new Date());
  const refresh = useCallback(() => {
    const next = new Date();
    setNow((prev) => (dayKey(prev) === dayKey(next) ? prev : next));
  }, []);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);
  return now;
}
