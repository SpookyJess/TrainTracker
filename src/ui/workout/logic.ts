// Pure helpers for the workout-in-progress screen: display text, which exercise
// comes next and the optimistic copies of the view the screen shows before the
// database answers. No React here, so it is unit tested.
import { roundKg } from '../../domain/units';
import type {
  ExerciseType,
  PreviousSet,
  SetAdjustment,
  SetKind,
  SetValues,
  SetView,
  Suggestion,
  WeightUnit,
  WorkoutExerciseView,
  WorkoutView,
} from '../../services';
import { pickActiveSet } from '../../services/workout';
import { formatDecimal, metaText, weightNumber, weightText } from '../format';
import { sessionSetsText } from '../stats/logic';
import { equipmentLabel, muscleGroupLabel, t } from '../strings';

/** "m:ss", or "h:mm:ss" from one hour. Negative values count as 0. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Whole seconds elapsed since `startedAt` (ISO). */
export function elapsedSeconds(startedAt: string, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - Date.parse(startedAt)) / 1000));
}

/** A weight for the set rows in `unit` ("62,5"; "135" in lb), or "–" when there is none yet. */
export function formatWeight(kg: number | null, unit: WeightUnit): string {
  return kg === null ? '–' : weightNumber(kg, unit);
}

/** Reps ("8") or "–". */
export function formatReps(reps: number | null): string {
  return reps === null ? '–' : String(reps);
}

/** Duration of a set: seconds for timed exercises ("45 s"), minutes for cardio ("20 min"). */
export function formatDuration(durationS: number | null, type: ExerciseType): string {
  if (durationS === null) return '–';
  if (type === 'cardio') return t('workout.minutes', { n: formatDecimal(durationS / 60) });
  return t('workout.seconds', { n: durationS });
}

/** The "Anterior" column: "60 × 12", "12", "45 s", "20 min" or "–"; weights in `unit`. */
export function previousLabel(
  prev: PreviousSet | null,
  type: ExerciseType,
  unit: WeightUnit,
): string {
  if (!prev) return '–';
  if (type === 'time' || type === 'cardio') return formatDuration(prev.durationS, type);
  if (prev.reps === null && prev.weightKg === null) return '–';
  if (type === 'bodyweight' && !prev.weightKg) return formatReps(prev.reps);
  return `${formatWeight(prev.weightKg, unit)} × ${formatReps(prev.reps)}`;
}

/**
 * Labels of the "Serie" column, in order: warmups "C", drops "D", and the other sets numbered
 * 1, 2, 3... (warmups and drops do not take a number).
 */
export function setLabels(sets: Pick<SetView, 'kind'>[]): string[] {
  let n = 0;
  return sets.map((s) => {
    if (s.kind === 'warmup') return t('workout.warmupShort');
    if (s.kind === 'drop') return t('workout.dropShort');
    n += 1;
    return String(n);
  });
}

/** What a notebook row shows on its left: "Serie 1", "Calent." or "Drop". */
export function setRowName(label: string, kind: SetKind): string {
  if (kind === 'warmup') return t('workout.warmupRow');
  if (kind === 'drop') return t('workout.dropRow');
  return t('workout.setNumber', { n: label });
}

/**
 * A set as written in the notebook: "82,5 kg × 8", "+10 kg × 8" or "12 reps" (bodyweight),
 * "45 s" or "20 min". Missing values read "–".
 */
export function setValueText(
  set: Pick<SetView, 'weightKg' | 'reps' | 'durationS'>,
  type: ExerciseType,
  unit: WeightUnit,
): string {
  if (type === 'time' || type === 'cardio') return formatDuration(set.durationS, type);
  const reps = formatReps(set.reps);
  if (type === 'bodyweight') {
    return set.weightKg
      ? `+${weightText(set.weightKg, unit)} × ${reps}`
      : t('unit.reps', { n: reps });
  }
  return `${set.weightKg === null ? '–' : weightText(set.weightKg, unit)} × ${reps}`;
}

/** Target as text: "8–12", "30 s" or null. */
function targetText(ex: WorkoutExerciseView): string | null {
  if (ex.type === 'time' && ex.targets.durationS !== null) {
    return t('workout.seconds', { n: ex.targets.durationS });
  }
  if (ex.targets.repMin !== null && ex.targets.repMax !== null) {
    return ex.targets.repMin === ex.targets.repMax
      ? String(ex.targets.repMin)
      : `${ex.targets.repMin}–${ex.targets.repMax}`;
  }
  return null;
}

