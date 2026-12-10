import exercises from '../../library/exercises.json';
import { EXERCISE_ICONS, iconRecipe } from '../icons/exerciseIcons';
import { drawRecipe, POSES, recipeProblems, type Recipe } from '../icons/vocabulary';

const library = exercises as {
  id: number;
  muscleGroup: string;
  type: string;
  equipment: string | null;
}[];

const fingerprint = (r: Recipe) => JSON.stringify(drawRecipe(r));

describe('exercise icons', () => {
  it('has a recipe for every library exercise', () => {
    const missing = library.filter((e) => !EXERCISE_ICONS[e.id]).map((e) => e.id);
    expect(missing).toEqual([]);
  });

  it('only maps library ids', () => {
    const ids = new Set(library.map((e) => e.id));
    expect(Object.keys(EXERCISE_ICONS).filter((id) => !ids.has(Number(id)))).toEqual([]);
  });

  it('references existing poses and equipment in every recipe', () => {
    const problems = Object.entries(EXERCISE_ICONS).flatMap(([id, r]) =>
      recipeProblems(r).map((p) => `#${id}: ${p}`),
    );
    expect(problems).toEqual([]);
  });

  it('draws every recipe into non-empty, finite path data', () => {
    for (const r of Object.values(EXERCISE_ICONS)) {
      const shapes = drawRecipe(r);
      expect(shapes.length).toBeGreaterThan(0);
      for (const s of shapes) expect(s.d).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it('gives every library exercise its own drawing', () => {
    const seen = new Map<string, number[]>();
    for (const e of library) {
      const key = fingerprint(EXERCISE_ICONS[e.id]);
      seen.set(key, [...(seen.get(key) ?? []), e.id]);
    }
    const shared = [...seen.values()].filter((ids) => ids.length > 1);
    expect(shared).toEqual([]);
  });

  it('uses every pose at least once (library or fallback)', () => {
    const used = new Set(Object.values(EXERCISE_ICONS).map((r) => r.pose));
    used.add(iconRecipe({ id: 100000, muscleGroup: 'other' }).pose);
    expect(Object.keys(POSES).filter((p) => !used.has(p as Recipe['pose']))).toEqual([]);
  });
});

describe('iconRecipe fallback', () => {
  it('returns the exercise’s own recipe for library ids', () => {
    expect(iconRecipe({ id: 1, muscleGroup: 'chest' })).toBe(EXERCISE_ICONS[1]);
  });

  it('falls back by muscle group and equipment for custom exercises', () => {
    const custom = { id: 100000, type: 'weight_reps' };
    expect(iconRecipe({ ...custom, muscleGroup: 'legs', equipment: 'barbell' })).toBe(
      EXERCISE_ICONS[148],
    );
    expect(iconRecipe({ ...custom, muscleGroup: 'biceps', equipment: 'dumbbell' })).toBe(
      EXERCISE_ICONS[98],
    );
    expect(iconRecipe({ ...custom, muscleGroup: 'chest', equipment: null })).toBe(
      EXERCISE_ICONS[23],
    );
  });

  it('uses the cardio icon for cardio exercises and a plank for timed core work', () => {
    expect(iconRecipe({ id: 100001, muscleGroup: 'legs', type: 'cardio' })).toBe(
      EXERCISE_ICONS[235],
    );
    expect(iconRecipe({ id: 100002, muscleGroup: 'core', type: 'time' })).toBe(EXERCISE_ICONS[213]);
  });

  it('never leaves a custom exercise blank, whatever its group or equipment', () => {
    for (const muscleGroup of [
      'chest',
      'back',
      'shoulders',
      'biceps',
      'triceps',
      'legs',
      'core',
      'cardio',
      'other',
      'unknown',
    ]) {
      for (const equipment of [
        null,
        'barbell',
        'dumbbell',
        'cable',
        'machine',
        'kettlebell',
        'band',
        'ez_bar',
        'other',
      ]) {
        const r = iconRecipe({ id: 123456, muscleGroup, equipment, type: 'weight_reps' });
        expect(recipeProblems(r)).toEqual([]);
        expect(drawRecipe(r).length).toBeGreaterThan(0);
      }
    }
  });
});
