import { Pressable, View } from 'react-native';

import { Icon, Text } from '../components';
import { t } from '../strings';
import { useTheme } from '../theme';

/** Column widths of the set table (mockup grid: 44 | 1fr | 64 | 52 | 44, gap 6). */
export const SET_COLUMNS = { label: 44, kg: 64, reps: 52, check: 44, gap: 6 } as const;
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
  onToggle: () => void;
  onSelect: () => void;
  onLongPress: () => void;
}

/**
 * One set: Serie | Anterior | kg | Reps | ✓. Done rows have the tint background and a lime
 * check; the edited row has a lime outline. One tap on ✓ completes (or uncompletes) the set.
 */
export function SetRow({
  label,
  warmup,
  previous,
  values,
  completed,
  editing,
  onToggle,
  onSelect,
  onLongPress,
}: SetRowProps) {
  const { colors, radius, font, minTouch } = useTheme();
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
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={
          completed ? t('workout.setDone', { label }) : t('workout.markSet', { label })
        }
        accessibilityState={{ checked: completed }}
        onPress={onToggle}
        hitSlop={4}
        style={({ pressed }) => ({
          width: minTouch,
          height: minTouch,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.button,
          borderCurve: 'continuous',
          borderWidth: 2,
          borderColor: completed ? colors.accent : colors.border,
          backgroundColor: completed ? colors.accent : pressed ? colors.surface2 : 'transparent',
          transform: [{ scale: pressed ? 0.96 : 1 }],
        })}
      >
        <Icon name="check" color={completed ? colors.onAccent : colors.muted} size={20} />
      </Pressable>
    </View>
  );
}
