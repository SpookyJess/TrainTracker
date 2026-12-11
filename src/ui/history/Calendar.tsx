import { View } from 'react-native';

import type { MovementFamily } from '../../domain/families';
import { Icon, Text } from '../components';
import { familyLabel } from '../format';
import { t, type StringKey } from '../strings';
import { useTheme } from '../theme';
import { monthGrid, monthName, monthTitle, type YearMonth } from './logic';
import { PressableScale } from '../components/PressableScale';

/** Header letters, Monday first (L M X J V S D). */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY = 38;

export interface CalendarProps {
  month: YearMonth;
  /** Days of `month` with a finished workout. */
  trainedDays: number[];
  /** The family of what was trained each day (its plate color fills the day). */
  dayFamilies: Partial<Record<number, MovementFamily>>;
  /** Today's local date, for the outline and for dimming future days. */
  today: Date;
  /** Footer text ("5 entrenos en diciembre"); hidden while undefined. */
  footer?: string;
  nextDisabled: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** A trained day was tapped. */
  onSelectDay: (day: number) => void;
}

/**
 * Month calendar: arrows and month name, L–D header, trained days filled with the plate color
 * of what was trained (iron when unknown) and today with an outline. Only trained days can be
 * tapped.
 */
export function Calendar({
  month,
  trainedDays,
  dayFamilies,
  today,
  footer,
  nextDisabled,
  onPrev,
  onNext,
  onSelectDay,
}: CalendarProps) {
  const { colors, radius, font, space, minTouch } = useTheme();
  const trained = new Set(trainedDays);
  const isThisMonth = today.getFullYear() === month.year && today.getMonth() + 1 === month.month;
  const todayDate = today.getDate();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const name = monthName(month.month);

  const arrow = (dir: 'prev' | 'next') => {
    const disabled = dir === 'next' && nextDisabled;
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t(dir === 'prev' ? 'history.prevMonth' : 'history.nextMonth')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={dir === 'prev' ? onPrev : onNext}
        hitSlop={4}
        style={({ pressed }) => ({
          width: minTouch,
          height: minTouch,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.button,
          backgroundColor: pressed ? colors.sunk : 'transparent',
          opacity: disabled ? 0.3 : 1,
        })}
      >
        <Icon name={dir === 'prev' ? 'back' : 'chevron'} color={colors.ink} size={22} />
      </PressableScale>
    );
  };

  return (
    <View
      style={{
        paddingTop: space.sm,
        paddingHorizontal: space.md,
        paddingBottom: 14,
        gap: 6,
        borderRadius: radius.card,
        borderCurve: 'continuous',
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow('prev')}
        <Text variant="heading" accessibilityRole="header">
          {monthTitle(month)}
        </Text>
        {arrow('next')}
      </View>

      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row' }}
      >
        {WEEKDAYS.map((d) => (
          <Text key={d} variant="label" style={{ flex: 1, textAlign: 'center' }}>
            {t(`date.weekdayShort.${d}` as StringKey)}
          </Text>
        ))}
      </View>

      {monthGrid(month).map((week, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {week.map((day, i) => {
            if (day === null) return <View key={`b${i}`} style={{ flex: 1, height: minTouch }} />;
            const isTrained = trained.has(day);
            const family = dayFamilies[day] ?? null;
            const isToday = isThisMonth && day === todayDate;
            const future = new Date(month.year, month.month - 1, day).getTime() > startOfToday;
            const base = t(
              isTrained && isToday
                ? 'history.dayTrainedToday'
                : isTrained
                  ? 'history.dayTrained'
                  : isToday
                    ? 'history.dayToday'
                    : 'history.day',
              { day, month: name },
            );
            const label =
              isTrained && family
                ? t('common.withFamily', { text: base, family: familyLabel(family) })
                : base;
            const fill = isTrained ? (family ? colors[family] : colors.ink) : 'transparent';
            const onFill = isTrained
              ? family
                ? colors.onPlate[family]
                : colors.bg
              : future
                ? colors.muted
                : colors.ink;
            return (
              <PressableScale
                key={day}
                accessibilityRole={isTrained ? 'button' : undefined}
                accessibilityLabel={label}
                disabled={!isTrained}
                onPress={() => onSelectDay(day)}
                style={{
                  flex: 1,
                  height: minTouch,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {({ pressed }) => (
                  <View
                    style={{
                      width: DAY,
                      height: DAY,
                      borderRadius: radius.row,
                      borderCurve: 'continuous',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: fill,
                      borderWidth: isToday ? 2 : 0,
                      // A trained today keeps its color; the ring sits on the paper around it.
                      borderColor: isTrained ? colors.surface : colors.ink,
                      outlineWidth: isToday && isTrained ? 2 : 0,
                      outlineColor: colors.ink,
                      opacity: pressed ? 0.7 : 1,
                    }}
                  >
                    <Text
                      tabular
                      style={{
                        // 20 px bold is WCAG large text: white on the light green plate is 4.2:1.
                        fontSize: 20,
                        lineHeight: 24,
                        fontFamily: isTrained ? font.family.condBold : font.family.condSemibold,
                        color: onFill,
                      }}
                    >
                      {day}
                    </Text>
                  </View>
                )}
              </PressableScale>
            );
          })}
        </View>
      ))}

      {footer !== undefined ? (
        <Text variant="small" muted tabular style={{ paddingHorizontal: 2, paddingTop: 2 }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}
