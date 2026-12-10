// Haptic feedback for the workout screen. Always paired with a visual change; failures are
// ignored (haptics can be off or missing on the device).
import * as Haptics from 'expo-haptics';

/** "Siguiente ejercicio": one light tick, fired with the optimistic update. */
export function tickHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}
