/** @jest-environment node */
import type { LibraryExercise } from '../../library/types';
import { createCustomExercise, getExercise, listExercises } from '../exerciseRepo';
import { LIBRARY_VERSION_KEY, syncLibrary } from '../librarySync';
import { migrate } from '../migrations';
import { getSetting } from '../settingsRepo';
import type { SqlDatabase } from '../SqlDatabase';
import { createTestDatabase } from '../testing/testDb';
import {
  addSet,
  addWorkoutExercise,
  finishWorkout,
  getExerciseHistory,
  startWorkout,
} from '../workoutRepo';

function entry(id: number, nameEs: string, over: Partial<LibraryExercise> = {}): LibraryExercise {
  return {
    id,
    slug: `slug_${id}`,
    nameEs,
    nameEn: `${nameEs} en`,
    type: 'weight_reps',
    muscleGroup: 'chest',
    equipment: 'barbell',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'],
    instructionsEn: ['Step one.', 'Step two.'],
    instructionsEs: null,
    images: [`${id}-0`, `${id}-1`],
    ...over,
  };
}

async function freshDb(): Promise<SqlDatabase> {
  const db = createTestDatabase();
  await migrate(db);
  return db;
}

describe('syncLibrary', () => {
  it('inserts the library once and skips when the version is unchanged', async () => {
    const db = await freshDb();
    const lib = [entry(1, 'Press de banca'), entry(2, 'Sentadilla', { muscleGroup: 'legs' })];
    expect(await syncLibrary(db, lib, 1)).toBe(true);
    expect(await syncLibrary(db, lib, 1)).toBe(false);
    expect(await listExercises(db)).toHaveLength(2);
    expect(await getSetting(db, LIBRARY_VERSION_KEY, 0)).toBe(1);
    expect(await getExercise(db, 1)).toMatchObject({
      nameEs: 'Press de banca',
      nameEn: 'Press de banca en',
      isCustom: false,
      equipment: 'barbell',
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps', 'shoulders'],
      instructionsEn: 'Step one.\nStep two.',
      instructionsEs: null,
      imageStart: '1-0',
      imageEnd: '1-1',
    });
    expect((await listExercises(db, { search: 'sentadilla' })).map((e) => e.id)).toEqual([2]);
    expect((await listExercises(db, { search: 'banca en' })).map((e) => e.id)).toEqual([1]);
  });

  it('updates texts in place on a new version without breaking history or custom exercises', async () => {
    const db = await freshDb();
    await syncLibrary(db, [entry(1, 'Press')], 1);
    const customId = await createCustomExercise(db, {
      name: 'Mío',
      type: 'weight_reps',
      muscleGroup: 'back',
    });
    const w = await startWorkout(db, null, () => '2026-01-01T10:00:00.000Z');
    const we = await addWorkoutExercise(db, w, 1);
    await addSet(db, we, { kind: 'normal', weightKg: 60, reps: 8 });
    await finishWorkout(db, w, () => '2026-01-01T11:00:00.000Z');

    expect(await syncLibrary(db, [entry(1, 'Press de banca', { images: [] })], 2)).toBe(true);
    expect(await getExercise(db, 1)).toMatchObject({
      nameEs: 'Press de banca',
      imageStart: null,
      imageEnd: null,
    });
    expect(await getExercise(db, customId)).toMatchObject({ nameEs: 'Mío', isCustom: true });
    expect(await getExerciseHistory(db, 1)).toHaveLength(1);
  });

  it('keeps library rows that a newer bundle no longer lists', async () => {
    const db = await freshDb();
    await syncLibrary(db, [entry(1, 'A'), entry(2, 'B')], 1);
    await syncLibrary(db, [entry(1, 'A')], 2);
    expect(await getExercise(db, 2)).not.toBeNull();
  });

  it('rejects ids outside the library range and custom rows inside it', async () => {
    const db = await freshDb();
    await expect(syncLibrary(db, [entry(100000, 'X')], 1)).rejects.toThrow(/outside/);
    await expect(syncLibrary(db, [entry(0, 'X')], 1)).rejects.toThrow(/outside/);
    await db.run(
      `INSERT INTO exercises (id, name_es, name_en, name_search, type, muscle_group, is_custom)
       VALUES (7, 'Viejo', 'Old', 'viejo old', 'weight_reps', 'back', 1)`,
    );
    await expect(syncLibrary(db, [entry(1, 'X')], 1)).rejects.toThrow(/reserved/);
    expect(await getSetting(db, LIBRARY_VERSION_KEY, null)).toBeNull();
  });

  it('moves a slug to its new id instead of failing', async () => {
    const db = await freshDb();
    await syncLibrary(db, [entry(5, 'A', { slug: 'Same' })], 1);
    expect(await syncLibrary(db, [entry(250, 'A', { slug: 'Same' })], 2)).toBe(true);
    expect(await getExercise(db, 250)).toMatchObject({ slug: 'Same' });
    expect(await getExercise(db, 5)).toMatchObject({ slug: null });
  });
});
