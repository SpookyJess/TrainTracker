// Motion tokens. Every animation in the app takes its curve and duration from here, so the
// whole app moves with one voice. Values follow the expo-animation / animate-expo tables:
// strong ease-out for UI, the iOS sheet curve for sheets, never ease-in.
import {
  cubicBezier,
  Easing,
  FadeIn,
  FadeOut,
  Keyframe,
  ReduceMotion,
} from 'react-native-reanimated';

/** Strong ease-out: enters, exits and state changes. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
/** The same curve for Reanimated CSS transitions. */
export const CSS_EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
/** iOS sheet curve: the option sheet opening. */
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

export const duration = {
  /** Press feedback: scale and background. Pressed tens of times per workout. */
  press: 120,
  /** Small state changes: the active set, a check, a progress segment. */
  state: 150,
  /** Content swaps and toasts entering. */
  enter: 200,
} as const;

/** Scale of anything pressed. Never lower: it must stay near-imperceptible. */
export const PRESS_SCALE = 0.97;

/** A sheet released by the finger: settles with the gesture's velocity. */
export const SHEET_SPRING = { duration: 300, dampingRatio: 0.8 } as const;

/**
 * A mark that appears because of the user's action (a set or exercise checked): grows from
 * 0.9 with a fade, 150 ms. Under reduce motion the system setting skips it.
 */
export const MARK_ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.9 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE_OUT },
})
  .duration(duration.state)
  .reduceMotion(ReduceMotion.System);

/**
 * The next exercise's card after "Siguiente": slides in 12 px from the right with a fade,
 * 200 ms, so moving forward reads as forward.
 */
export const CARD_ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ translateX: 12 }] },
  100: { opacity: 1, transform: [{ translateX: 0 }], easing: EASE_OUT },
}).duration(duration.enter);

/** CARD_ENTER under reduce motion: the fade only. */
export const CARD_ENTER_REDUCED = FadeIn.duration(duration.enter);

/**
 * A card leaving because of the user's action ("Hoy no" on "Hoy toca"): fades out, 150 ms.
 * Under reduce motion the system setting skips it.
 */
export const CARD_EXIT = FadeOut.duration(duration.state)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);
