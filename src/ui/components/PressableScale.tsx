import { useState } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { CSS_EASE_OUT, duration, PRESS_SCALE } from '../motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  /** A style, or a function of the pressed state (like Pressable's). */
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  /** Skip the scale (e.g. a full-screen backdrop); the background still transitions. */
  noScale?: boolean;
}

/**
 * The app's Pressable. Feedback starts on press-in: the element shrinks to 0.97 and its
 * pressed background fades in, both in 120 ms on the UI thread (a Reanimated CSS
 * transition, no shared value). With reduce motion on, only the background changes.
 */
export function PressableScale({
  style,
  noScale,
  onPressIn,
  onPressOut,
  pressRetentionOffset = 16,
  ...rest
}: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const resolved = typeof style === 'function' ? style({ pressed }) : style;
  const scale = pressed && !noScale && !reduced && !rest.disabled ? PRESS_SCALE : 1;
  return (
    <AnimatedPressable
      {...rest}
      pressRetentionOffset={pressRetentionOffset}
      onPressIn={(e: GestureResponderEvent) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      style={[
        resolved,
        {
          transform: [{ scale }],
          transitionProperty: ['transform', 'backgroundColor', 'opacity'],
          transitionDuration: duration.press,
          transitionTimingFunction: CSS_EASE_OUT,
        },
      ]}
    />
  );
}
