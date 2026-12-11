import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';

export interface RecordDiscProps {
  /** Diameter in px (default 40). */
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The record marker: the yellow 15 kg plate seen face on, with an iron rim. Decorative (the
 * text next to it says "récord"), so hidden from screen readers.
 */
export function RecordDisc({ size = 40, style }: RecordDiscProps) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius.pill,
          borderWidth: Math.max(2, Math.round(size * 0.075)),
          borderColor: colors.ink,
          backgroundColor: colors.legs,
        },
        style,
      ]}
    />
  );
}
