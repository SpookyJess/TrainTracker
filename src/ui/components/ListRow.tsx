import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  /** Replaces the chevron (e.g. a play button or check). Pass null for nothing. */
  trailing?: ReactNode;
  /** Content before the text (e.g. an ExerciseImage). */
  leading?: ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Card-like row, 60 min height, title + subtitle, trailing chevron by default. */
export function ListRow({
  title,
  subtitle,
  onPress,
  trailing,
  leading,
  accessibilityLabel,
  style,
}: ListRowProps) {
  const { colors, radius, font, space } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 60,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingVertical: 10,
          paddingHorizontal: space.lg,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: pressed ? colors.surface2 : colors.surface,
        },
        style,
      ]}
    >
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.family.semibold }} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" muted numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing === undefined ? <Icon name="chevron" color={colors.muted} size={20} /> : trailing}
    </Pressable>
  );
}
