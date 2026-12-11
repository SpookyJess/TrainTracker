import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { MonthCalendar } from '../../services';
import { Icon, Text } from '../components';
import { PressableScale } from '../components/PressableScale';
import { t, type StringKey } from '../strings';
import { useTheme, type ThemeColors } from '../theme';
import {
  dayA11yLabel,
  dayLook,
  monthGrid,
  monthTitle,
  type DayLook,
  type YearMonth,
} from './logic';

/** Header letters, Monday first (L M X J V S D). */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
/** The day's square; its cell is the full minimum touch size around it. */
export const DAY = 38;

export interface CalendarProps {
  month: YearMonth;
  /** How each day of `month` looks (gym, activity, plan); missing days are empty. */
  days: MonthCalendar;
  /** Today's local date, for the outline and for dimming future days. */
  today: Date;
  /** Footer text ("5 entrenos en diciembre"); hidden while undefined. */
  footer?: string;
  prevDisabled?: boolean;
  nextDisabled: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** A day was tapped (every day can be). */
  onSelectDay: (day: number) => void;
}

/** Arrows around the month's name. */
export function MonthNav({
  month,
  prevDisabled = false,
  nextDisabled,
  onPrev,
  onNext,
}: Pick<CalendarProps, 'month' | 'prevDisabled' | 'nextDisabled' | 'onPrev' | 'onNext'>) {
  const { colors, radius, minTouch } = useTheme();
  const arrow = (dir: 'prev' | 'next') => {
    const disabled = dir === 'next' ? nextDisabled : prevDisabled;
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
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {arrow('prev')}
      <Text variant="heading" accessibilityRole="header">
        {monthTitle(month)}
      </Text>
      {arrow('next')}
    </View>
  );
}

/** L–D letters (hidden from screen readers: each day's label says its date). */
export function WeekdayRow() {
  return (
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
  );
}

/** The month as rows of seven cells of the minimum touch height; blanks keep the size. */
export function MonthRows({
  month,
  renderDay,
}: {
  month: YearMonth;
  renderDay: (day: number) => ReactNode;
}) {
  const { minTouch } = useTheme();
  return monthGrid(month).map((week, w) => (
    <View key={w} style={{ flexDirection: 'row' }}>
      {week.map((day, i) => (
        <View key={day ?? `b${i}`} style={{ flex: 1, height: minTouch }}>
          {day === null ? null : renderDay(day)}
        </View>
      ))}
    </View>
  ));
}

/**
 * Month calendar: arrows and month name, L–D header and the days. A gym day is filled with the
 * plate color of what was trained (iron when unknown), with a small white dot when there was
 * also an activity; an activity-only day is the white plate; a pending plan is a ring in its
 * color (ink for a sport) and a missed one a muted ring; today has an outline. Every day can be
 * tapped.
 */
export function Calendar({
  month,
  days,
  today,
  footer,
  prevDisabled,
  nextDisabled,
  onPrev,
  onNext,
  onSelectDay,
}: CalendarProps) {
  const { colors, radius, space } = useTheme();
  const isThisMonth = today.getFullYear() === month.year && today.getMonth() + 1 === month.month;
  const todayDate = today.getDate();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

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
      <MonthNav
        month={month}
        prevDisabled={prevDisabled}
        nextDisabled={nextDisabled}
        onPrev={onPrev}
        onNext={onNext}
      />
      <WeekdayRow />
      <MonthRows
        month={month}
        renderDay={(day) => {
          const isToday = isThisMonth && day === todayDate;
          const future = new Date(month.year, month.month - 1, day).getTime() > startOfToday;
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={dayA11yLabel(month, day, days[day], isToday)}
              onPress={() => onSelectDay(day)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              {({ pressed }) => (
                <DayMark
                  day={day}
                  look={dayLook(days[day])}
                  isToday={isToday}
                  future={future}
                  pressed={pressed}
                />
              )}
            </PressableScale>
          );
        }}
      />

      {footer !== undefined ? (
        <Text variant="small" muted tabular style={{ paddingHorizontal: 2, paddingTop: 2 }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

interface DayMarkProps {
  day: number;
  look: DayLook;
  isToday: boolean;
  future: boolean;
  pressed: boolean;
}

/**
 * The colors of a day's look: its fill (transparent when none), its ring (null when none) and
 * the text drawn on it. Shared by the calendar and Inicio's week rack so both read the same.
 */
export function lookColors(
  { fill, ring }: DayLook,
  colors: ThemeColors,
  future = false,
): { fill: string; ring: string | null; text: string } {
  return {
    fill:
      fill === null
        ? 'transparent'
        : fill === 'iron'
          ? colors.ink
          : fill === 'white'
            ? colors.plateWhite
            : colors[fill],
    ring:
      ring === null
        ? null
        : ring === 'ink'
          ? colors.ink
          : ring === 'muted'
            ? colors.muted
            : colors[ring],
    text:
      fill === null
        ? future && ring === null
          ? colors.muted
          : colors.ink
        : fill === 'iron'
          ? colors.bg
          : fill === 'white'
            ? colors.onPlateWhite
            : colors.onPlate[fill],
  };
}

/** One day's square: fill, ring, activity dot and today's outline (see dayLook). */
function DayMark({ day, look, isToday, future, pressed }: DayMarkProps) {
  const { colors, radius, font } = useTheme();
  const { fill, ring, dot } = look;
  const { fill: fillColor, ring: ringColor, text: textColor } = lookColors(look, colors, future);
  const marked = fill !== null || ring !== null;
  // The white plate keeps its ink rim; a plan is a 2 px ring. Today: an ink border on a plain
  // day, else an outline just outside the mark so the mark keeps its look.
  const borderWidth = ringColor ? 2 : fill === 'white' ? 1.5 : isToday && !marked ? 2 : 0;
  return (
    <View
      style={{
        width: DAY,
        height: DAY,
        borderRadius: radius.row,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: fillColor,
        borderWidth,
        borderColor: ringColor ?? colors.ink,
        outlineWidth: isToday && marked ? 2 : 0,
        outlineOffset: 2,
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
          fontFamily: fill !== null ? font.family.condBold : font.family.condSemibold,
          color: textColor,
        }}
      >
        {day}
      </Text>
      {dot ? (
        <View
          style={{
            position: 'absolute',
            top: 3,
            right: 3,
            width: 8,
            height: 8,
            borderRadius: radius.pill,
            backgroundColor: colors.plateWhite,
            borderWidth: 1,
            borderColor: colors.ink,
          }}
        />
      ) : null}
    </View>
  );
}
