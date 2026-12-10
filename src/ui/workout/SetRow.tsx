import { Pressable, View } from 'react-native';

import { Icon, Text } from '../components';
import { t } from '../strings';
import { useTheme } from '../theme';

export interface SetRowProps {
  /** "C", "D" or the set number, as setLabels gives it (for the screen reader). */
  label: string;
  /** What the row shows on the left: "Serie 1", "Calent.", "Drop". */
  name: string;
  warmup: boolean;
  /** "Anterior", for the screen reader. */
  previous: string;
  /** The set as written in the notebook: "82,5 kg × 8", "45 s". */
  value: string;
  completed: boolean;
  /** The set the steppers edit: sunk, with a rim in the exercise's color, and "Ahora". */
  editing: boolean;
  /** The exercise's plate color, for the rim of the set being edited. */
  accent: string;
  onSelect: () => void;
  onLongPress: () => void;
}

/**
 * One notebook line: "Serie 3   82,5 kg × 8   Ahora". Tapping the row selects it for the
 * steppers; long-pressing it opens the set-kind sheet. Done rows end in a check; pending rows
 * read in muted figures.
 */
export function SetRow({
  label,
  name,
  warmup,
  previous,
  value,
  completed,
  editing,
  accent,
  onSelect,
  onLongPress,
}: SetRowProps) {
  const { colors, radius, font, space } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('workout.setRow', { label, values: value, previous })}
      accessibilityHint={t('workout.setRowHint')}
      accessibilityState={{ selected: editing, checked: completed }}
      onPress={onSelect}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: editing ? 48 : 44,
        paddingHorizontal: space.md,
        borderRadius: radius.row,
        borderCurve: 'continuous',
        backgroundColor: editing || pressed ? colors.sunk : 'transparent',
        boxShadow: editing ? `inset 4px 0 0 ${accent}` : undefined,
      })}
    >
      <Text
        numberOfLines={1}
        style={{
          width: 64,
          color: colors.muted,
          fontFamily: warmup ? font.family.medium : font.family.semibold,
        }}
      >
        {name}
      </Text>
      <Text
        tabular
        numberOfLines={1}
        style={{
          flex: 1,
          fontSize: editing ? 26 : 22,
          lineHeight: editing ? 30 : 26,
          fontFamily: editing ? font.family.condBold : font.family.condSemibold,
          color: completed || editing ? colors.ink : colors.muted,
        }}
      >
        {value}
      </Text>
      {editing ? (
        <Text style={{ fontSize: font.size.small, fontFamily: font.family.semibold }}>
          {t('workout.now')}
        </Text>
      ) : completed ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name="check" color={colors.ink} size={20} strokeWidth={2.6} />
        </View>
      ) : null}
    </Pressable>
  );
}
