import { useMemo } from 'react';

import {
  customSports,
  defaultDurationFor,
  editActivity,
  logActivity,
  removeActivity,
  type ActivityInput,
  type ActivityPatch,
  type SportRef,
} from '../../services';
import { useDatabase } from '../AppDataProvider';
import { enqueue } from './writeQueue';

/**
 * The activity use cases bound to the app's database, for the "Apuntar actividad" sheet.
 * Everything goes through the shared queue, so a save never interleaves with another write.
 * The functions are stable for the database's lifetime.
 */
export function useActivityActions() {
  const db = useDatabase();
  return useMemo(
    () => ({
      /** Custom sport names already used, most recent first. */
      customSports: () => enqueue(() => customSports(db)),
      /** The last duration used for that sport, or 60. */
      defaultDuration: (ref: SportRef) => enqueue(() => defaultDurationFor(db, ref)),
      /** Logs an activity on `input.day` (not after `today`); returns its id. */
      log: (input: ActivityInput, today: string) => enqueue(() => logActivity(db, input, today)),
      edit: (id: number, patch: ActivityPatch) => enqueue(() => editActivity(db, id, patch)),
      remove: (id: number) => enqueue(() => removeActivity(db, id)),
    }),
    [db],
  );
}
