import { estimate1RM } from './calc';
import type { ExerciseType, LoggedSet, SessionLog } from './types';

/** True when the set has at least one logged value (an all-null set means nothing was logged). */
export function hasAnyValue(s: LoggedSet): boolean {
  return s.weightKg !== null || s.reps !== null || s.durationS !== null || s.distanceM !== null;
}

/** Completed, non-warmup sets (drop sets and their sub-sets included). */
export function workingSets(sets: LoggedSet[]): LoggedSet[] {
  return sets.filter((s) => s.completed && s.kind !== 'warmup');
}

export interface SessionPoint {
  date: string;
  value: number;
}

export interface ExerciseStats {
  maxWeightKg: number | null; // weight_reps; bodyweight = max ballast
  best1RMKg: number | null; // weight_reps only
  maxReps: number | null; // weight_reps and bodyweight
  bestDurationS: number | null; // time
  longestDistanceM: number | null; // cardio
  bestPaceSPerKm: number | null; // cardio, lower is better
  series: SessionPoint[]; // per session: 1RM / max reps / duration / distance
  volumeKg: number | null; // sum of weight x reps over working sets, weight_reps only
}

function positive(value: number | null): number | null {
  return value !== null && value > 0 ? value : null;
}

function maxOf(values: number[]): number | null {
  return values.length === 0 ? null : Math.max(...values);
}

function minOf(values: number[]): number | null {
  return values.length === 0 ? null : Math.min(...values);
}

/** A set that is not a drop sub-set (see the drop-set convention in types.ts). */
function isMainSet(s: LoggedSet): boolean {
  return s.kind !== 'drop' && s.parentSetId === null;
}

/** Primary metric of a set for the given type, or null when not valid. */
function primaryMetric(type: ExerciseType, s: LoggedSet): number | null {
  switch (type) {
    case 'weight_reps': {
      if (!isMainSet(s) || s.weightKg === null || s.reps === null) return null;
      return positive(estimate1RM(s.weightKg, s.reps));
    }
    case 'bodyweight':
      return isMainSet(s) ? positive(s.reps) : null;
    case 'time':
      return positive(s.durationS);
    case 'cardio':
      return positive(s.distanceM);
  }
}

function paceSPerKm(s: LoggedSet): number | null {
  if (s.durationS === null || s.distanceM === null) return null;
  if (s.durationS <= 0 || s.distanceM <= 0) return null;
  return s.durationS / (s.distanceM / 1000);
}

function dateKey(date: string): number {
  const t = Date.parse(date);
  return Number.isNaN(t) ? 0 : t;
}

export function exerciseStats(type: ExerciseType, history: SessionLog[]): ExerciseStats {
  const sessions = [...history].sort((a, b) => dateKey(a.date) - dateKey(b.date));

  const series: SessionPoint[] = [];
  const all: LoggedSet[] = [];
  for (const log of sessions) {
    const sets = workingSets(log.sets);
    all.push(...sets);
    const value = maxOf(
      sets.map((s) => primaryMetric(type, s)).filter((v): v is number => v !== null),
    );
    if (value !== null) series.push({ date: log.date, value });
  }

  const main = all.filter(isMainSet);
  const numbers = (values: (number | null)[]): number[] =>
    values.filter((v): v is number => v !== null);

  const isWeightReps = type === 'weight_reps';
  const hasReps = isWeightReps || type === 'bodyweight';

  let volumeKg: number | null = null;
  if (isWeightReps) {
    const parts = all
      .filter((s) => s.weightKg !== null && s.reps !== null && s.weightKg > 0 && s.reps > 0)
      .map((s) => (s.weightKg as number) * (s.reps as number));
    volumeKg = parts.length === 0 ? null : parts.reduce((a, b) => a + b, 0);
  }

  return {
    maxWeightKg:
      isWeightReps || type === 'bodyweight'
        ? maxOf(numbers(main.map((s) => positive(s.weightKg))))
        : null,
    best1RMKg: isWeightReps ? maxOf(numbers(all.map((s) => primaryMetric(type, s)))) : null,
    maxReps: hasReps ? maxOf(numbers(main.map((s) => positive(s.reps)))) : null,
    bestDurationS: type === 'time' ? maxOf(numbers(all.map((s) => positive(s.durationS)))) : null,
    longestDistanceM:
      type === 'cardio' ? maxOf(numbers(all.map((s) => positive(s.distanceM)))) : null,
    bestPaceSPerKm: type === 'cardio' ? minOf(numbers(all.map(paceSPerKm))) : null,
    series,
    volumeKg,
  };
}

/** True when the candidate beats the best previous value of the type's primary metric. */
export function isPersonalRecord(
  type: ExerciseType,
  history: SessionLog[],
  candidate: LoggedSet,
): boolean {
  if (!candidate.completed || candidate.kind === 'warmup') return false;
  const value = primaryMetric(type, candidate);
  if (value === null) return false;

  const previous = history.flatMap((log) =>
    workingSets(log.sets)
      .map((s) => primaryMetric(type, s))
      .filter((v): v is number => v !== null),
  );
  const best = maxOf(previous);
  return best === null || value > best;
}
