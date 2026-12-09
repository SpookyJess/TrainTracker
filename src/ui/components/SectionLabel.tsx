import type { StyleProp, TextStyle } from 'react-native';

import { Text } from './Text';

export interface SectionLabelProps {
  children: string;
  style?: StyleProp<TextStyle>;
}

/** Uppercase 12 px muted section header. */
export function SectionLabel({ children, style }: SectionLabelProps) {
  return (
    <Text variant="label" accessibilityRole="header" style={style}>
      {children}
    </Text>
  );
}
