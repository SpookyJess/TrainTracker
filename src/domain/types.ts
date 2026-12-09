export type ExerciseType = 'weight_reps' | 'bodyweight' | 'time' | 'cardio';
export type SetKind = 'normal' | 'warmup' | 'drop';
export type WeightUnit = 'kg' | 'lb';

export interface LoggedSet {
  kind: SetKind;
  parentSetId: number | null; // sub-series de un drop set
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
