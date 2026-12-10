// Per-weight subpaths: the package root would bundle all 18 Inter files.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { AppDataProvider } from '../src/ui/AppDataProvider';
import { LoadingScreen } from '../src/ui/components/StatusScreen';
import { LocaleProvider } from '../src/ui/LocaleProvider';
import { ToastHost } from '../src/ui/components/Toast';
import { ThemeProvider, useTheme } from '../src/ui/theme';
import { toNavigationTheme } from '../src/ui/theme/navigationTheme';

export default function RootLayout() {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <Root />
      </LocaleProvider>
    </ThemeProvider>
  );
}

function Root() {
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {/* If Inter fails to load, carry on with the system font rather than block the app. */}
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