/** Subtitle of the current exercise: "Barra, pecho, objetivo 8–12". */
export function exerciseSubtitle(ex: WorkoutExerciseView): string {
  const target = targetText(ex);
  return metaText([
    equipmentLabel(ex.equipment),
    muscleGroupLabel(ex.muscleGroup),
    target ? t('workout.target', { target }) : null,
  ]);
}

/**
 * What the last session did, from each set's "Anterior": "La última vez, 80 kg × 8, 8 y 7".
 * Warmups are left out; null when there is nothing to show.
 */
export function lastTimeText(ex: WorkoutExerciseView, unit: WeightUnit): string | null {
  const previous = ex.sets
    .map((s) => s.previous)
    .filter((p): p is PreviousSet => p !== null && p.kind !== 'warmup' && hasValue(p));
  if (previous.length === 0) return null;
  return t('workout.lastTime', { sets: sessionSetsText(ex.type, previous, unit) });
}

function hasValue(p: PreviousSet): boolean {
  return p.weightKg !== null || p.reps !== null || p.durationS !== null || p.distanceM !== null;
}

/** Subtitle of a "Siguiente" row: "3 × 8–12, peso corporal", "3 × 10–15, superserie". */
export function nextSubtitle(ex: WorkoutExerciseView): string {
  const target = targetText(ex);
  const n = ex.sets.length;
  const sets = target
    ? `${n} × ${target}`
    : n === 1
      ? t('editor.setsOne')
      : t('workout.setsCount', { n });
  const done = ex.sets.filter((s) => s.completed).length;
  const extra =
    ex.supersetGroup !== null
      ? t('workout.superset')
      : (equipmentLabel(ex.equipment) ?? muscleGroupLabel(ex.muscleGroup));
  const parts = [sets, extra];
  if (done > 0) parts.push(t('workout.doneCount', { done, total: ex.sets.length }));
  return metaText(parts);
}

export type SuggestionDirection = 'up' | 'down' | 'same';

/** The suggestion chip: "Sugerencia: sube a 62,5 kg × 8", with the arrow to draw. */
export function suggestionText(
  s: Suggestion,
  type: ExerciseType,
  unit: WeightUnit,
): { text: string; direction: SuggestionDirection } {
  const direction: SuggestionDirection =
    s.reason === 'deload' ? 'down' : s.reason === 'repeat' ? 'same' : 'up';
  let what: string;
  if (type === 'time' || type === 'cardio') {
    what = formatDuration(s.durationS, type);
  } else if (s.weightKg !== null && s.weightKg > 0) {
    what = t('workout.weightTimesReps', {
      weight: weightText(s.weightKg, unit),
      reps: formatReps(s.reps),
    });
  } else {
    what = t('workout.repsOnly', { reps: formatReps(s.reps) });
  }
  const key =
    direction === 'up'
      ? 'workout.suggestUp'
      : direction === 'down'
        ? 'workout.suggestDown'
        : 'workout.suggestSame';
  return { text: t(key, { what }), direction };
}

/** The exercise shown in the card: the chosen one if it still exists, else the active one. */
export function currentExerciseId(view: WorkoutView, chosen: number | null): number | null {
  if (chosen !== null && view.exercises.some((e) => e.workoutExerciseId === chosen)) return chosen;
  if (view.active) return view.active.workoutExerciseId;
  const last = view.exercises[view.exercises.length - 1];
  return last ? last.workoutExerciseId : null;
}

/** First set of the exercise still to do, or null when all are done. */
export function firstPendingSet(ex: WorkoutExerciseView): SetView | null {
  return ex.sets.find((s) => !s.completed) ?? null;
}

const hasPending = (ex: WorkoutExerciseView) => ex.sets.some((s) => !s.completed);

/**
 * The row the steppers edit: the one the user tapped if it is still there, else the first set
 * still to do, else (a reopened, finished exercise) the first set. Null with no sets.
 */
export function editingSetId(ex: WorkoutExerciseView, selected: number | null): number | null {
  if (selected !== null && ex.sets.some((s) => s.id === selected)) return selected;
  return (firstPendingSet(ex) ?? ex.sets[0])?.id ?? null;
}

/**
 * True when no other exercise has sets left: the card's button then reads "Terminar entreno"
 * instead of "Siguiente ejercicio".
 */
export function isLastPending(exercises: WorkoutExerciseView[], weId: number): boolean {
  return !exercises.some((e) => e.workoutExerciseId !== weId && hasPending(e));
}

