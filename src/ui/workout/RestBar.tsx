import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { RestTimer } from '../../services';
import { Text } from '../components';
import { useSecondsLeft } from '../hooks/useClock';
import { t } from '../strings';
import { useTheme } from '../theme';
import { formatClock, restFraction } from './logic';

export interface RestBarProps {
  timer: RestTimer;
  onAdd: () => void;
  /** Countdown reached 0; `seen` is false if it was already over when first shown. */
  onEnded: (endsAt: string, seen: boolean) => void;
  /** Tap on the countdown ends the rest early. */
  onSkip: () => void;
}

/** "Descanso 1:12 [progress] +15 s" on surface2, as in the mockup. Recomputed from endsAt. */
export function RestBar({ timer, onAdd, onEnded, onSkip }: RestBarProps) {
  const { colors, radius, font, space, minTouch } = useTheme();
  const left = useSecondsLeft(timer.endsAt);
  const seen = useRef(false);

  useEffect(() => {
    if (left > 0) {
      seen.current = true;
      return;
    }
    onEnded(timer.endsAt, seen.current);
  }, [left, timer.endsAt, onEnded]);

  const clock = formatClock(left);
  const fraction = restFraction(left, timer.totalS);
  return (
    <View
      style={{
        marginHorizontal: space.lg,
        marginTop: space.xs,
        marginBottom: space.md,
        paddingVertical: 6,
        paddingRight: 6,
        paddingLeft: space.lg,
        borderRadius: radius.card,
        borderCurve: 'continuous',
        backgroundColor: colors.surface2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('workout.restA11y', { time: clock })}
        accessibilityHint={t('workout.skipRest')}
        onLongPress={onSkip}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: minTouch }}
      >
        <Text variant="small" muted>
          {t('workout.rest')}
        </Text>
        <Text
          tabular
          style={{ fontSize: font.size.symbol, fontFamily: font.family.bold, minWidth: 52 }}
        >
          {clock}
        </Text>
      </Pressable>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border }}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${fraction * 100}%`,
            borderRadius: 3,
            backgroundColor: colors.accent,
          }}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('workout.addRestA11y')}
        onPress={onAdd}
        style={({ pressed }) => ({
          height: minTouch,
          minWidth: 56,
          paddingHorizontal: 10,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.button,
          backgroundColor: pressed ? colors.border : 'transparent',
        })}
      >
        <Text style={{ fontSize: 14, fontFamily: font.family.semibold }}>
          {t('workout.addRest')}
        </Text>
      </Pressable>
    </View>
  );
}
