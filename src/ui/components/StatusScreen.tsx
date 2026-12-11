import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { t } from '../strings';
import { useTheme } from '../theme';

/** Full-screen loading indicator on the theme background. */
export function LoadingScreen() {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.center, { backgroundColor: colors.bg }]}
      accessibilityLabel={t('app.loading')}
    >
      <ActivityIndicator color={colors.muted} size="large" />
    </View>
  );
}

/**
 * Full-screen error shown when startup fails. Uses system fonts on purpose: it may render
 * before (or because) the fonts failed to load.
 */
export function ErrorScreen({ title, message }: { title: string; message: string }) {
  const { colors, space } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.center, { backgroundColor: colors.bg, padding: space.xl, gap: space.md }]}
    >
      <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
      <Text selectable style={[styles.message, { color: colors.muted }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 15, textAlign: 'center' },
});
