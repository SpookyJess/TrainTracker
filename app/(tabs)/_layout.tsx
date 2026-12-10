import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '../../src/ui/components/TabBar';
import { useLocale } from '../../src/ui/LocaleProvider';
import { t } from '../../src/ui/strings';
import { useTheme } from '../../src/ui/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  // Re-render (new tab titles) when the language changes.
  useLocale();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="rutinas" options={{ title: t('tabs.routines') }} />
      <Tabs.Screen name="historial" options={{ title: t('tabs.history') }} />
      <Tabs.Screen name="perfil" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
