import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap the content in a ScrollView (default true). */
  scroll?: boolean;
  /** Apply the bottom safe-area inset. Turn off on tab screens: the tab bar already does. */
  padBottom?: boolean;
  /** Apply the top safe-area inset (default true). Turn off under a native header. */
  padTop?: boolean;
  /** Style of the content container (padding, gap). */
  contentStyle?: StyleProp<ViewStyle>;
}

/** Safe-area aware container on the `bg` color. Default content padding: 16 horizontal, 12 gap. */
export function Screen({
  children,
  scroll = true,
  padBottom = false,
  padTop = true,
  contentStyle,
}: ScreenProps) {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const content: ViewStyle = {
    paddingTop: padTop ? insets.top + space.sm : space.sm,
    paddingBottom: padBottom ? insets.bottom + space.lg : space.lg,
    paddingHorizontal: space.lg,
    gap: space.md,
  };
  if (!scroll) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.bg }, content, contentStyle]}>
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: colors.bg }]}
      contentContainerStyle={[content, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
