import { useSegments } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  Keyframe,
  ReduceMotion,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EASE_OUT } from '../motion';
import { useTheme } from '../theme';
import { TAB_BAR_HEIGHT } from './TabBar';
import { Text } from './Text';

/** How long a toast stays on screen, fade-out included. */
export const TOAST_MS = 3000;
const ENTER_MS = 200;
/** It leaves the way it came, a little quicker. */
const EXIT_MS = 160;

// Layout-animation builders live at module scope.
const TOAST_ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 8 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE_OUT },
}).duration(ENTER_MS);
const TOAST_EXIT = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }] },
  100: { opacity: 0, transform: [{ translateY: 8 }], easing: EASE_OUT },
}).duration(EXIT_MS);
const TOAST_ENTER_REDUCED = FadeIn.duration(ENTER_MS);
const TOAST_EXIT_REDUCED = FadeOut.duration(EXIT_MS);
/**
 * The record disc grows in from 0.9 just behind the block (no overshoot: nothing was flung).
 * Skipped with reduce motion on.
 */
const DISC_ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.9 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE_OUT },
})
  .duration(250)
  .delay(60)
  .reduceMotion(ReduceMotion.System);

interface ToastState {
  id: number;
  message: string;
}

// One toast at a time, app-wide. A module store (not React state) so any screen can show one
// and it survives navigation: the record found on Terminar shows on Inicio.
let current: ToastState | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

/** Shows `message` for 3 s over every screen, replacing any toast already showing. */
export function showToast(message: string): void {
  current = { id: nextId++, message };
  emit();
}

function dismissToast(id: number) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => current;

/**
 * Renders the current toast. Mount it once, above the navigator (app/_layout.tsx). It never
 * takes touches (pointerEvents none) and has no buttons: it closes itself.
 */
export function ToastHost() {
  const toast = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  // Over a tab screen (Inicio after Terminar) it sits above the tab bar.
  const overTabs = useSegments()[0] === '(tabs)';
  if (!toast) return null;
  return <ToastView key={toast.id} id={toast.id} message={toast.message} overTabs={overTabs} />;
}

/**
 * A short, non-blocking notice on an iron block, led by the yellow record disc (the toast only
 * announces records). Rises 8 px with a 200 ms fade while the disc grows in; after 3 s it
 * sinks back out the same way, quicker (fades only with reduce motion on). Announced to screen
 * readers.
 */
function ToastView({ id, message, overTabs }: { id: number; message: string; overTabs: boolean }) {
  const { colors, radius, font, space } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
    // Unmounting plays the exit; the whole stay, exit included, is TOAST_MS.
    const hide = setTimeout(() => dismissToast(id), TOAST_MS - EXIT_MS);
    return () => clearTimeout(hide);
  }, [id, message]);

  return (
    <Animated.View
      pointerEvents="none"
      entering={reduced ? TOAST_ENTER_REDUCED : TOAST_ENTER}
      exiting={reduced ? TOAST_EXIT_REDUCED : TOAST_EXIT}
      style={{
        position: 'absolute',
        left: space.lg,
        right: space.lg,
        // Tab screens: above the tab bar. Elsewhere (the workout screen, which has no fixed
        // bottom button: its buttons scroll with the content) just above the bottom inset.
        bottom: insets.bottom + (overTabs ? TAB_BAR_HEIGHT : 0) + space.lg,
        alignItems: 'center',
      }}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          maxWidth: '100%',
          paddingVertical: space.md,
          paddingLeft: space.md,
          paddingRight: space.lg,
          borderRadius: radius.button,
          borderCurve: 'continuous',
          backgroundColor: colors.action,
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.18)',
        }}
      >
        <Animated.View
          entering={DISC_ENTER}
          style={{
            width: 24,
            height: 24,
            borderRadius: radius.pill,
            borderWidth: 2.5,
            borderColor: colors.onAction,
            backgroundColor: colors.legs,
          }}
        />
        <Text
          tabular
          numberOfLines={2}
          style={{
            flexShrink: 1,
            color: colors.onAction,
            fontSize: font.size.bodyLarge,
            fontFamily: font.family.semibold,
          }}
        >
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}
