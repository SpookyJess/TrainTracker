import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getAppSettings } from '../services';
import { openAppDatabase, type AppDatabase } from '../services/bootstrap';
import { ErrorScreen, LoadingScreen } from './components/StatusScreen';
import { useLocale } from './LocaleProvider';
import { t } from './strings';

const DatabaseContext = createContext<AppDatabase | null>(null);

type State =
  | { status: 'loading' }
  | { status: 'ready'; db: AppDatabase }
  | { status: 'error'; message: string };

/**
 * Opens and bootstraps the database (migrations + bundled library) and applies the stored
 * language and unit before rendering the app, so the first screen already shows them. Shows a
 * spinner meanwhile and the error text if startup fails, without crashing.
 */
export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const { apply } = useLocale();

  useEffect(() => {
    let active = true;
    openAppDatabase()
      .then(async (db) => {
        const settings = await getAppSettings(db);
        return { db, settings };
      })
      .then(
        ({ db, settings }) => {
          if (!active) return;
          apply({ language: settings.language, unit: settings.unit });
          setState({ status: 'ready', db });
        },
        (e: unknown) => {
          if (active)
            setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
        },
      );
    return () => {
      active = false;
    };
  }, [apply]);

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
