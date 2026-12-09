import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { openAppDatabase, type AppDatabase } from '../services/bootstrap';
import { ErrorScreen, LoadingScreen } from './components/StatusScreen';
import { t } from './strings';

const DatabaseContext = createContext<AppDatabase | null>(null);

type State =
  | { status: 'loading' }
  | { status: 'ready'; db: AppDatabase }
  | { status: 'error'; message: string };

/**
 * Opens and bootstraps the database (migrations + bundled library) before rendering the app.
 * Shows a spinner meanwhile and the error text if startup fails, without crashing.
 */
export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    openAppDatabase().then(
      (db) => {
        if (active) setState({ status: 'ready', db });
      },
      (e: unknown) => {
        if (active)
          setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      active = false;
    };
  }, []);

  if (state.status === 'loading') return <LoadingScreen />;
  if (state.status === 'error') {
    return <ErrorScreen title={t('app.startupError')} message={state.message} />;
  }
  return <DatabaseContext.Provider value={state.db}>{children}</DatabaseContext.Provider>;
}

/**
 * The open database. Only hooks in src/ui/hooks should call this, to hand it to the services;
 * screens use those hooks.
 */
export function useDatabase(): AppDatabase {
  const db = useContext(DatabaseContext);
  if (!db) throw new Error('useDatabase must be used inside AppDataProvider');
  return db;
}
