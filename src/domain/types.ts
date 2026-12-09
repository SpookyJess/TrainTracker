export type ExerciseType = 'weight_reps' | 'bodyweight' | 'time' | 'cardio';
export type SetKind = 'normal' | 'warmup' | 'drop';
export type WeightUnit = 'kg' | 'lb';

/**
 * Drop-set convention: the first set of a drop set keeps its own kind (normally
 * `normal`) and is a main set like any other. Only the following lighter sub-sets
 * use `kind: 'drop'`, and each points to that first set through `parentSetId`.
 * Invariant: `parentSetId !== null` if and only if `kind === 'drop'` (prefilled drop
 * sub-sets have a null `parentSetId` until the service layer links them).
 */
export interface LoggedSet {
  kind: SetKind;
  parentSetId: number | null; // first set of the drop set; null unless kind is 'drop'
  weightKg: number | null; // bodyweight: extra ballast (0 when there is none)
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
  completed: boolean;
}

/** One exercise within one workout: the sets logged for it. */
export interface SessionLog {
  workoutId: number;
  date: string; // ISO 8601
  sets: LoggedSet[];
}

export interface RepTarget {
  repMin: number;
  repMax: number;
}
