import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Text } from './Text';

export interface StepperProps {
  /** The value between the buttons; omit it to show only − and + (value shown elsewhere). */
  value?: number | string;
  onDecrement: () => void;
  onIncrement: () => void;
  /** Accessibility labels, e.g. "Menos series". */
  decrementLabel: string;
  incrementLabel: string;
  /** Accessibility label of the value, e.g. "Series". */
  valueLabel?: string;
  /** Disable a side (e.g. at a minimum). */
  decrementDisabled?: boolean;
  incrementDisabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** − value + on a surface2 track; 44 px buttons and a tabular value (optional). */
export function Stepper({
  value,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  valueLabel,
  decrementDisabled,
  incrementDisabled,
  style,
}: StepperProps) {
  const { colors, radius, font, minTouch } = useTheme();
  const button = (sign: string, label: string, onPress: () => void, disabled?: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: minTouch,
        height: minTouch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.button,
        backgroundColor: pressed ? colors.border : colors.surface,
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Text style={{ fontSize: font.size.symbol, fontFamily: font.family.semibold }}>{sign}</Text>
    </Pressable>
  );
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.surface2,
          borderRadius: radius.button,
        },
        style,
      ]}
    >
      {button('−', decrementLabel, onDecrement, decrementDisabled)}
      {value === undefined ? null : (
        <Text
          tabular
          accessibilityLabel={valueLabel ? `${valueLabel}: ${value}` : String(value)}
          style={{
            minWidth: 40,
            textAlign: 'center',
            fontSize: font.size.bodyLarge,
            fontFamily: font.family.bold,
          }}
        >
          {value}
        </Text>
      )}
      {button('+', incrementLabel, onIncrement, incrementDisabled)}
    </View>
  );
}
