/**
 * Progressive overload: suggest the next target for an exercise from its history.
 *
 * Rules (reused in the README):
 *
 * - Only completed sets of kind "normal" count (the first set of a drop set is a
 *   normal set, see types.ts). Warmups, drop sub-sets and sets that were not
 *   completed are ignored. So are sets with no value for the exercise's
 *   metric (reps for weight + reps and bodyweight, a duration above 0 for timed
 *   exercises) and weight + reps sets with no valid weight. A session left with
 *   no counted sets is skipped as if it never happened. With nothing left, there
 *   is no suggestion.
 * - The reference weight is the heaviest normal set of the last session.
 * - A streak counts consecutive sessions, going back from the last one, done at
 *   the reference weight. A session at any other weight ends the streak.
 * - A session "hits the top" when every normal set reaches at least the top of
 *   the rep range (repMax). A session "fails" when any normal set is below the
 *   bottom of the range (repMin).
 *
 * Weight + reps exercises, checked in this order (the first match wins):
 *   1. Deload: 3 failed sessions in a row at the same weight. Drop to 90% of the
 *      weight, rounded to the nearest plate step (never below 0), at repMin reps.
 *   2. Increase weight: 2 sessions in a row at the same weight that hit the top.
 *      Add one plate step, at repMin reps.
 *   3. Increase reps: every set of the last session is inside the rep range.
 *      Aim for the lowest rep count of that session plus one, capped at repMax.
 *      If that is no higher than the lowest rep count (it is already at repMax),
 *      repeat instead.
 *   4. Repeat: same weight, aiming for the lowest rep count of the last session.
 *
 * Bodyweight exercises: the weight is extra ballast (0 when there is none).
 *   - With ballast, they follow the weight + reps rules.
 *   - Without ballast, 2 sessions in a row that hit the top add one rep to the
 *     lowest rep count, with no repMax cap. A deload has no weight to drop, so it
 *     becomes a repeat. Increase reps and repeat work as above.
 *
 * Timed exercises: the target is the longest set of the last session. If every
 * set of the last 2 sessions lasted at least that long, add 5 seconds;
 * otherwise repeat it.
 *
 * Cardio: no suggestion.
 */
import { workingSets } from './stats';
import type { ExerciseType, LoggedSet, RepTarget, SessionLog } from './types';
import { stepWeight } from './units';

export type SuggestionReason =
  'increase_weight' | 'increase_reps' | 'increase_time' | 'repeat' | 'deload';

/** Fields that do not apply to the exercise type are null. */
export interface Suggestion {
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  reason: SuggestionReason;
}

export const OVERLOAD_CONFIG = {
  sessionsToIncrease: 2,
  sessionsToDeload: 3,
  deloadFactor: 0.9,
  timeStepS: 5,
} as const;

