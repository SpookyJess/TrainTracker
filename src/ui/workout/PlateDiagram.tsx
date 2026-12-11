import { View } from 'react-native';

import type { SetPlates } from '../../services';
import { Text } from '../components';
import {
  plateA11yLabel,
  plateCaption,
  plateColor,
  plateLegend,
  plateNote,
  type PlateColor,
} from '../plates/logic';
import { useTheme, type ThemeColors } from '../theme';

/** Height × thickness of each kind of plate in the drawing (bumpers share one diameter). */
const PLATE_SIZE: Record<PlateColor, { h: number; w: number }> = {
  push: { h: 64, w: 16 },
  pull: { h: 64, w: 14 },
  legs: { h: 64, w: 12 },
  core: { h: 64, w: 10 },
  white: { h: 40, w: 10 },
  chrome: { h: 28, w: 7 },
};

export function plateFill(color: PlateColor, colors: ThemeColors): string {
  if (color === 'white') return colors.plateWhite;
  if (color === 'chrome') return colors.chrome;
  return colors[color];
}

/**
 * What to load on each side of the bar, as in the R-Entreno mockup: the sleeve with its plates
 * (each in its competition color), a legend with the sizes and "Por lado, con barra de 20",
 * plus a note when the plates cannot make the weight or it is under the bar. One accessibility
 * label describes the whole load; the drawing itself is hidden from screen readers.
 */
export function PlateDiagram({ load }: { load: SetPlates }) {
  const { colors, radius, font, space } = useTheme();
  const legend = plateLegend(load);
  const note = plateNote(load);
  const chrome = colors.chrome;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={plateA11yLabel(load)}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 14,
        rowGap: space.sm,
        paddingVertical: space.md,
        paddingHorizontal: 14,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        backgroundColor: colors.sunk,
      }}
    >
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ flexDirection: 'row', alignItems: 'center', height: 64 }}
      >
        <View style={{ width: 34, height: 8, borderRadius: 2, backgroundColor: chrome }} />
        <View style={{ width: 6, height: 22, borderRadius: 2, backgroundColor: chrome }} />
        {load.plates.map((p, i) => {
          const color = plateColor(p, load.unit);
          const { h, w } = PLATE_SIZE[color];
          return (
            <View
              key={i}
              style={{
                width: w,
                height: h,
                marginLeft: 2,
                borderRadius: 3,
                borderWidth: 1.5,
                borderColor: colors.ink,
                backgroundColor: plateFill(color, colors),
              }}
            />
          );
        })}
        <View
          style={{
            width: 26,
            height: 8,
            marginLeft: load.plates.length > 0 ? 2 : 0,
            borderTopRightRadius: 2,
            borderBottomRightRadius: 2,
            backgroundColor: chrome,
          }}
        />
      </View>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ flex: 1, minWidth: 150, gap: 6 }}
      >
        <Text muted variant="small">
          {plateCaption(load)}
        </Text>
        {legend.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
            {legend.map((item) => (
              <View key={item.plate} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: radius.pill,
                    borderWidth: 1.5,
                    borderColor: colors.ink,
                    backgroundColor: plateFill(item.color, colors),
                  }}
                />
                <Text tabular style={{ fontSize: 17, fontFamily: font.family.condSemibold }}>
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {note ? (
          <Text variant="small" style={{ fontFamily: font.family.semibold }}>
            {note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
