import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { groupFamily } from '../../domain/families';
import { iconRecipe, type IconSubject } from '../icons/exerciseIcons';
import { drawRecipe, type Paint } from '../icons/vocabulary';
import { useTheme } from '../theme';

export interface ExerciseIconProps {
  /** The exercise (id, group, type, equipment); custom exercises fall back by group. */
  exercise: IconSubject;
  /** Square size in px (default 52). */
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Pictogram of an exercise on a sunk tile, for lists. The plates and weights take the color of
 * the exercise's movement family (chrome when the group is unknown). Decorative: the exercise's name is
 * always next to it, so it is hidden from screen readers.
 */
export function ExerciseIcon({ exercise, size = 52, style }: ExerciseIconProps) {
  const { colors, radius } = useTheme();
  const { id, muscleGroup, type, equipment } = exercise;
  const shapes = useMemo(
    () => drawRecipe(iconRecipe({ id, muscleGroup, type, equipment })),
    [id, muscleGroup, type, equipment],
  );
  const family = groupFamily(muscleGroup);
  const accent = family ? colors[family] : colors.chrome;
  const paint = (p: Paint | undefined) =>
    p === 'ink' ? colors.ink : p === 'accent' ? accent : p === 'tile' ? colors.sunk : 'none';
  const inner = Math.round(size * 0.86);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[
        {
          width: size,
          height: size,
          borderRadius: size >= 48 ? radius.button : radius.row,
          borderCurve: 'continuous',
          backgroundColor: colors.sunk,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Svg width={inner} height={inner} viewBox="0 0 48 48">
        {shapes.map((s, i) => (
          <Path
            key={i}
            d={s.d}
            fill={paint(s.fill)}
            stroke={s.stroke ? paint(s.stroke) : undefined}
            strokeWidth={s.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </View>
  );
}
