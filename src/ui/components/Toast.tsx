import { useSegments } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme';
import { TAB_BAR_HEIGHT } from './TabBar';
import { Text } from './Text';

/** How long a toast stays on screen, fade-out included. */
export const TOAST_MS = 3000;
const ENTER_MS = 200;
const EXIT_MS = 150;
/** Strong ease-out for UI entrances (expo-animation skill). */
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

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
 * announces records). Enters with a 200 ms fade and an 8 px rise (opacity only with
 * reduce motion on), fades out after 3 s. Announced to screen readers.
 */
function ToastView({ id, message, overTabs }: { id: number; message: string; overTabs: boolean }) {
  const { colors, radius, font, space } = useTheme();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(8));

  useEffect(() => {
    let cancelled = false;
    let running: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.announceForAccessibility(message);
    const enter = (reduced: boolean) => {
      if (cancelled) return;
      const timing = { toValue: 0, duration: ENTER_MS, easing: EASE_OUT, useNativeDriver: true };
      const fade = Animated.timing(opacity, { ...timing, toValue: 1 });
      if (reduced) rise.setValue(0);
      running = reduced ? fade : Animated.parallel([fade, Animated.timing(rise, timing)]);
      running.start();
    };
    AccessibilityInfo.isReduceMotionEnabled().then(enter, () => enter(true));
    const hide = setTimeout(() => {
      running = Animated.timing(opacity, {
        toValue: 0,
        duration: EXIT_MS,
        easing: EASE_OUT,
        useNativeDriver: true,
      });
      running.start(({ finished }) => {
        if (finished) dismissToast(id);
      });
    }, TOAST_MS - EXIT_MS);
    return () => {
      cancelled = true;
      clearTimeout(hide);
      running?.stop();
    };
  }, [id, message, opacity, rise]);

  return (
    <View
      pointerEvents="none"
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
      <Animated.View
        accessibilityLiveRegion="polite"
        style={{
          opacity,
          transform: [{ translateY: rise }],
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
        <View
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
      </Animated.View>
    </View>
  );
}
