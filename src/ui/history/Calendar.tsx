import { Pressable, View } from 'react-native';

import { Icon, Text } from '../components';
import { t, type StringKey } from '../strings';
import { useTheme } from '../theme';
import { monthGrid, monthName, monthTitle, type YearMonth } from './logic';

/** Header letters, Monday first (L M X J V S D). */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const DOT = 36;

export interface CalendarProps {
  month: YearMonth;
  /** Days of `month` with a finished workout. */
  trainedDays: number[];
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
 * Month calendar (mockup "Historial"): arrows and month name, L–D header, trained days with a
 * lime fill and today with an outline. Only trained days can be tapped.
 */
export function Calendar({
  month,
  trainedDays,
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
      <Pressable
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
          backgroundColor: pressed ? colors.surface2 : 'transparent',
          opacity: disabled ? 0.3 : 1,
        })}
      >
        <Icon name={dir === 'prev' ? 'back' : 'chevron'} color={colors.text} size={22} />
      </Pressable>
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
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow('prev')}
        <Text
          accessibilityRole="header"
          style={{ fontSize: font.size.bodyLarge, fontFamily: font.family.bold }}
        >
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
          <Text key={d} variant="label" style={{ flex: 1, textAlign: 'center', letterSpacing: 0 }}>
            {t(`date.weekdayShort.${d}` as StringKey)}
          </Text>
        ))}
      </View>

      {monthGrid(month).map((week, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {week.map((day, i) => {
            if (day === null) return <View key={`b${i}`} style={{ flex: 1, height: minTouch }} />;
            const isTrained = trained.has(day);
            const isToday = isThisMonth && day === todayDate;
            const future = new Date(month.year, month.month - 1, day).getTime() > startOfToday;
            const label = t(
              isTrained && isToday
                ? 'history.dayTrainedToday'
                : isTrained
                  ? 'history.dayTrained'
                  : isToday
                    ? 'history.dayToday'
                    : 'history.day',
              { day, month: name },
            );
            return (
              <Pressable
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
                      width: DOT,
                      height: DOT,
                      borderRadius: radius.pill,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isTrained ? colors.accent : 'transparent',
                      borderWidth: isToday ? 2 : 0,
                      borderColor: colors.text,
                      opacity: pressed ? 0.7 : 1,
                    }}
                  >
                    <Text
                      tabular
                      style={{
                        fontSize: 14,
                        fontFamily: isTrained ? font.family.bold : font.family.medium,
                        color: isTrained ? colors.onAccent : future ? colors.muted : colors.text,
                      }}
                    >
                      {day}
                    </Text>
                  </View>
                )}
              </Pressable>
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
