// Haptic feedback for the workout screen. Always paired with a visual change; failures are
// ignored (haptics can be off or missing on the device).
import * as Haptics from 'expo-haptics';
import { Vibration } from 'react-native';

/** A set was marked done: one light tick, fired with the optimistic update. */
export function tickHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** A value changed with −/+ or a choice was made in a sheet. */
export function selectionHaptic(): void {
  Haptics.selectionAsync().catch(() => undefined);
}

/**
 * The rest is over. Many Android phones have no usable haptic engine for notification
 * feedback, so Android also gets a short real vibration.
 */
export function restEndHaptic(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  if (process.env.EXPO_OS === 'android') Vibration.vibrate([0, 300, 200, 300]);
}
