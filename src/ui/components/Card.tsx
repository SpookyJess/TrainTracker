import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';

export interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Surface, radius 14, 1 px border, padding 16, 10 gap between children. */
export function Card({ children, style }: CardProps) {
  const { colors, radius, space } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.card,
          padding: space.lg,
          gap: 10,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
