// Hands the exercises chosen in the picker modal back to the screen that opened it.
//
// The opener creates a request id, passes it to the picker as the `request` route param, and
// takes the result when it regains focus. The ids stay in memory only (nothing is persisted):
// they live from the picker's "Añadir" until the opener reads them a moment later. Keeping
// them out of the route params avoids long URLs and stale params on the opener's route.

const pending = new Map<string, number[]>();
let counter = 0;

/** A fresh id for one opener (e.g. one editor instance). */
export function newPickerRequest(): string {
  counter += 1;
  return `pick-${counter}`;
}

/** Called by the picker when the user confirms. */
export function deliverPickedExercises(request: string, exerciseIds: number[]): void {
  pending.set(request, exerciseIds);
}

/** Returns and forgets the ids delivered for `request`, or null when there are none. */
export function takePickedExercises(request: string): number[] | null {
  const ids = pending.get(request);
  pending.delete(request);
  return ids ?? null;
}
