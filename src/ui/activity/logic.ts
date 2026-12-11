// Pure helpers of the "Apuntar actividad" sheet: the sport list, its labels, the duration
// stepper and what the form saves. No React here, so it is unit tested.
import { cleanSportName, normalizeSportName, sameSport, SPORTS } from '../../domain/sports';
import {
  ACTIVITY_MAX_MINUTES,
  ACTIVITY_MIN_MINUTES,
  ACTIVITY_NOTE_MAX_LENGTH,
  ACTIVITY_STEP_MINUTES,
  CUSTOM_SPORT_MAX_LENGTH,
  type ActivityView,
  type SportRef,
} from '../../services/activities';
import { t, type StringKey } from '../strings';

/** Local midnight of a `YYYY-MM-DD` day. */
export function dayDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** A sport's name: the fixed sport's label, or the name the user wrote. */
export function sportLabel(ref: SportRef): string {
  if (ref.sport === 'custom') return ref.customName ?? '';
  return t(`sport.${ref.sport}` as StringKey);
}

/**
 * The sports offered in the grid: the fixed ones in their order, then the custom names already
 * used (most recent first, as `customNames` comes). `keep` (the activity being edited or the
 * planned sport) is added after the fixed ones when it is a custom name not in the list yet.
 */
export function sportChoices(customNames: readonly string[], keep?: SportRef | null): SportRef[] {
  const fixed: SportRef[] = SPORTS.map((sport) => ({ sport, customName: null }));
  const custom: SportRef[] = [];
  const seen = new Set<string>();
  const add = (name: string) => {
    const clean = cleanSportName(name);
    const key = normalizeSportName(clean);
    if (key === '' || seen.has(key)) return;
    seen.add(key);
    custom.push({ sport: 'custom', customName: clean });
  };
  if (keep?.sport === 'custom' && keep.customName) add(keep.customName);
  customNames.forEach(add);
  return [...fixed, ...custom];
}

/** Whole minutes within the allowed range (a typed value). */
export function clampDuration(minutes: number): number {
  if (!Number.isFinite(minutes)) return ACTIVITY_MIN_MINUTES;
  return Math.min(ACTIVITY_MAX_MINUTES, Math.max(ACTIVITY_MIN_MINUTES, Math.round(minutes)));
}

/**
 * One step of the duration stepper: to the next multiple of 5 up or down (a typed 37 goes to
 * 40 or 35), within the allowed range.
 */
export function stepDuration(minutes: number, direction: 1 | -1): number {
  const step = ACTIVITY_STEP_MINUTES;
  const next =
    direction > 0
      ? Math.floor(minutes / step) * step + step
      : Math.ceil(minutes / step) * step - step;
  return clampDuration(next);
}

/** The form's sport: one from the grid, or "Otra…" with the name being typed. */
export type SportChoice = { kind: 'sport'; ref: SportRef } | { kind: 'other'; name: string };

/**
 * The sport the form would save, or null when none is chosen or the typed name is unusable. A
 * typed name that is a fixed sport's name ("futbol") becomes that sport.
 */
export function chosenSport(choice: SportChoice | null): SportRef | null {
  if (!choice) return null;
  if (choice.kind === 'sport') return choice.ref;
  const name = cleanSportName(choice.name);
  if (name.length === 0 || name.length > CUSTOM_SPORT_MAX_LENGTH) return null;
  const key = normalizeSportName(name);
  const fixed = SPORTS.find(
    (sport) => normalizeSportName(sportLabel({ sport, customName: null })) === key,
  );
  return fixed ? { sport: fixed, customName: null } : { sport: 'custom', customName: name };
}

/**
 * Whether saving must first load the sport's last duration: the user has not set the duration
 * and no default was asked for this sport yet (e.g. a name typed in "Otra…" and Guardar tapped
 * with the field still open).
 */
export function needsDefault(
  durationTouched: boolean,
  defaultFor: SportRef | null,
  ref: SportRef,
): boolean {
  return !durationTouched && (defaultFor === null || !sameSport(defaultFor, ref));
}

/** Whether a grid chip is the chosen sport. */
export function isChosen(choice: SportChoice | null, ref: SportRef): boolean {
  return choice?.kind === 'sport' && sameSport(choice.ref, ref);
}

/** The note as saved: trimmed, empty -> null, cut to the maximum length. */
export function cleanNote(note: string): string | null {
  const text = note.trim().slice(0, ACTIVITY_NOTE_MAX_LENGTH).trim();
  return text.length === 0 ? null : text;
}

/** What the sheet opens with: an activity to edit, a sport to preselect, or nothing. */
export type ActivitySheetInitial = ActivityView | SportRef | undefined;

export function isActivityView(initial: ActivitySheetInitial): initial is ActivityView {
  return !!initial && 'id' in initial;
}

/** The form's starting sport for what the sheet opens with. */
export function initialChoice(initial: ActivitySheetInitial): SportChoice | null {
  if (!initial) return null;
  return { kind: 'sport', ref: { sport: initial.sport, customName: initial.customName } };
}
