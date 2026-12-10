import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme, type Theme } from '../theme';

export type TextVariant =
  | 'headline'
  | 'title'
  | 'exercise'
  | 'heading'
  | 'rowTitle'
  | 'bodyLarge'
  | 'body'
  | 'small'
  | 'label';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  /** Use the muted (secondary) color. */
  muted?: boolean;
  /** Tabular numbers: for weights, reps and times. */
  tabular?: boolean;
}

function variantStyle(variant: TextVariant, { font }: Theme): TextStyle {
  const { family, size } = font;
  switch (variant) {
    case 'headline':
      return { fontSize: size.headline, fontFamily: family.condBold, lineHeight: 42 };
    case 'title':
      return { fontSize: size.title, fontFamily: family.condBold, lineHeight: 38 };
    case 'exercise':
      return { fontSize: size.exercise, fontFamily: family.condBold, lineHeight: 31 };
    case 'heading':
      return { fontSize: size.heading, fontFamily: family.condSemibold, lineHeight: 28 };
    case 'rowTitle':
      return { fontSize: size.rowTitle, fontFamily: family.condSemibold, lineHeight: 26 };
    case 'bodyLarge':
      return { fontSize: size.bodyLarge, fontFamily: family.semibold };
    case 'small':
      return { fontSize: size.small, fontFamily: family.medium };
    case 'label':
      return { fontSize: size.label, fontFamily: family.semibold };
    default:
      return { fontSize: size.body, fontFamily: family.medium };
  }
}

/**
 * Themed text. Condensed (Barlow Condensed): headline 40, title 34, exercise 30, heading 24,
 * rowTitle 22. Barlow: bodyLarge 16/600, body 15/500, small 14/500, label 13/600 muted. Nothing
 * is uppercase.
 */
export function Text({ variant = 'body', muted, tabular, style, ...rest }: TextProps) {
  const theme = useTheme();
  const { colors, font } = theme;
  const color = muted || variant === 'label' ? colors.muted : colors.ink;
  return (
    <RNText
      {...rest}
      style={[variantStyle(variant, theme), { color }, tabular && font.tabular, style]}
    />
  );
}
