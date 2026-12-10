import { Pressable, View } from 'react-native';

import { useTheme } from '../theme';
import { Text } from './Text';

export interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Accessibility label of the whole control, e.g. "Métrica" or "Unidades". */
  accessibilityLabel: string;
}

/** Segmented control on a surface2 track; the selected segment is a surface pill. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedProps<T>) {
  const { colors, radius, font } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        padding: 4,
        gap: 4,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        backgroundColor: colors.surface2,
      }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) onChange(o.value);
            }}
            style={{
              flex: 1,
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.button - 3,
              borderCurve: 'continuous',
              backgroundColor: selected ? colors.surface : 'transparent',
            }}
          >
            <Text
              muted={!selected}
              style={{
                fontSize: font.size.body - 1,
                fontFamily: selected ? font.family.bold : font.family.semibold,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
