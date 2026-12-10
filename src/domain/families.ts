// Movement families: each muscle group belongs to one, and each family takes the color of a
// competition plate (push red 25, pull blue 20, legs yellow 15, core green 10). Pure.

export const MOVEMENT_FAMILIES = ['push', 'pull', 'legs', 'core'] as const;
export type MovementFamily = (typeof MOVEMENT_FAMILIES)[number];

const GROUP_FAMILY: Readonly<Record<string, MovementFamily>> = {
  chest: 'push',
  shoulders: 'push',
  triceps: 'push',
  back: 'pull',
  biceps: 'pull',
  legs: 'legs',
  core: 'core',
  cardio: 'core',
};

/** Family of a muscle group key ('chest' -> 'push'); null for an unknown or missing group. */
export function groupFamily(group: string | null | undefined): MovementFamily | null {
  if (!group || !Object.hasOwn(GROUP_FAMILY, group)) return null;
  return GROUP_FAMILY[group];
}

/**
 * Family of a list of exercises (a routine or a workout), given their muscle groups in order:
 * the family most of them belong to. A tie goes to the tied family that appears first, which is
 * the first exercise's family whenever that one is in the tie. Unknown groups do not count;
 * null when nothing counts.
 */
export function routineFamily(
  groups: readonly (string | null | undefined)[],
): MovementFamily | null {
  const counts = new Map<MovementFamily, number>();
  const order: MovementFamily[] = [];
  for (const g of groups) {
    const f = groupFamily(g);
    if (!f) continue;
    if (!counts.has(f)) order.push(f);
    counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  let best: MovementFamily | null = null;
  for (const f of order) {
    if (best === null || (counts.get(f) ?? 0) > (counts.get(best) ?? 0)) best = f;
  }
  return best;
}