function usable(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

/** True when the set has a usable value for the exercise type's metric. */
function hasMetric(type: ExerciseType, s: LoggedSet): boolean {
  switch (type) {
    case 'weight_reps':
      return usable(s.reps) && usable(s.weightKg);
    case 'bodyweight':
      // null ballast means none (0); any other ballast must be usable
      return usable(s.reps) && (s.weightKg === null || usable(s.weightKg));
    case 'time':
      return usable(s.durationS) && s.durationS > 0;
    case 'cardio':
      return false;
  }
}

/** Completed normal sets (no warmups, no drop sub-sets) that carry the type's metric. */
function countedSets(type: ExerciseType, log: SessionLog): LoggedSet[] {
  return workingSets(log.sets).filter((s) => s.kind === 'normal' && hasMetric(type, s));
}

const weightOf = (s: LoggedSet): number => s.weightKg ?? 0;
const repsOf = (s: LoggedSet): number => s.reps ?? 0;
const durationOf = (s: LoggedSet): number => s.durationS ?? 0;

function heaviest(sets: LoggedSet[]): number {
  return Math.max(...sets.map(weightOf));
}

function fewestReps(sets: LoggedSet[]): number {
  return Math.min(...sets.map(repsOf));
}

/** Consecutive sessions, newest first, at `weightKg` that satisfy `test`. */
function streak(
  sessions: LoggedSet[][],
  weightKg: number,
  test: (sets: LoggedSet[]) => boolean,
): number {
  let count = 0;
  for (let i = sessions.length - 1; i >= 0; i--) {
    const sets = sessions[i];
    if (heaviest(sets) !== weightKg || !test(sets)) break;
    count++;
  }
  return count;
}

/** 90% of the weight, rounded to the nearest multiple of the step, never below 0. */
function deloadWeight(weightKg: number, stepKg: number): number {
  const reduced = weightKg * OVERLOAD_CONFIG.deloadFactor;
  const rounded = stepKg > 0 ? Math.round(reduced / stepKg) * stepKg : reduced;
  return Math.max(0, Math.round(rounded * 100) / 100);
}

function lift(weightKg: number, reps: number, reason: SuggestionReason): Suggestion {
  return { weightKg, reps, durationS: null, reason };
}

function suggestReps(
  type: 'weight_reps' | 'bodyweight',
  sessions: LoggedSet[][],
  target: RepTarget,
  stepKg: number,
): Suggestion {
  const last = sessions[sessions.length - 1];
  const weightKg = heaviest(last);
  const minReps = fewestReps(last);
  const noBallast = type === 'bodyweight' && weightKg === 0;

  const hitsTop = (sets: LoggedSet[]): boolean => sets.every((s) => repsOf(s) >= target.repMax);
  const fails = (sets: LoggedSet[]): boolean => sets.some((s) => repsOf(s) < target.repMin);

  // 1. deload (with no ballast there is nothing to drop: fall through to repeat)
  if (streak(sessions, weightKg, fails) >= OVERLOAD_CONFIG.sessionsToDeload) {
    return noBallast
      ? lift(0, minReps, 'repeat')
      : lift(deloadWeight(weightKg, stepKg), target.repMin, 'deload');
  }

  // 2. increase weight (bodyweight without ballast: add a rep, no cap)
  if (streak(sessions, weightKg, hitsTop) >= OVERLOAD_CONFIG.sessionsToIncrease) {
    return noBallast
      ? lift(0, minReps + 1, 'increase_reps')
      : lift(stepWeight(weightKg, stepKg, 1), target.repMin, 'increase_weight');
  }

  // 3. increase reps, capped at repMax
  const inRange = last.every((s) => repsOf(s) >= target.repMin && repsOf(s) <= target.repMax);
  const nextReps = Math.min(minReps + 1, target.repMax);
  if (inRange && nextReps > minReps) {
    return lift(weightKg, nextReps, 'increase_reps');
  }

  // 4. repeat
  return lift(weightKg, minReps, 'repeat');
}

function suggestTime(sessions: LoggedSet[][]): Suggestion {
  const last = sessions[sessions.length - 1];
  const target = Math.max(...last.map(durationOf));
  const recent = sessions.slice(-OVERLOAD_CONFIG.sessionsToIncrease);
  const reached =
    recent.length === OVERLOAD_CONFIG.sessionsToIncrease &&
    recent.every((sets) => sets.every((s) => durationOf(s) >= target));

  return reached
    ? {
        weightKg: null,
        reps: null,
        durationS: target + OVERLOAD_CONFIG.timeStepS,
        reason: 'increase_time',
      }
    : { weightKg: null, reps: null, durationS: target, reason: 'repeat' };
}

/**
 * Suggest the next target for an exercise.
 * `history` is ordered from the oldest session to the newest.
 * Returns null for cardio and when there are no usable sets.
 */
export function suggestNext(
  type: ExerciseType,
  history: SessionLog[],
  target: RepTarget,
  stepKg: number,
): Suggestion | null {
  if (type === 'cardio') return null;

  const sessions = history.map((log) => countedSets(type, log)).filter((sets) => sets.length > 0);
  if (sessions.length === 0) return null;

  return type === 'time' ? suggestTime(sessions) : suggestReps(type, sessions, target, stepKg);
}
