import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme';
import { sportShapes, type SportIconKey, type SportPaint } from './sportShapes';

export interface SportIconProps {
  /** A fixed sport, or 'custom' (a stopwatch) for a sport the user named. */
  sport: SportIconKey;
  /** Square size in px (default 40). */
  size?: number;
  /** On a sunk tile, like ExerciseIcon (default); false draws the pictogram alone (chips). */
  tile?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Pictogram of a sport: a thick ink silhouette with the white plate (the activities' color) as
 * its accent. Decorative: the sport's name is always next to it, so it is hidden from screen
 * readers.
 */
export function SportIcon({ sport, size = 40, tile = true, style }: SportIconProps) {
  const { colors, radius } = useTheme();
  const paint = (p: SportPaint | undefined) =>
    p === 'ink'
      ? colors.ink
      : p === 'accent'
        ? colors.plateWhite
        : p === 'onAccent'
          ? colors.onPlateWhite
          : 'none';
  const inner = tile ? Math.round(size * 0.86) : size;
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        },
        tile
          ? {
              borderRadius: size >= 48 ? radius.button : radius.row,
              borderCurve: 'continuous',
              backgroundColor: colors.sunk,
            }
          : null,
        style,
      ]}
    >
      <Svg width={inner} height={inner} viewBox="0 0 48 48">
        {sportShapes(sport).map((s, i) => (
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
