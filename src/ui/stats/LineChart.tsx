import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Text } from '../components';
import { t } from '../strings';
import { useTheme } from '../theme';
import { chartPath, chartPoints } from './logic';

const HEIGHT = 150;
const PAD_X = 12;
const PAD_Y = 18;
/** Faint horizontal guides, as fractions of the height (three, as in the mockup). */
const GRID = [0.3, 0.55, 0.8];

export interface LineChartProps {
  /** Values oldest first. */
  values: number[];
  /** Screen-reader summary (first and last values). */
  accessibilityLabel: string;
}

/**
 * Line chart drawn with react-native-svg: the line in `text`, faint `border` guides and the
 * last point as a lime dot with a `text` ring. No points: a short muted note instead.
 */
export function LineChart({ values, accessibilityLabel }: LineChartProps) {
  const { colors, radius, space } = useTheme();
  const [width, setWidth] = useState(0);
  const points = chartPoints(values, width, HEIGHT, PAD_X, PAD_Y);
  const last = points[points.length - 1];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={{
        height: HEIGHT,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.card,
        borderCurve: 'continuous',
        overflow: 'hidden',
        justifyContent: 'center',
      }}
    >
      {values.length === 0 ? (
        <Text muted style={{ textAlign: 'center', paddingHorizontal: space.lg }}>
          {t('stats.chartEmpty')}
        </Text>
      ) : width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          {GRID.map((f) => (
            <Line
              key={f}
              x1={PAD_X}
              x2={width - PAD_X}
              y1={HEIGHT * f}
              y2={HEIGHT * f}
              stroke={colors.border}
              strokeWidth={1}
            />
          ))}
          {points.length > 1 ? (
            <Path
              d={chartPath(points)}
              stroke={colors.text}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
          ) : null}
          {last ? (
            <Circle
              cx={last.x}
              cy={last.y}
              r={6}
              fill={colors.accent}
              stroke={colors.text}
              strokeWidth={2}
            />
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}
