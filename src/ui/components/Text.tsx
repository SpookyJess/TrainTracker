import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '../theme';

export type TextVariant =
  'title' | 'heading' | 'cardTitle' | 'bodyLarge' | 'body' | 'small' | 'label';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  /** Use the muted (secondary) color. */
  muted?: boolean;
  /** Tabular numbers: for weights, reps and times. */
  tabular?: boolean;
}

/** Themed text. title 28/700, heading 24/700, cardTitle 20/700, label 12/600 uppercase. */
export function Text({ variant = 'body', muted, tabular, style, ...rest }: TextProps) {
  const { colors, font } = useTheme();
  const base = (() => {
    switch (variant) {
      case 'title':
        return { fontSize: font.size.title, fontFamily: font.family.bold, lineHeight: 32 };
      case 'heading':
        return { fontSize: font.size.heading, fontFamily: font.family.bold, lineHeight: 29 };
      case 'cardTitle':
        return { fontSize: font.size.cardTitle, fontFamily: font.family.bold, lineHeight: 25 };
      case 'bodyLarge':
        return { fontSize: font.size.bodyLarge, fontFamily: font.family.semibold };
      case 'small':
        return { fontSize: font.size.small, fontFamily: font.family.regular };
      case 'label':
        return {
          fontSize: font.size.label,
          fontFamily: font.family.semibold,
          letterSpacing: 0.72,
          textTransform: 'uppercase' as const,
        };
      default:
        return { fontSize: font.size.body, fontFamily: font.family.regular };
    }
  })();
  const color = muted || variant === 'label' ? colors.muted : colors.text;
  return <RNText {...rest} style={[base, { color }, tabular && font.tabular, style]} />;
}
