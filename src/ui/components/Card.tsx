import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { MovementFamily } from '../../domain/families';
import { NOTCH, useTheme } from '../theme';

export interface CardProps {
  children: ReactNode;
  /** Draws the family's plate color as a 6 px rim on the left edge. */
  family?: MovementFamily | null;
  style?: StyleProp<ViewStyle>;
}

/** A block of paper: surface, radius 16, no border, padding 16, 12 gap between children. */
export function Card({ children, family, style }: CardProps) {
  const { colors, radius, space } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.card,
          borderCurve: 'continuous',
          padding: space.lg,
          gap: space.md,
        },
        family ? { borderLeftWidth: NOTCH, borderLeftColor: colors[family] } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}
