import { View } from 'react-native';

import type { SportRef } from '../../services';
import { PressableScale, Text } from '../components';
import { SportIcon } from '../icons/sportIcons';
import type { SportIconKey } from '../icons/sportShapes';
import { t } from '../strings';
import { useTheme } from '../theme';
import { sportLabel } from './logic';

export interface SportGridProps {
  /** The sports to offer, in order (see sportChoices). */
  choices: readonly SportRef[];
  isSelected: (ref: SportRef) => boolean;
  onPick: (ref: SportRef) => void;
  /** "Otra…" at the end, to write a name; left out when undefined. */
  other?: { selected: boolean; onPress: () => void };
}

/** The sport chips ("Apuntar actividad", the plan picker): pictogram and name, wrapping. */
export function SportGrid({ choices, isSelected, onPick, other }: SportGridProps) {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {choices.map((ref) => (
        <SportChip
          key={ref.sport === 'custom' ? `custom:${ref.customName}` : ref.sport}
          icon={ref.sport}
          label={sportLabel(ref)}
          selected={isSelected(ref)}
          onPress={() => onPick(ref)}
        />
      ))}
      {other ? (
        <SportChip
          icon="custom"
          label={t('activity.other')}
          selected={other.selected}
          onPress={other.onPress}
        />
      ) : null}
    </View>
  );
}

interface SportChipProps {
  icon: SportIconKey;
  label: string;
  selected: boolean;
  onPress: () => void;
}

/**
 * A sport in the grid: its pictogram and name. Chosen: a sunk fill and an iron border (not the
 * iron fill of other chips, which would swallow the pictogram's ink) and a bold name.
 */
function SportChip({ icon, label, selected, onPress }: SportChipProps) {
  const { colors, radius, font } = useTheme();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingLeft: 8,
        paddingRight: 12,
        borderRadius: radius.row,
        borderCurve: 'continuous',
        borderWidth: 1.5,
        borderColor: selected ? colors.ink : colors.line,
        backgroundColor: selected || pressed ? colors.sunk : colors.surface,
      })}
    >
      <SportIcon sport={icon} size={28} tile={false} />
      <Text
        numberOfLines={1}
        style={{
          fontFamily: selected ? font.family.bold : font.family.semibold,
          fontSize: font.size.small,
        }}
      >
        {label}
      </Text>
    </PressableScale>
  );
}
