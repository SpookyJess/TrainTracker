import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ActivityView, SportRef } from '../../services';
import { ActivitySheet } from '../activity';
import { ListRow, SectionLabel, Text } from '../components';
import { dayKey } from '../format';
import { Calendar } from '../history/Calendar';
import { DaySheet } from '../history/DaySheet';
import { Summary } from '../history/Summary';
import {
  canGoForward,
  monthCount,
  monthDayKey,
  monthOf,
  sessionName,
  sessionSubtitle,
  shiftMonth,
  type YearMonth,
} from '../history/logic';
import { useConsistency } from '../hooks/useConsistency';
import { useHistory } from '../hooks/useHistory';
import { useToday } from '../hooks/useToday';
import { useLocale } from '../LocaleProvider';
import { t } from '../strings';
import { useTheme } from '../theme';

interface ActivityTarget {
  day: string;
  initial?: ActivityView | SportRef;
}

/**
 * Historial: the month calendar (gym days in the color of what was trained, activities on the
 * white plate, plans as rings; up to 12 months ahead) and the month's sessions, newest first.
 * Tapping any day opens its day sheet (what was done, its plan, planning); tapping a session
 * opens it for editing.
 */
export function HistoryScreen() {
  // Re-render in a new language at once (see i18n.ts).
  useLocale();
  const router = useRouter();
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const [month, setMonth] = useState<YearMonth>(() => monthOf(today));
  const history = useHistory(month.year, month.month);
  const data = history.data;
  const consistency = useConsistency(dayKey(today));
  const reloadAll = () => {
    void history.reload();
    void consistency.reload();
  };

  // The day sheet keeps its day while it closes.
  const [daySheet, setDaySheet] = useState({ day: dayKey(today), open: false });
  const [activity, setActivity] = useState<ActivityTarget | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);

  return (
    <ScrollView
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

      <Summary data={consistency.data} />

      <Calendar
        month={month}
        days={data?.calendar ?? {}}
        today={today}
        footer={data ? monthCount(data.sessions.length, month.month) : undefined}
        nextDisabled={!canGoForward(month, monthOf(today))}
        onPrev={() => setMonth((m) => shiftMonth(m, -1))}
        onNext={() => setMonth((m) => shiftMonth(m, 1))}
        onSelectDay={(day) => setDaySheet({ day: monthDayKey(month, day), open: true })}
      />

      {history.error ? (
        <Text muted selectable>
          {history.error.message}
        </Text>
      ) : null}

      {data ? (
        <View style={{ gap: 10 }}>
          <SectionLabel style={{ marginTop: space.xs }}>{t('history.sessions')}</SectionLabel>
          {data.sessions.length === 0 ? <Text muted>{t('history.empty')}</Text> : null}
          {data.sessions.map((s) => (
            <ListRow
              key={s.id}
              condensed
              family={s.family}
              title={sessionName(s.name)}
              subtitle={sessionSubtitle(s)}
              onPress={() => router.push(`/sesion/${s.id}`)}
            />
          ))}
        </View>
      ) : null}

      <DaySheet
        visible={daySheet.open}
        day={daySheet.day}
        onClose={() => setDaySheet((s) => ({ ...s, open: false }))}
        onChanged={reloadAll}
        onOpenSession={(id) => router.push(`/sesion/${id}`)}
        onOpenActivity={(day, initial) => {
          setActivity({ day, initial });
          setActivityOpen(true);
        }}
      />
      {activity ? (
        <ActivitySheet
          visible={activityOpen}
          day={activity.day}
          initial={activity.initial}
          onClose={() => setActivityOpen(false)}
          onSaved={reloadAll}
        />
      ) : null}
    </ScrollView>
  );
}
