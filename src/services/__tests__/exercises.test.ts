/** @jest-environment node */
import type { TestDatabase } from '../../db/testing/testDb';
import { createCustomExercise } from '../../db/exerciseRepo';
import { getExerciseDetail, listExercisesBy } from '../exercises';
import { libraryDb } from '../testing/fixtures';

describe('exercises service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  it('filters by muscle group and search', async () => {
    const chest = await listExercisesBy(db, { muscleGroup: 'chest' });
    expect(chest.length).toBeGreaterThan(0);
    expect(chest.every((e) => e.muscleGroup === 'chest')).toBe(true);
    const found = await listExercisesBy(db, { muscleGroup: 'chest', search: 'press banca' });
    expect(found.map((e) => e.nameEs)).toContain('Press de banca');
    expect((await listExercisesBy(db, {})).length).toBe(245);
  });

  it('getExerciseDetail splits the steps and lists the images', async () => {
    const d = await getExerciseDetail(db, 1);
    expect(d?.nameEs).toBe('Press de banca');
    expect(d?.stepsEs).toHaveLength(4);
    expect(d?.stepsEs?.[0]).toMatch(/^Túmbate/);
    expect(d?.stepsEn).toHaveLength(5);
    expect(d?.images).toEqual(['1-0', '1-1']);
  });

  it('custom exercises have no steps and no images; unknown ids give null', async () => {
    const id = await createCustomExercise(db, {
      name: 'Mi press',
      type: 'weight_reps',
      muscleGroup: 'chest',
    });
    const d = await getExerciseDetail(db, id);
    expect(d).toMatchObject({ stepsEs: null, stepsEn: [], images: [], isCustom: true });
    expect(await getExerciseDetail(db, 999_999)).toBeNull();
  });
});
