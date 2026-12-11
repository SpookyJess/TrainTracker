// Design tokens of "Cuaderno de hierro" (docs/superpowers/specs/2026-12-10-rediseno-cuaderno-de-
// hierro.md). The only place with raw colors: everything else reads them through useTheme().

import type { MovementFamily } from '../../domain/families';

export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  /** Tiza: screen background. */
  bg: string;
  /** Papel: blocks, cards and bars. */
  surface: string;
  /** Bandeja: controls, the active row and icon tiles. */
  sunk: string;
  /** Hierro: primary text and icons. */
  ink: string;
  /** Acero: secondary text (contrast >= 4.5:1 on bg, surface and sunk). */
  muted: string;
  /** Borders and separators. */
  line: string;
  /** Main action fill: iron, not a brand color. */
  action: string;
  /** Text and icons on `action`. */
  onAction: string;
  /**
   * Plate colors, one per movement family (red 25, blue 20, yellow 15, green 10). They always
   * mean something (the exercise's family or a record) and are never a text color.
   */
  push: string;
  pull: string;
  legs: string;
  core: string;
  /** Text and icons on top of each plate color. */
  onPlate: Record<MovementFamily, string>;
  /** The white 5 kg / 10 lb plate in the plate diagram. */
  plateWhite: string;
  /** Lines and marks drawn on the white plate (sport pictograms): dark in both themes. */
  onPlateWhite: string;
  /** Bar, collars and small change plates. */
  chrome: string;
  /** Progress text ("6,1 kg más"): the only colored text, it passes contrast. */
  up: string;
  /** Dimmed backdrop behind sheets and dialogs. */
  scrim: string;
}

export const COLORS: Record<ColorScheme, ThemeColors> = {
  light: {
    bg: '#EDEFEE',
    surface: '#FFFFFF',
    sunk: '#E2E6E6',
    ink: '#1C2126',
    muted: '#58616A',
    line: '#D3D9DB',
    action: '#1C2126',
    onAction: '#FFFFFF',
    push: '#D3342F',
    pull: '#2457C5',
    legs: '#E3AE00',
    core: '#1E8E55',
    onPlate: { push: '#FFFFFF', pull: '#FFFFFF', legs: '#1C2126', core: '#FFFFFF' },
    plateWhite: '#FFFFFF',
    onPlateWhite: '#1C2126',
    chrome: '#AEB6BB',
    up: '#1B7A49',
    scrim: 'rgba(0, 0, 0, 0.4)',
  },
  dark: {
    bg: '#15191C',
    surface: '#1D2226',
    sunk: '#262C31',
    ink: '#ECEFEF',
    muted: '#9AA4AC',
    line: '#30373D',
    action: '#ECEFEF',
    onAction: '#15191C',
    push: '#F0544E',
    pull: '#5E8FEF',
    legs: '#F2BF1F',
    core: '#3CB879',
    onPlate: { push: '#15191C', pull: '#15191C', legs: '#15191C', core: '#15191C' },
    plateWhite: '#D9DEE0',
    onPlateWhite: '#15191C',
    chrome: '#7C878F',
    up: '#5FD394',
    scrim: 'rgba(0, 0, 0, 0.6)',
  },
};

export const RADIUS = {
  /** Blocks and cards. */
  card: 16,
  /** Buttons and controls. */
  button: 12,
  /** Rows (set rows, list rows inside a block). */
  row: 10,
  /** Only for what really is a disc: the record marker and plate legend dots. */
  pill: 999,
} as const;

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Minimum size of anything tappable. */
export const MIN_TOUCH = 44;

/** Width of the family notch on the left edge of a block or row, like a plate's rim. */
export const NOTCH = 6;

export const FONT = {
  /**
   * One family per weight (loaded in app/_layout.tsx): custom fonts on Android ignore
   * fontWeight. Barlow for text and buttons; Barlow Condensed for titles, exercise names and
   * every number.
   */
  family: {
    regular: 'Barlow_400Regular',
    medium: 'Barlow_500Medium',
    semibold: 'Barlow_600SemiBold',
    bold: 'Barlow_700Bold',
    condSemibold: 'BarlowCondensed_600SemiBold',
    condBold: 'BarlowCondensed_700Bold',
  },
  size: {
    /** Main statistic figure. */
    hero: 76,
    /** Stepper value. */
    stepper: 48,
    /** Inicio headline. */
    headline: 40,
    /** Screen title. */
    title: 34,
    /** Exercise name on its own screen. */
    exercise: 30,
    /** Block headings and notebook rows. */
    heading: 24,
    /** Row titles (a routine, an exercise in a list). */
    rowTitle: 22,
    /** Stepper signs. */
    symbol: 28,
    /** Button labels and large body text. */
    bodyLarge: 16,
    /** Body text. */
    body: 15,
    /** Notes and secondary lines. */
    small: 14,
    /** Tab labels and the smallest notes. */
    label: 13,
  },
  /** Spread into a text style for weights, reps and times. */
  tabular: { fontVariant: ['tabular-nums'] as ['tabular-nums'] },
} as const;
