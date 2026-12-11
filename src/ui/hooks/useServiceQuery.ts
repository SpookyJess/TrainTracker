import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { AppDatabase } from '../../services';
import { useDatabase } from '../AppDataProvider';

export interface QueryState<T> {
  /** Last loaded value; kept while a reload is in flight so lists do not flicker. */
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  /** Loads again; resolves once the result (or error) is in state, or was superseded. */
  reload: () => Promise<void>;
}

/**
 * Runs `load` against the database when the screen gains focus and whenever `load` changes
 * (wrap it in useCallback with its inputs as deps). Coming back from another screen therefore
 * refetches, so lists stay current after edits. Results of superseded runs are dropped.
 */
export function useServiceQuery<T>(load: (db: AppDatabase) => Promise<T>): QueryState<T> {
  const db = useDatabase();
  const [state, setState] = useState<Omit<QueryState<T>, 'reload'>>({
    data: undefined,
    error: null,
    loading: true,
  });
  const run = useRef(0);

  const reload = useCallback((): Promise<void> => {
    const id = ++run.current;
    setState((s) => ({ ...s, loading: true }));
    return load(db).then(
      (data) => {
        if (id === run.current) setState({ data, error: null, loading: false });
      },
      (e: unknown) => {
        if (id === run.current) {
          setState((s) => ({
            ...s,
            error: e instanceof Error ? e : new Error(String(e)),
            loading: false,
          }));
        }
      },
    );
  }, [db, load]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      return () => {
        // Blur/unmount: ignore whatever is still in flight.
        run.current++;
      };
    }, [reload]),
  );

  return { ...state, reload };
}
