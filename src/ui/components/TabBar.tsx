import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SPACE, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

const ITEM_HEIGHT = 56;

/**
 * Height of the tab bar above the bottom safe-area inset: the items, the top and bottom
 * padding and the 1 px top border. Anything floating over a tab screen (the toast) sits above it.
 */
export const TAB_BAR_HEIGHT = ITEM_HEIGHT + SPACE.sm * 2 + 1;

/** Route name -> icon. Labels come from each screen's `title` option. */
const TAB_ICONS: Record<string, IconName> = {
  index: 'home',
  rutinas: 'list',
  historial: 'calendar',
  perfil: 'user',
};

/**
 * Bottom tab bar: surface background with a top border. The active tab has text-coloured icon
 * and bold label with a small lime dot under the label; the others are muted.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors, radius, space, font } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: SPACE.sm,
          paddingHorizontal: space.sm,
          paddingBottom: SPACE.sm + insets.bottom,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const focused = index === state.index;
        const options = descriptors[route.key]?.options ?? {};
        const label = typeof options.title === 'string' ? options.title : route.name;
        const tint = focused ? colors.text : colors.muted;

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={onPress}
            onLongPress={onLongPress}
            style={[styles.item, { gap: 3 }]}
          >
            <Icon name={TAB_ICONS[route.name] ?? 'home'} color={tint} />
            <Text
              numberOfLines={1}
              style={{
                color: tint,
                fontSize: font.size.label,
                fontFamily: focused ? font.family.bold : font.family.medium,
              }}
            >
              {label}
            </Text>
            <View
              style={[
                styles.dot,
                {
                  borderRadius: radius.pill,
                  backgroundColor: focused ? colors.accent : 'transparent',
                },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  item: {
    flex: 1,
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 5,
    height: 5,
  },
});
