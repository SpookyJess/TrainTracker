import type { LibraryExercise } from '../library/types';
import { CUSTOM_EXERCISE_ID_START, normalizeSearch } from './exerciseRepo';
import { getSetting, setSetting } from './settingsRepo';
import type { SqlDatabase } from './SqlDatabase';

export const LIBRARY_VERSION_KEY = 'library_version';

/**
 * Copies the bundled library into the exercises table when the stored library version differs
 * from `version`. Upserts by id, so rows referenced by routines or workouts keep their ids and
 * only their texts change; library exercises removed from the bundle are left in place.
 * Opens its own transaction (do not call it inside another one).
 * Returns true when it wrote anything.
 */
export async function syncLibrary(
  db: SqlDatabase,
  entries: readonly LibraryExercise[],
  version: number,
): Promise<boolean> {
  if ((await getSetting<number | null>(db, LIBRARY_VERSION_KEY, null)) === version) return false;
  for (const e of entries) {
    if (!Number.isInteger(e.id) || e.id < 1 || e.id >= CUSTOM_EXERCISE_ID_START) {
      throw new Error(`library id ${e.id} is outside 1..${CUSTOM_EXERCISE_ID_START - 1}`);
    }
  }
  const clash = await db.get<{ id: number }>(
    'SELECT id FROM exercises WHERE is_custom = 1 AND id < ? LIMIT 1',
    [CUSTOM_EXERCISE_ID_START],
  );
  if (clash) throw new Error(`custom exercise ${clash.id} uses an id reserved for the library`);

  await db.transaction(async () => {
    for (const e of entries) {
      // Free the slug if another row holds it (e.g. a source re-added under a new id).
      await db.run('UPDATE exercises SET slug = NULL WHERE slug = ? AND id <> ?', [e.slug, e.id]);
      await db.run(
        `INSERT INTO exercises (id, slug, name_es, name_en, name_search, type, muscle_group,
           equipment, instructions_es, instructions_en, image_start, image_end,
           primary_muscles, secondary_muscles, is_custom)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
         ON CONFLICT(id) DO UPDATE SET
           slug = excluded.slug, name_es = excluded.name_es, name_en = excluded.name_en,
           name_search = excluded.name_search, type = excluded.type,
           muscle_group = excluded.muscle_group, equipment = excluded.equipment,
           instructions_es = excluded.instructions_es, instructions_en = excluded.instructions_en,
           image_start = excluded.image_start, image_end = excluded.image_end,
           primary_muscles = excluded.primary_muscles,
           secondary_muscles = excluded.secondary_muscles`,
        [
          e.id,
          e.slug,
          e.nameEs,
          e.nameEn,
          normalizeSearch(`${e.nameEs} ${e.nameEn}`),
          e.type,
          e.muscleGroup,
          e.equipment,
          e.instructionsEs ? e.instructionsEs.join('\n') : null,
          e.instructionsEn.join('\n'),
          e.images[0] ?? null,
          e.images[1] ?? null,
          e.primaryMuscles.join(','),
          e.secondaryMuscles.join(','),
        ],
      );
    }
    await setSetting(db, LIBRARY_VERSION_KEY, version);
  });
  return true;
}
