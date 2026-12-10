import { workingSets } from './stats';
import type { ExerciseType, LoggedSet } from './types';

/**
 * "Récord = mejor serie". Only completed, non-warmup sets count, and drop sub-sets never do.
 * - weight_reps: heaviest set (weight > 0, reps > 0); tie → more reps.
 * - bodyweight: most reps (> 0); tie → more ballast (null counts as 0).
 * - time: longest duration (> 0).
 * - cardio: longest distance (> 0).
 */

/** Comparison key of a valid set, compared left to right; null when the set does not count. */
function recordKey(type: ExerciseType, s: LoggedSet): [number, number] | null {
  if (s.kind === 'drop' || s.parentSetId !== null) return null;
  switch (type) {
    case 'weight_reps':
      if (s.weightKg === null || s.reps === null || s.weightKg <= 0 || s.reps <= 0) return null;
      return [s.weightKg, s.reps];
    case 'bodyweight':
      if (s.reps === null || s.reps <= 0) return null;
      return [s.reps, s.weightKg ?? 0];
    case 'time':
      return s.durationS !== null && s.durationS > 0 ? [s.durationS, 0] : null;
    case 'cardio':
      return s.distanceM !== null && s.distanceM > 0 ? [s.distanceM, 0] : null;
  }
}

function compareKeys(a: [number, number], b: [number, number]): number {
  return a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1];
}

/** True when `a` counts as a record set and strictly beats `b` (a set that does not count never wins). */
export function isBetterSet(type: ExerciseType, a: LoggedSet, b: LoggedSet | null): boolean {
  if (!a.completed || a.kind === 'warmup') return false;
  const ka = recordKey(type, a);
  if (ka === null) return false;
  if (b === null || !b.completed || b.kind === 'warmup') return true;
  const kb = recordKey(type, b);
  return kb === null || compareKeys(ka, kb) > 0;
}

/** The record set among `sets` by the rules above, or null. On a full tie the first one wins. */
export function bestSet(type: ExerciseType, sets: LoggedSet[]): LoggedSet | null {
  let best: LoggedSet | null = null;
  for (const s of workingSets(sets)) {
    if (isBetterSet(type, s, best)) best = s;
  }
  return best;
}
