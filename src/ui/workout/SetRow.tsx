import { Pressable, View } from 'react-native';

import { Text } from '../components';
import { t } from '../strings';
import { useTheme } from '../theme';

/** Column widths of the set table (grid: 44 | 1fr | 64 | 52, gap 6). */
export const SET_COLUMNS = { label: 44, kg: 64, reps: 52, gap: 6 } as const;
/** Width of the single value column of timed and cardio exercises (kg + gap + reps). */
export const SINGLE_VALUE_WIDTH = SET_COLUMNS.kg + SET_COLUMNS.gap + SET_COLUMNS.reps;

export interface SetRowProps {
  /** "C", "D" or the set number. */
  label: string;
  warmup: boolean;
  previous: string;
  /** One value (time, minutes) or two (kg, reps). */
  values: string[];
  completed: boolean;
  /** The set the steppers edit: lime outline. */
  editing: boolean;
  onSelect: () => void;
  onLongPress: () => void;
}

/**
 * One set: Serie | Anterior | kg | Reps. Tapping the row selects it for the steppers (lime
 * outline); long-pressing it opens the set-kind sheet. Done rows have the tint background.
 */
export function SetRow({
  label,
  warmup,
  previous,
  values,
  completed,
  editing,
  onSelect,
  onLongPress,
}: SetRowProps) {
  const { colors, radius, font } = useTheme();
  const valueStyle = {
    textAlign: 'center' as const,
    fontSize: 18,
    fontFamily: font.family.bold,
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: SET_COLUMNS.gap,
        height: 48,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        borderWidth: 2,
        borderColor: editing ? colors.accent : 'transparent',
        backgroundColor: completed ? colors.tint : 'transparent',
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('workout.setRow', {
          label,
          values: values.join(' × '),
          previous,
        })}
        accessibilityHint={t('workout.setRowHint')}
        accessibilityState={{ selected: editing }}
        onPress={onSelect}
        onLongPress={onLongPress}
        style={{
          flex: 1,
          alignSelf: 'stretch',
          flexDirection: 'row',
          alignItems: 'center',
          gap: SET_COLUMNS.gap,
        }}
      >
        <Text
          style={{
            width: SET_COLUMNS.label - 2,
            textAlign: 'center',
            fontSize: 14,
            fontFamily: font.family.bold,
            color: warmup ? colors.muted : colors.text,
          }}
        >
          {label}
        </Text>
        <Text tabular muted numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
          {previous}
        </Text>
        {values.length === 1 ? (
          <Text tabular style={[valueStyle, { width: SINGLE_VALUE_WIDTH }]} numberOfLines={1}>
            {values[0]}
          </Text>
        ) : (
          <>
            <Text tabular style={[valueStyle, { width: SET_COLUMNS.kg }]} numberOfLines={1}>
              {values[0]}
            </Text>
            <Text tabular style={[valueStyle, { width: SET_COLUMNS.reps }]} numberOfLines={1}>
              {values[1]}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}
