/**
 * Set prefill: when an exercise is started its sets appear already filled, so a
 * set can be logged with a single tap.
 *
 * - With a previous session, all its sets are copied (kind and metrics kept,
 *   `completed` false). Drop sub-sets (kind `drop`, see types.ts) keep their kind
 *   but lose `parentSetId`: the old row ids mean nothing for new sets, the service
 *   layer re-links them to the new first set of the drop set.
 * - With a suggestion, every copied normal set takes the suggestion's non-null
 *   fields; this includes the first set of a drop set, which is a normal set.
 *   Warmup sets and drop sub-sets are left as they were.
 * - If the previous session has fewer normal sets than `targetSets`, copies of the
 *   last normal set (suggestion applied) are appended. Sets are never removed.
 * - Without a previous session, `targetSets` empty normal sets are returned (with
 *   the suggestion applied if given).
 */
import type { Suggestion } from './overload';
import type { LoggedSet, SessionLog } from './types';

const EMPTY_SET: LoggedSet = {
  kind: 'normal',
  parentSetId: null,
  weightKg: null,
  reps: null,
  durationS: null,
  distanceM: null,
  completed: false,
};

function applySuggestion(set: LoggedSet, suggestion: Suggestion | null): LoggedSet {
  if (!suggestion || set.kind !== 'normal') return set;
  return {
    ...set,
    weightKg: suggestion.weightKg ?? set.weightKg,
    reps: suggestion.reps ?? set.reps,
    durationS: suggestion.durationS ?? set.durationS,
  };
}

function copySet(set: LoggedSet, suggestion: Suggestion | null): LoggedSet {
  const fresh: LoggedSet = {
    ...set,
    parentSetId: set.kind === 'drop' ? null : set.parentSetId,
    completed: false,
  };
  return applySuggestion(fresh, suggestion);
}

export function prefillSets(
  last: SessionLog | null,
  suggestion: Suggestion | null,
  targetSets: number,
): LoggedSet[] {
  const sets = last ? last.sets.map((s) => copySet(s, suggestion)) : [];

  let normalCount = sets.filter((s) => s.kind === 'normal').length;
  const template =
    [...sets].reverse().find((s) => s.kind === 'normal') ?? applySuggestion(EMPTY_SET, suggestion);

  while (normalCount < targetSets) {
    sets.push({ ...template });
    normalCount++;
  }
  return sets;
}
