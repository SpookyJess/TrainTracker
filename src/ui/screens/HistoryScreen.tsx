import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ListRow, SectionLabel, Text } from '../components';
import { Calendar } from '../history/Calendar';
import {
  compareMonths,
  monthCount,
  monthOf,
  sessionDay,
  sessionName,
  sessionSubtitle,
  shiftMonth,
  type YearMonth,
} from '../history/logic';
import { useHistory } from '../hooks/useHistory';
import { useLocale } from '../LocaleProvider';
import { t } from '../strings';
import { useTheme } from '../theme';

/**
 * Historial: the month calendar (days in the color of what was trained) and the month's sessions, newest first.
 * Tapping a trained day scrolls to (and outlines) that day's session; tapping a session opens
 * it for editing.
 */
export function HistoryScreen() {
  // Re-render in a new language at once (see i18n.ts).
  useLocale();
  const router = useRouter();
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const today = new Date();
  const [month, setMonth] = useState<YearMonth>(() => monthOf(today));
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const history = useHistory(month.year, month.month);
  const data = history.data;

  const scroll = useRef<ScrollViewInstance>(null);
  const listY = useRef(0);
  const rowY = useRef(new Map<number, number>());

  const changeMonth = (delta: number) => {
    setSelectedDay(null);
    rowY.current.clear();
    setMonth((m) => shiftMonth(m, delta));
  };

  const selectDay = (day: number) => {
    setSelectedDay(day);
    // Sessions run newest first, so this is the day's latest one.
    const first = data?.sessions.find((s) => sessionDay(s) === day);
    const y = first ? rowY.current.get(first.id) : undefined;
    if (y !== undefined) {
      scroll.current?.scrollTo({ y: Math.max(0, listY.current + y - space.md), animated: true });
    }
  };

  const atCurrentMonth = compareMonths(month, monthOf(today)) >= 0;

  return (
    <ScrollView
      ref={scroll}
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + space.sm,
        paddingBottom: space.lg,
        paddingHorizontal: space.lg,
        gap: space.md,
      }}
    >
      <Text variant="title" accessibilityRole="header" style={{ paddingTop: 8 }}>
        {t('history.title')}
      </Text>

      <Calendar
        month={month}
        trainedDays={data?.days ?? []}
        dayFamilies={data?.dayFamilies ?? {}}
        today={today}
        footer={data ? monthCount(data.sessions.length, month.month) : undefined}
        nextDisabled={atCurrentMonth}
        onPrev={() => changeMonth(-1)}
        onNext={() => changeMonth(1)}
        onSelectDay={selectDay}
      />

      {history.error ? (
        <Text muted selectable>
          {history.error.message}
        </Text>
      ) : null}

      {data ? (
        <View
          style={{ gap: 10 }}
          onLayout={(e) => {
            listY.current = e.nativeEvent.layout.y;
          }}
        >
          <SectionLabel style={{ marginTop: space.xs }}>{t('history.sessions')}</SectionLabel>
          {data.sessions.length === 0 ? <Text muted>{t('history.empty')}</Text> : null}
          {data.sessions.map((s) => {
            const highlighted = selectedDay !== null && sessionDay(s) === selectedDay;
            return (
              <View
                key={s.id}
                onLayout={(e) => {
                  rowY.current.set(s.id, e.nativeEvent.layout.y);
                }}
              >
                <ListRow
                  condensed
                  family={s.family}
                  title={sessionName(s.name)}
                  subtitle={sessionSubtitle(s)}
                  onPress={() => router.push(`/sesion/${s.id}`)}
                  // The thicker border eats into the padding so the row does not grow.
                  style={
                    highlighted
                      ? {
                          borderColor: colors.ink,
                          borderWidth: 2,
                          paddingVertical: space.md - 2,
                          paddingLeft: (s.family ? 10 : space.lg) - 2,
                          paddingRight: space.md - 2,
                        }
                      : undefined
                  }
                />
              </View>
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}
