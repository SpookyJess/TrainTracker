// Per-weight subpaths: the package roots would bundle all 18 files of each family.
import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { Barlow_700Bold } from '@expo-google-fonts/barlow/700Bold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppDataProvider } from '../src/ui/AppDataProvider';
import { LoadingScreen } from '../src/ui/components/StatusScreen';
import { LocaleProvider } from '../src/ui/LocaleProvider';
import { ToastHost } from '../src/ui/components/Toast';
import { ThemeProvider, useTheme } from '../src/ui/theme';
import { toNavigationTheme } from '../src/ui/theme/navigationTheme';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <LocaleProvider>
          <Root />
        </LocaleProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function Root() {
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
  });

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {/* If the fonts fail to load, carry on with the system font rather than block the app. */}
      {!fontsLoaded && !fontError ? (
        <LoadingScreen />
      ) : (
        <AppDataProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="rutina/[id]" />
            <Stack.Screen name="elegir-ejercicios" options={{ presentation: 'modal' }} />
            <Stack.Screen name="ejercicio/[id]" />
            <Stack.Screen name="entreno" />
            <Stack.Screen name="sesion/[id]" />
            <Stack.Screen name="estadisticas/[id]" />
            <Stack.Screen name="records" />
          </Stack>
          {/* Above every screen, so a record found on Terminar still shows on Inicio. */}
          <ToastHost />
        </AppDataProvider>
      )}
    </NavigationThemeProvider>
  );
}
