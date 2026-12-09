export type ExerciseType = 'weight_reps' | 'bodyweight' | 'time' | 'cardio';
export type SetKind = 'normal' | 'warmup' | 'drop';
export type WeightUnit = 'kg' | 'lb';

/**
 * Drop-set convention: the first set of a drop set keeps its own kind (normally
 * `normal`) and is a main set like any other. Only the following lighter sub-sets
 * use `kind: 'drop'`, and each points to that first set through `parentSetId`.
 * Invariant: `parentSetId !== null` if and only if `kind === 'drop'`.
 */
export interface LoggedSet {
  kind: SetKind;
  parentSetId: number | null; // first set of the drop set; null unless kind is 'drop'
  weightKg: number | null; // en bodyweight = lastre (0 si no hay)
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
  completed: boolean;
}

// un ejercicio dentro de un entreno
export interface SessionLog {
  workoutId: number;
  date: string; // ISO 8601
  sets: LoggedSet[];
}

export interface RepTarget {
  repMin: number;
  repMax: number;
}
