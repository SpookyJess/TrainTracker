import { DarkTheme, DefaultTheme, type Theme as NavigationTheme } from 'expo-router';
import type { Theme } from './ThemeProvider';

/**
 * Maps our tokens onto the navigation theme, so scene backgrounds and any built-in header match
 * the app (no white flash between screens in dark mode). The main action is iron, so `primary`
 * is the ink color.
 */
export function toNavigationTheme({ scheme, colors, font }: Theme): NavigationTheme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      primary: colors.ink,
      background: colors.bg,
      card: colors.surface,
      text: colors.ink,
      border: colors.line,
      notification: colors.push,
    },
    fonts: {
      regular: { fontFamily: font.family.regular, fontWeight: '400' },
      medium: { fontFamily: font.family.medium, fontWeight: '500' },
      bold: { fontFamily: font.family.semibold, fontWeight: '600' },
      heavy: { fontFamily: font.family.bold, fontWeight: '700' },
    },
  };
}
