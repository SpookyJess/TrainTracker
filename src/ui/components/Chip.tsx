import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';
import { PressableScale } from './PressableScale';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Condensed tabular label, for chips that are a number (plate sizes). */
  numeric?: boolean;
  /** Shown before the label (e.g. a plate's color dot). */
  leading?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Control chip, radius 10 (only discs are round). Selected: iron fill with a check. Unselected:
 * surface with a line border. Without onPress it is static.
 */
export function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
  numeric,
  leading,
  style,
}: ChipProps) {
  const { colors, radius, font, minTouch } = useTheme();
  const base: ViewStyle = {
    minHeight: minTouch,
    minWidth: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.row,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: selected ? colors.action : colors.line,
    backgroundColor: selected ? colors.action : colors.surface,
  };
  const fg = selected ? colors.onAction : colors.ink;
  const content = (
    <>
      {selected && onPress ? <Icon name="check" color={fg} size={14} strokeWidth={2.6} /> : null}
      {leading}
      <Text
        tabular={numeric}
        style={{
          color: fg,
          fontFamily: numeric ? font.family.condSemibold : font.family.semibold,
          fontSize: numeric ? 18 : font.size.small,
        }}
      >
        {label}
      </Text>
    </>
  );
  if (!onPress) {
    return <View style={[base, style]}>{content}</View>;
  }
  return (
    <PressableScale
      accessibilityRole={selected === undefined ? 'button' : 'checkbox'}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={selected === undefined ? undefined : { checked: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [
        base,
        pressed && !selected ? { backgroundColor: colors.sunk } : null,
        style,
      ]}
    >
      {content}
    </PressableScale>
  );
}
