import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  /** primary: lime, 52 high. ghost: 1 px border, 48 high. */
  variant?: 'primary' | 'ghost';
  /** Optional leading icon. */
  icon?: IconName;
  disabled?: boolean;
  /** Screen reader label; defaults to `label`. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { colors, radius, font } = useTheme();
  const primary = variant === 'primary';
  const fg = primary ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          height: primary ? 52 : 48,
          borderRadius: radius.button,
          backgroundColor: primary ? colors.accent : 'transparent',
          borderWidth: primary ? 0 : 1,
          borderColor: colors.border,
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {icon ? <Icon name={icon} color={fg} size={20} /> : null}
        <Text
          style={{
            color: fg,
            fontSize: primary ? font.size.bodyLarge : font.size.body,
            fontFamily: primary ? font.family.bold : font.family.semibold,
          }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
