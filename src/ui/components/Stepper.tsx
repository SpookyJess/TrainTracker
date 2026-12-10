import { useRef } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { EditableNumber, type EditableNumberHandle, type NumberEntry } from './EditableNumber';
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
  /** Tap the value to type it (optional): its number, limits and what to do with it. */
  entry?: NumberEntry;
  /** Disable a side (e.g. at a minimum). */
  decrementDisabled?: boolean;
  incrementDisabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * − value + on a surface2 track; 44 px buttons and a tabular value (optional). With `entry`,
 * tapping the value opens a numeric field in place; − and + save what was typed first.
 */
export function Stepper({
  value,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  valueLabel,
  entry,
  decrementDisabled,
  incrementDisabled,
  style,
}: StepperProps) {
  const { colors, radius, font, minTouch } = useTheme();
  const field = useRef<EditableNumberHandle>(null);
  const step = (onPress: () => void) => () => {
    field.current?.commit();
    onPress();
  };
  const valueA11y =
    value === undefined ? '' : valueLabel ? `${valueLabel}: ${value}` : String(value);
  const valueStyle = {
    minWidth: 40,
    textAlign: 'center' as const,
    fontSize: font.size.bodyLarge,
    fontFamily: font.family.bold,
  };
  const button = (sign: string, label: string, onPress: () => void, disabled?: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={step(onPress)}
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
      {value === undefined ? null : entry ? (
        <EditableNumber
          ref={field}
          text={String(value)}
          accessibilityLabel={valueA11y}
          entry={entry}
          textStyle={valueStyle}
        />
      ) : (
        <Text tabular accessibilityLabel={valueA11y} style={valueStyle}>
          {value}
        </Text>
      )}
      {button('+', incrementLabel, onIncrement, incrementDisabled)}
    </View>
  );
}
