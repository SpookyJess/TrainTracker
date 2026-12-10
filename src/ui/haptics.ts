// Haptic feedback (workout screen, record toast, segmented controls). Always paired with a
// visual change; failures are ignored (haptics can be off or missing on the device).
import * as Haptics from 'expo-haptics';

/** "Siguiente ejercicio": one light tick, fired with the optimistic update. */
export function tickHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** New record toast: one light tick, fired when the toast appears. */
export function recordHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** A segmented control moved to another option. */
export function selectionHaptic(): void {
  Haptics.selectionAsync().catch(() => undefined);
}
