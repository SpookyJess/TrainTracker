import { openExpoDatabase } from '../db/expoSqliteDatabase';
import { syncLibrary } from '../db/librarySync';
import { migrate } from '../db/migrations';
import type { SqlDatabase } from '../db/SqlDatabase';
import { LIBRARY, LIBRARY_VERSION } from '../library';

/** The database handle the UI passes around. The UI never imports src/db directly. */
export type AppDatabase = SqlDatabase;

/**
 * Brings a freshly opened database up to date: runs pending migrations, then copies the
 * bundled exercise library in when its version changed. Safe to call on every launch.
 */
export async function bootstrap(db: SqlDatabase): Promise<void> {
  await migrate(db);
  await syncLibrary(db, LIBRARY, LIBRARY_VERSION);
}

let opening: Promise<AppDatabase> | null = null;

/**
 * Opens the app's SQLite database and bootstraps it. Concurrent and repeated calls share one
 * connection (React may mount the provider twice in development). A failed attempt is not
 * cached, so calling again retries.
 *
 * This is the only services file allowed to import the expo-sqlite adapter (see eslint.config.js).
 */
export function openAppDatabase(): Promise<AppDatabase> {
  if (!opening) {
    opening = (async () => {
      const db = await openExpoDatabase();
      await bootstrap(db);
      return db;
    })();
    opening.catch(() => {
      opening = null;
    });
  }
  return opening;
}
