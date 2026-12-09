import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import {
  COLORS,
  FONT,
  MIN_TOUCH,
  RADIUS,
  SPACE,
  type ColorScheme,
  type ThemeColors,
} from './tokens';

export interface Theme {
  scheme: ColorScheme;
  colors: ThemeColors;
  radius: typeof RADIUS;
  space: typeof SPACE;
  font: typeof FONT;
  minTouch: number;
}

function makeTheme(scheme: ColorScheme): Theme {
  return {
    scheme,
    colors: COLORS[scheme],
    radius: RADIUS,
    space: SPACE,
    font: FONT,
    minTouch: MIN_TOUCH,
  };
}

const THEMES: Record<ColorScheme, Theme> = { light: makeTheme('light'), dark: makeTheme('dark') };

const ThemeContext = createContext<Theme>(THEMES.light);

/** Follows the system light/dark setting live. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return <ThemeContext.Provider value={THEMES[scheme]}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
