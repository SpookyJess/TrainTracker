// Design tokens from the spec, section 8 ("Grafito y lima"). The only place with raw colors:
// everything else reads them through useTheme().

export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  /** Screen background. */
  bg: string;
  /** Cards and bars. */
  surface: string;
  /** Controls and secondary fills. */
  surface2: string;
  /** Primary text. */
  text: string;
  /** Secondary text (contrast >= 4.5:1). */
  muted: string;
  /** Borders and separators. */
  border: string;
  /** Lime: active set, completed, main action. A fill only, never a text color. */
  accent: string;
  /** Text and icons on top of accent. */
  onAccent: string;
  /** Soft background for completed items and suggestions. */
  tint: string;
  /** Dimmed backdrop behind sheets and dialogs. */
  scrim: string;
}

export const COLORS: Record<ColorScheme, ThemeColors> = {
  light: {
    bg: '#F4F4F2',
    surface: '#FFFFFF',
    surface2: '#ECECE8',
    text: '#111111',
    muted: '#5C5C58',
    border: '#E2E2DD',
    accent: '#C8F031',
    onAccent: '#111111',
    tint: '#EEF9C8',
    scrim: 'rgba(0, 0, 0, 0.4)',
  },
  dark: {
    bg: '#0E0E0F',
    surface: '#19191B',
    surface2: '#232326',
    text: '#F2F2F0',
    muted: '#A1A19C',
    border: '#2C2C30',
    accent: '#C8F031',
    onAccent: '#111111',
    tint: '#2A3312',
    scrim: 'rgba(0, 0, 0, 0.6)',
  },
};

export const RADIUS = {
  card: 14,
  button: 12,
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

export const FONT = {
  /**
   * Inter families, one per weight (loaded in app/_layout.tsx). Custom fonts on Android ignore
   * fontWeight, so pick the weight with the family instead.
   */
  family: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  size: {
    /** Screen title. */
    title: 28,
    /** Section heading (e.g. "Hoy toca"). */
    heading: 24,
    /** Card title. */
    cardTitle: 20,
    /** Stepper signs and large glyphs. */
    symbol: 22,
    /** Large body text, button labels and set numbers. */
    bodyLarge: 16,
    /** Body text. */
    body: 15,
    /** Small text. */
    small: 13,
    /** Uppercase labels and tab labels. */
    label: 12,
  },
  /** Spread into a text style for weights, reps and times. */
  tabular: { fontVariant: ['tabular-nums'] as ['tabular-nums'] },
} as const;
