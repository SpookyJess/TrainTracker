import type { ReactNode } from 'react';
import { View } from 'react-native';

import { t } from '../strings';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { PressableScale } from './PressableScale';

export interface BackHeaderProps {
  onBack: () => void;
  /** Small muted label after the arrow ("Estadísticas"); the screen's big title goes below. */
  label?: string;
  /** The left button's icon and label (default: back arrow, "Volver"). */
  icon?: IconName;
  backLabel?: string;
  /** Content on the right (e.g. a ⋯ or Guardar button). */
  right?: ReactNode;
}

/** Top row of a pushed screen: a 44 px back button, an optional label and optional actions. */
export function BackHeader({ onBack, label, icon = 'back', backLabel, right }: BackHeaderProps) {
  const { colors, radius, font, minTouch } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: minTouch }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={backLabel ?? t('common.back')}
        onPress={onBack}
        style={({ pressed }) => ({
          width: minTouch,
          height: minTouch,
          marginLeft: -10,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.button,
          backgroundColor: pressed ? colors.sunk : 'transparent',
        })}
      >
        <Icon name={icon} color={colors.ink} size={24} />
      </PressableScale>
      <Text
        muted
        numberOfLines={1}
        style={{ flex: 1, fontSize: font.size.bodyLarge, fontFamily: font.family.semibold }}
      >
        {label ?? ''}
      </Text>
      {right}
    </View>
  );
}
