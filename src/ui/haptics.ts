// Haptic feedback (workout screen, record toast, segmented controls). Always paired with a
// visual change; failures are ignored (haptics can be off or missing on the device).
import * as Haptics from 'expo-haptics';

/** "Siguiente ejercicio": one light tick, fired with the optimistic update. */
export function tickHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** New record toast: the success pattern, fired when the toast appears. */
export function recordHaptic(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

/** A segmented control moved to another option. */
export function selectionHaptic(): void {
  Haptics.selectionAsync().catch(() => undefined);
}

/** A dragged sheet released short of dismissing snaps home. */
export function snapHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** The workout was finished and saved. */
export function successHaptic(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
