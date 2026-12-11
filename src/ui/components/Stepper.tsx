import { useImperativeHandle, useRef, type Ref } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { EditableNumber, type EditableNumberHandle, type NumberEntry } from './EditableNumber';
import { Text } from './Text';
import { PressableScale } from './PressableScale';

export interface StepperProps {
  /** The value between the buttons ("82,5"); omit it to show only − and +. */
  value?: number | string;
  /** Unit shown beside the value, smaller and muted ("kg", "reps"). */
  unit?: string;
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
  /**
   * large (default): a full-width row with 64×56 buttons and a 48 px value. compact: 44 px
   * buttons and a 22 px value, for rows that share their line.
   */
  size?: 'large' | 'compact';
  style?: StyleProp<ViewStyle>;
  /** With `entry`: saves a value being typed (e.g. before the form around it is saved). */
  ref?: Ref<EditableNumberHandle>;
}

/**
 * − value + in one row: sunk buttons on either side and the value in condensed tabular figures,
 * with its unit beside it. With `entry`, tapping the value opens a numeric field in place; − and
 * + save what was typed first.
 */
export function Stepper({
  value,
  unit,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  valueLabel,
  entry,
  decrementDisabled,
  incrementDisabled,
  size = 'large',
  style,
  ref,
}: StepperProps) {
  const { colors, radius, font, space, minTouch } = useTheme();
  const large = size === 'large';
  const field = useRef<EditableNumberHandle>(null);
  useImperativeHandle(ref, () => ({ commit: () => field.current?.commit() }), []);
  const step = (onPress: () => void) => () => {
    field.current?.commit();
    onPress();
  };
  const shown = value === undefined ? '' : unit ? `${value} ${unit}` : String(value);
  const valueA11y = value === undefined ? '' : valueLabel ? `${valueLabel}: ${shown}` : shown;
  const valueStyle = {
    textAlign: 'center' as const,
    fontSize: large ? font.size.stepper : font.size.rowTitle,
    lineHeight: large ? 52 : 26,
    fontFamily: font.family.condBold,
  };
  const button = (sign: string, label: string, onPress: () => void, disabled?: boolean) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={step(onPress)}
      style={({ pressed }) => ({
        width: large ? 64 : minTouch,
        height: large ? 56 : minTouch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.button,
        borderCurve: 'continuous',
        backgroundColor: pressed ? colors.line : colors.sunk,
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Text
        style={{
          fontSize: large ? font.size.symbol : font.size.rowTitle,
          lineHeight: large ? 32 : 26,
          fontFamily: font.family.medium,
        }}
      >
        {sign}
      </Text>
    </PressableScale>
  );
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>
      {button('−', decrementLabel, onDecrement, decrementDisabled)}
      {value === undefined ? null : (
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {entry ? (
            <EditableNumber
              ref={field}
              text={String(value)}
              accessibilityLabel={valueA11y}
              entry={entry}
              textStyle={valueStyle}
              fieldHeight={large ? 56 : undefined}
            />
          ) : (
            <Text tabular accessibilityLabel={valueA11y} style={valueStyle}>
              {value}
            </Text>
          )}
          {unit ? (
            <Text
              muted
              importantForAccessibility="no"
              accessibilityElementsHidden
              style={{ fontSize: large ? font.size.bodyLarge : font.size.small }}
            >
              {unit}
            </Text>
          ) : null}
        </View>
      )}
      {button('+', incrementLabel, onIncrement, incrementDisabled)}
    </View>
  );
}
