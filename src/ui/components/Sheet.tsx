import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { snapHaptic } from '../haptics';
import { EASE_OUT, EASE_SHEET, SHEET_SPRING } from '../motion';
import { t } from '../strings';
import { useTheme } from '../theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface SheetProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  /**
   * Called once the sheet has finished closing and is gone: the place for an action that must
   * wait for it (e.g. navigating, so the next screen does not open under a closing sheet).
   */
  onClosed?: () => void;
  /** The content under the title. */
  children: ReactNode;
  /**
   * Lift the sheet above the keyboard (for content with text fields; that content should
   * scroll, since the sheet gets shorter). Off by default.
   */
  avoidKeyboard?: boolean;
}

/** Opening: the iOS sheet curve. Closing is a little quicker than opening. */
const OPEN_MS = 300;
const CLOSE_MS = 240;
/** Share of the sheet's height a released drag must be heading past to dismiss it. */
const DISMISS_SHARE = 0.4;

/** Where a flick would come to rest if it kept decelerating (Apple's decay form). */
function project(velocity: number, decelerationRate = 0.998): number {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Past an edge the sheet follows the finger less and less. */
function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * Bottom sheet container: it rises from the bottom with the iOS sheet curve while the backdrop
 * darkens; it can be dragged down by its top (handle and title) and a flick is enough to
 * dismiss it. A tap on the backdrop or Android back calls `onClose`. While closing it keeps
 * showing the last content it had open. With reduce motion on, it fades instead of moving.
 * With `avoidKeyboard` it sits above the keyboard.
 */
export function Sheet({
  visible,
  title,
  onClose,
  onClosed,
  children,
  avoidKeyboard = false,
}: SheetProps) {
  const { colors, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reduced = useReducedMotion();

  // While open the sheet shows its props as they come; when it starts closing it freezes the
  // last content it showed (set before paint, in the closing layout effect below).
  const lastShown = useRef({ title, children });
  const [frozen, setFrozen] = useState<{ title?: string; children: ReactNode } | null>(null);
  // Opening again drops the old snapshot (once per opening, not per render).
  if (visible && frozen) setFrozen(null);
  const content = visible || !frozen ? { title, children } : frozen;
  useLayoutEffect(() => {
    if (visible) lastShown.current = { title, children };
  });

  // The Modal stays up while the sheet animates out.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  /** Sheet offset from its resting place (px); its height once measured. */
  const offset = useSharedValue(windowHeight);
  const height = useSharedValue(windowHeight);
  /** Reduce motion: the sheet's opacity instead of its offset. */
  const fade = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const opening = useRef(false);

  // The close animation ends in a callback from an older render: read the latest onClosed.
  const onClosedRef = useRef(onClosed);
  useEffect(() => {
    onClosedRef.current = onClosed;
  });
  const closed = () => onClosedRef.current?.();
  const finishClose = () => {
    setMounted(false);
    // iOS reports it in onDismiss, once the Modal is really gone.
    if (Platform.OS !== 'ios') closed();
  };

  useLayoutEffect(() => {
    if (visible) {
      opening.current = true;
      return;
    }
    if (!mounted) return;
    setFrozen(lastShown.current);
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(finishClose);
    };
    if (reduced) {
      fade.set(withTiming(0, { duration: CLOSE_MS, easing: EASE_OUT }, done));
    } else {
      offset.set(withTiming(height.get(), { duration: CLOSE_MS, easing: EASE_OUT }, done));
    }
    // finishClose only sets state and runs the pending action: a stale copy is fine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mounted, reduced, fade, offset, height]);

  /** First layout after opening: the sheet's height is known, so it can rise by exactly that. */
  const onSheetLayout = (h: number) => {
    height.set(h);
    if (!opening.current) return;
    opening.current = false;
    if (reduced) {
      offset.set(0);
      fade.set(0);
      fade.set(withTiming(1, { duration: OPEN_MS, easing: EASE_OUT }));
    } else {
      fade.set(1);
      offset.set(h);
      offset.set(withTiming(0, { duration: OPEN_MS, easing: EASE_SHEET }));
    }
  };

  const pan = usePanGesture({
    activeOffsetY: [-10, 10],
    onActivate: () => {
      'worklet';
      cancelAnimation(offset);
      dragStart.set(offset.get());
    },
    onUpdate: (e) => {
      'worklet';
      const next = dragStart.get() + e.translationY;
      // Down is free; up past the resting place resists.
      offset.set(next >= 0 ? next : rubberband(next, height.get()));
    },
    onDeactivate: (e) => {
      'worklet';
      const h = height.get();
      const projected = offset.get() + project(e.velocityY);
      if (projected > h * DISMISS_SHARE) {
        offset.set(
          withSpring(h, {
            duration: SHEET_SPRING.duration,
            dampingRatio: 1,
            velocity: e.velocityY,
            overshootClamping: true,
          }),
        );
        scheduleOnRN(onClose);
      } else {
        offset.set(withSpring(0, { ...SHEET_SPRING, velocity: e.velocityY }));
        scheduleOnRN(snapHaptic);
      }
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [{ translateY: offset.get() }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: reduced
      ? fade.get()
      : interpolate(offset.get(), [0, height.get()], [1, 0], Extrapolation.CLAMP),
  }));

  const panel = (
    <Animated.View
      onLayout={(e) => onSheetLayout(e.nativeEvent.layout.height)}
      style={[
        {
          backgroundColor: colors.surface,
          borderTopLeftRadius: radius.card,
          borderTopRightRadius: radius.card,
          borderCurve: 'continuous',
          paddingHorizontal: space.lg,
          paddingBottom: insets.bottom + space.md,
          gap: space.xs,
          maxHeight: '80%',
        },
        sheetStyle,
      ]}
    >
      <GestureDetector gesture={pan}>
        <View style={{ paddingTop: space.sm }}>
          <View
            style={{
              alignSelf: 'center',
              width: 36,
              height: 5,
              borderRadius: 3,
              backgroundColor: colors.line,
              marginBottom: content.title ? 0 : space.sm,
            }}
          />
          {content.title ? (
            <Text
              variant="heading"
              accessibilityRole="header"
              numberOfLines={2}
              style={{ paddingVertical: space.sm, paddingHorizontal: space.xs }}
            >
              {content.title}
            </Text>
          ) : null}
        </View>
      </GestureDetector>
      {content.children}
    </Animated.View>
  );

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
      onDismiss={closed}
    >
      <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View
          style={[
            { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
            { backgroundColor: colors.scrim },
            backdropStyle,
          ]}
        >
          <PressableScale
            noScale
            accessibilityRole="button"
            accessibilityLabel={t('common.cancel')}
            onPress={onClose}
            style={{ flex: 1 }}
          />
        </Animated.View>
        {avoidKeyboard ? (
          // The keyboard pushes the sheet up; the backdrop stays where it is.
          <KeyboardAvoidingView
            behavior="padding"
            pointerEvents="box-none"
            style={{ flex: 1, justifyContent: 'flex-end' }}
          >
            {panel}
          </KeyboardAvoidingView>
        ) : (
          panel
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}
