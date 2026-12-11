// Public API of the services layer: the only data access the UI (src/ui hooks) may use.
export * from './activities';
export * from './bootstrap';
export * from './consistency';
export * from './exercises';
export * from './history';
export * from './plans';
export * from './plates';
export * from './records';
export * from './routines';
export * from './settings';
export * from './stats';
export * from './workout';
export { MUSCLE_GROUPS, type MuscleGroup } from '../library/types';
export type { ExerciseType, SetKind, WeightUnit } from '../domain/types';
export {
  groupFamily,
  MOVEMENT_FAMILIES,
  routineFamily,
  type MovementFamily,
} from '../domain/families';
