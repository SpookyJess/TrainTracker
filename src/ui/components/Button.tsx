import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { PressableScale } from './PressableScale';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  /** primary: iron fill, 54 high. ghost (secondary): line border, 50 high. */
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
  const fg = primary ? colors.onAction : colors.ink;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: primary ? 54 : 50,
          borderRadius: radius.button,
          borderCurve: 'continuous',
          backgroundColor: primary ? colors.action : pressed ? colors.sunk : 'transparent',
          borderWidth: primary ? 0 : 1.5,
          borderColor: colors.line,
          opacity: disabled ? 0.4 : pressed && primary ? 0.85 : 1,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {icon ? <Icon name={icon} color={fg} size={18} strokeWidth={2.4} /> : null}
        <Text
          style={{
            color: fg,
            fontSize: primary ? 17 : font.size.bodyLarge,
            fontFamily: primary ? font.family.bold : font.family.semibold,
          }}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
