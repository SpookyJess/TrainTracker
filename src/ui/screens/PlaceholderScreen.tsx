import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../strings';
import { useTheme } from '../theme';

/** A screen with only its title, for tabs whose content arrives in a later phase. */
export function PlaceholderScreen({ title }: { title: string }) {
  const { colors, space, font } = useTheme();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.root, { backgroundColor: colors.bg, padding: space.lg, gap: space.sm }]}
    >
      <Text
        accessibilityRole="header"
        style={{ color: colors.text, fontFamily: font.family.bold, fontSize: font.size.title }}
      >
        {title}
      </Text>
      <Text
        style={{ color: colors.muted, fontFamily: font.family.regular, fontSize: font.size.body }}
      >
        {t('common.comingSoon')}
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
