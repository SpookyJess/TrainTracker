import { getExercise } from '../db/exerciseRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import { getExerciseHistory } from '../db/workoutRepo';
import { bestSet } from '../domain/records';
import { exerciseStats, hasAnyValue, workingSets, type SessionPoint } from '../domain/stats';
import type { ExerciseType, LoggedSet, SessionLog, SetKind } from '../domain/types';
import { toRecordBest, type RecordBest } from './records';

export type { SessionPoint };

/** One working set of a past session (weights in kg); the UI formats e.g. "62,5 × 8 · 8 · 7". */
export interface StatsSet {
  kind: SetKind;
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
}

export interface StatsSession {
  workoutId: number;
  /** `started_at` (ISO). */
  date: string;
  /** Working sets (completed, not warmup) in order; drop sub-sets keep kind 'drop'. */
  sets: StatsSet[];
}

/** Per-session values, oldest to newest; sessions without a value are left out. */
export interface StatsSeries {
  /** The type's primary metric (exerciseStats): 1RM, max reps, longest duration or distance. */
  primary: SessionPoint[];
  /** weight_reps only (empty otherwise): best estimated 1RM (same as `primary`). */
  oneRm: SessionPoint[];
  /** weight_reps only: heaviest main working set, kg. */
  maxWeight: SessionPoint[];
  /** weight_reps only: sum of weight × reps over the working sets (drops included), kg. */
  volume: SessionPoint[];
}

export interface ExerciseStatsView {
  exerciseId: number;
  type: ExerciseType;
  series: StatsSeries;
  /** Last session's primary metric minus the first one within the last 8 weeks; null with < 2. */
  change8w: number | null;
  cards: {
    /** Heaviest weight (weight_reps) or ballast (bodyweight); null otherwise or with no data. */
    maxWeightKg: number | null;
    /** The record set (same rules as the records list). */
    bestSet: RecordBest | null;
    /**
     * Volume of the newest session with working sets (the first of `lastSessions`); null when
     * that session has no volume, or for other types.
     */
    lastVolumeKg: number | null;
  };
  /** The 5 most recent sessions with at least one working set, newest first. */
  lastSessions: StatsSession[];
}

export const LAST_SESSIONS = 5;
const EIGHT_WEEKS_MS = 8 * 7 * 24 * 60 * 60 * 1000;

const defaultNow = (): string => new Date().toISOString();

function isMainSet(s: LoggedSet): boolean {
  return s.kind !== 'drop' && s.parentSetId === null;
}

function sessionMaxWeight(log: SessionLog): number | null {
  const weights = workingSets(log.sets)
    .filter(isMainSet)
    .map((s) => s.weightKg)
    .filter((w): w is number => w !== null && w > 0);
  return weights.length === 0 ? null : Math.max(...weights);
}

function sessionVolume(log: SessionLog): number | null {
  const parts = workingSets(log.sets)
    .filter((s) => s.weightKg !== null && s.reps !== null && s.weightKg > 0 && s.reps > 0)
    .map((s) => (s.weightKg as number) * (s.reps as number));
  return parts.length === 0 ? null : parts.reduce((a, b) => a + b, 0);
}

function pointsOf(history: SessionLog[], value: (log: SessionLog) => number | null) {
  const points: SessionPoint[] = [];
  for (const log of history) {
    const v = value(log);
    if (v !== null) points.push({ date: log.date, value: v });
  }
  return points;
}

function change8w(primary: SessionPoint[], nowIso: string): number | null {
  const from = Date.parse(nowIso) - EIGHT_WEEKS_MS;
  const window = primary.filter((p) => Date.parse(p.date) >= from);
  if (window.length < 2) return null;
  return window[window.length - 1].value - window[0].value;
}

/**
 * Everything the exercise statistics screen draws, from all finished sessions of the exercise
 * (read fresh each time, so edits to past sessions show at once). Throws if the exercise does
 * not exist. `now` sets the end of the 8-week window.
 */
export async function getExerciseStatsView(
  db: SqlDatabase,
  exerciseId: number,
  now: () => string = defaultNow,
): Promise<ExerciseStatsView> {
  const exercise = await getExercise(db, exerciseId);
  if (!exercise) throw new Error(`Exercise ${exerciseId} not found`);
  const type = exercise.type;
  // Oldest to newest; completed sets with no values at all are dropped (nothing was logged).
  const history = (await getExerciseHistory(db, exerciseId, null)).map((h) => ({
    ...h,
    sets: h.sets.filter(hasAnyValue),
  }));
  const stats = exerciseStats(type, history);
  const isWeightReps = type === 'weight_reps';
  const volume = isWeightReps ? pointsOf(history, sessionVolume) : [];
  const record = bestSet(
    type,
    history.flatMap((h) => h.sets),
  );

  const lastSessions: StatsSession[] = [];
  for (let i = history.length - 1; i >= 0 && lastSessions.length < LAST_SESSIONS; i--) {
    const sets = workingSets(history[i].sets);
    if (sets.length === 0) continue;
    lastSessions.push({
      workoutId: history[i].workoutId,
      date: history[i].date,
      sets: sets.map((s) => ({
        kind: s.kind,
        weightKg: s.weightKg,
        reps: s.reps,
        durationS: s.durationS,
        distanceM: s.distanceM,
      })),
    });
  }

  return {
    exerciseId,
    type,
    series: {
      primary: stats.series,
      oneRm: isWeightReps ? stats.series : [],
      maxWeight: isWeightReps ? pointsOf(history, sessionMaxWeight) : [],
      volume,
    },
    change8w: change8w(stats.series, now()),
    cards: {
      maxWeightKg: stats.maxWeightKg,
      bestSet: record ? toRecordBest(type, record) : null,
      lastVolumeKg:
        isWeightReps && lastSessions.length > 0
          ? sessionVolume(history.find((h) => h.workoutId === lastSessions[0].workoutId)!)
          : null,
    },
    lastSessions,
  };
}
