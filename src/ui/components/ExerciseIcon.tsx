import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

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
 * Pictogram of an exercise on a surface2 tile, for lists. Decorative: the exercise's name is
 * always next to it, so it is hidden from screen readers.
 */
export function ExerciseIcon({ exercise, size = 52, style }: ExerciseIconProps) {
  const { colors } = useTheme();
  const { id, muscleGroup, type, equipment } = exercise;
  const shapes = useMemo(
    () => drawRecipe(iconRecipe({ id, muscleGroup, type, equipment })),
    [id, muscleGroup, type, equipment],
  );
  const paint = (p: Paint | undefined) =>
    p === 'ink'
      ? colors.text
      : p === 'accent'
        ? colors.accent
        : p === 'tile'
          ? colors.surface2
          : 'none';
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
          borderRadius: Math.round(size * 0.22),
          backgroundColor: colors.surface2,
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
