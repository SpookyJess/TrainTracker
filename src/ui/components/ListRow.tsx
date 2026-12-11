import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { MovementFamily } from '../../domain/families';
import { NOTCH, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';
import { PressableScale } from './PressableScale';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  /** Replaces the chevron (e.g. a play button or check). Pass null for nothing. */
  trailing?: ReactNode;
  /** Content before the text (e.g. an ExerciseIcon). */
  leading?: ReactNode;
  /** Draws a 6 px notch in the family's plate color on the left. */
  family?: MovementFamily | null;
  /** Title in condensed 22 (routines, exercises) instead of Barlow 16. */
  condensed?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * A paper row (radius 12): optional family notch, title + subtitle, trailing chevron by
 * default.
 */
export function ListRow({
  title,
  subtitle,
  onPress,
  trailing,
  leading,
  family,
  condensed,
  accessibilityLabel,
  style,
}: ListRowProps) {
  const { colors, radius, space } = useTheme();
  return (
    <PressableScale
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 64,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingVertical: space.md,
          paddingLeft: family ? 10 : space.lg,
          paddingRight: space.md,
          borderRadius: radius.button,
          borderCurve: 'continuous',
          backgroundColor: pressed ? colors.sunk : colors.surface,
        },
        style,
      ]}
    >
      {family ? (
        <View
          style={{
            width: NOTCH,
            alignSelf: 'stretch',
            minHeight: 40,
            borderRadius: NOTCH / 2,
            backgroundColor: colors[family],
          }}
        />
      ) : null}
      {leading}
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant={condensed ? 'rowTitle' : 'bodyLarge'} numberOfLines={condensed ? 2 : 1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" muted numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing === undefined ? <Icon name="chevron" color={colors.muted} size={20} /> : trailing}
    </PressableScale>
  );
}
