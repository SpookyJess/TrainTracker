/** @jest-environment node */
import fs from 'fs';
import path from 'path';
import { LIBRARY, MUSCLE_GROUPS } from '..';

const IMAGES_DIR = path.join(__dirname, '..', '..', '..', 'assets', 'library', 'images');
const TYPES = ['weight_reps', 'bodyweight', 'time', 'cardio'];

describe('bundled exercise library', () => {
  it('has 200-250 exercises with unique, increasing ids below 100000', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(200);
    expect(LIBRARY.length).toBeLessThanOrEqual(250);
    const ids = LIBRARY.map((e) => e.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...ids)).toBeLessThan(100000);
    expect(new Set(LIBRARY.map((e) => e.slug)).size).toBe(LIBRARY.length);
  });

  it('fills every muscle group and uses valid types and texts', () => {
    for (const g of MUSCLE_GROUPS) {
      expect(LIBRARY.filter((e) => e.muscleGroup === g).length).toBeGreaterThan(5);
    }
    for (const e of LIBRARY) {
      expect(TYPES).toContain(e.type);
      expect(e.nameEs.trim().length).toBeGreaterThan(0);
      expect(e.nameEn.trim().length).toBeGreaterThan(0);
      expect(e.instructionsEn.length).toBeGreaterThan(0);
      expect(e.instructionsEs?.length).toBeGreaterThan(0);
      expect(e.primaryMuscles.length).toBeGreaterThan(0);
    }
    expect(new Set(LIBRARY.map((e) => e.nameEs.toLowerCase())).size).toBe(LIBRARY.length);
  });

  it('points only at image files that exist, and most exercises have both photos', () => {
    for (const e of LIBRARY) {
      expect(e.images.length).toBeLessThanOrEqual(2);
      for (const key of e.images) {
        expect(fs.existsSync(path.join(IMAGES_DIR, `${key}.webp`))).toBe(true);
      }
    }
    expect(LIBRARY.filter((e) => e.images.length === 2).length).toBeGreaterThan(240);
  });

  it('keeps the bundled images under 15 MB', () => {
    const total = fs
      .readdirSync(IMAGES_DIR)
      .reduce((n, f) => n + fs.statSync(path.join(IMAGES_DIR, f)).size, 0);
    expect(total).toBeLessThan(15 * 1024 * 1024);
  });
});