/**
 * What the Terminar dialog shows. Counts are as if the current exercise were already done
 * (confirming completes it). Discarding is offered while no other exercise has a completed
 * set, so a workout opened by mistake can still be thrown away.
 */
export function finishSummary(
  view: WorkoutView,
  currentId: number | null,
): { done: number; total: number; canDiscard: boolean } {
  const current = view.exercises.find((e) => e.workoutExerciseId === currentId);
  const pending = current ? current.sets.filter((s) => !s.completed).length : 0;
  const canDiscard = !view.exercises.some(
    (e) => e.workoutExerciseId !== currentId && e.sets.some((s) => s.completed),
  );
  return { done: view.completedSets + pending, total: view.totalSets, canDiscard };
}

/**
 * Which exercise to show after "Siguiente ejercicio" on `weId` (`exercises` already include
 * its sets marked done):
 * - in a superset, the next member per the superset order while the block has sets left;
 * - otherwise the next exercise with sets left after it (wrapping round to earlier skipped
 *   ones);
 * - when everything is done, the same exercise.
 */
export function exerciseAfterNext(exercises: WorkoutExerciseView[], weId: number): number {
  const index = exercises.findIndex((e) => e.workoutExerciseId === weId);
  if (index < 0) return pickActiveSet(exercises)?.workoutExerciseId ?? weId;
  const ex = exercises[index];
  const inBlock = (e: WorkoutExerciseView) =>
    ex.supersetGroup !== null
      ? e.supersetGroup === ex.supersetGroup
      : e.workoutExerciseId === ex.workoutExerciseId;
  const block = exercises.filter(inBlock);
  const inside = pickActiveSet(block);
  if (inside) return inside.workoutExerciseId;
  // Rotate so the exercises after this block come first, then the earlier ones.
  const lastOfBlock = Math.max(...block.map((e) => exercises.indexOf(e)));
  const rotated = [...exercises.slice(lastOfBlock + 1), ...exercises.slice(0, lastOfBlock + 1)];
  const next = pickActiveSet(rotated.filter((e) => !inBlock(e) || hasPending(e)));
  return next?.workoutExerciseId ?? weId;
}

function withSets(
  view: WorkoutView,
  match: (ex: WorkoutExerciseView, s: SetView) => boolean,
  change: (s: SetView) => SetView,
): WorkoutView {
  const exercises = view.exercises.map((ex) =>
    ex.sets.some((s) => match(ex, s))
      ? { ...ex, sets: ex.sets.map((s) => (match(ex, s) ? change(s) : s)) }
      : ex,
  );
  return {
    ...view,
    exercises,
    completedSets: exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.completed).length, 0),
    active: pickActiveSet(exercises),
  };
}

/** Optimistic copy of the view after "Siguiente ejercicio": every set of `weId` done. */
export function withExerciseCompleted(
  view: WorkoutView,
  weId: number,
  nowIso: string,
): WorkoutView {
  return withSets(
    view,
    (ex) => ex.workoutExerciseId === weId,
    (s) => (s.completed ? s : { ...s, completed: true, completedAt: nowIso }),
  );
}

const bump = (value: number | null, delta: number | undefined, round: (n: number) => number) =>
  delta === undefined ? value : Math.max(0, round((value ?? 0) + delta));

/** Optimistic copy of the view after a −/+ (same rules as the adjustSet service). */
export function withSetAdjusted(
  view: WorkoutView,
  setId: number,
  delta: SetAdjustment,
): WorkoutView {
  return withSets(
    view,
    (_, s) => s.id === setId,
    (s) => ({
      ...s,
      weightKg: bump(s.weightKg, delta.weightDeltaKg, roundKg),
      reps: bump(s.reps, delta.repsDelta, Math.round),
      durationS: bump(s.durationS, delta.durationDeltaS, Math.round),
    }),
  );
}

const typed = (value: number | null, next: number | undefined, round: (n: number) => number) =>
  next === undefined || !Number.isFinite(next) ? value : Math.max(0, round(next));

/** Optimistic copy of the view after typing a value (same rules as the setSetValues service). */
export function withSetValues(view: WorkoutView, setId: number, values: SetValues): WorkoutView {
  return withSets(
    view,
    (_, s) => s.id === setId,
    (s) => ({
      ...s,
      weightKg: typed(s.weightKg, values.weightKg, roundKg),
      reps: typed(s.reps, values.reps, Math.round),
      durationS: typed(s.durationS, values.durationS, Math.round),
    }),
  );
}
