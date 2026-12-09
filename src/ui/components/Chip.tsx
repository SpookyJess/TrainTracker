import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Pill. Selected: lime fill with onAccent text. Unselected: surface with border. Without onPress it is static. */
export function Chip({ label, selected, onPress, accessibilityLabel, style }: ChipProps) {
  const { colors, radius, font } = useTheme();
  const base: ViewStyle = {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: selected ? colors.accent : colors.border,
    backgroundColor: selected ? colors.accent : colors.surface,
  };
  const text = (
    <Text
      style={{
        color: selected ? colors.onAccent : colors.text,
        fontFamily: font.family.semibold,
        fontSize: font.size.small,
      }}
    >
      {label}
    </Text>
  );
  if (!onPress) {
    return <View style={[base, style]}>{text}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [base, { opacity: pressed ? 0.75 : 1 }, style]}
    >
      {text}
    </Pressable>
  );
}
