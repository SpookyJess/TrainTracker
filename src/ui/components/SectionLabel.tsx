import type { StyleProp, TextStyle } from 'react-native';

import { Text } from './Text';

export interface SectionLabelProps {
  children: string;
  style?: StyleProp<TextStyle>;
}

/** Block heading in sentence case: "Esta semana", condensed 24/600 in ink. */
export function SectionLabel({ children, style }: SectionLabelProps) {
  return (
    <Text variant="heading" accessibilityRole="header" style={style}>
      {children}
    </Text>
  );
}
