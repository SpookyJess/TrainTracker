import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import type { RoutineSummary, WorkoutView } from '../../services';
import { Button, Card, ListRow, Screen, SectionLabel, Text } from '../components';
import { dayKey, lastDoneInline, longDate, weekOf } from '../format';
import { useActiveWorkout, useStartWorkout } from '../hooks/useActiveWorkout';
import { useRoutines } from '../hooks/useRoutines';
import { useTrainedDays } from '../hooks/useTrainedDays';
import { useLocale } from '../LocaleProvider';
import { t, tCount, type StringKey } from '../strings';
import { useTheme } from '../theme';

export function HomeScreen() {
  const router = useRouter();
  // Re-render in a new language at once (see i18n.ts).
  useLocale();
  const now = new Date();
  const todayKey = dayKey(now);
  const routines = useRoutines();
  const active = useActiveWorkout();
  const starter = useStartWorkout();

  const loading = routines.data === undefined || active.data === undefined;
  const next = routines.data?.next ?? null;
  const workout = active.data ?? null;
  const others = (routines.data?.routines ?? []).filter((r) => workout || r.id !== next?.id);

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <Text variant="small" muted>
          {longDate(now)}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {t('home.title')}
        </Text>
      </View>

      {routines.error || active.error ? (
        <Text muted selectable>
          {(routines.error ?? active.error)?.message}
        </Text>
      ) : null}

      {loading ? null : workout ? (
        <ActiveCard workout={workout} onContinue={starter.continueWorkout} />
      ) : next ? (
        <NextCard
          routine={next}
          now={now}
          onStart={() => starter.startRoutine(next.id)}
          onFree={starter.startFree}
          disabled={starter.starting}
        />
      ) : (
        <EmptyCard
          onCreate={() => router.push('/rutina/nueva')}
          onFree={starter.startFree}
          disabled={starter.starting}
        />
      )}

      <WeekCard todayKey={todayKey} now={now} />

      {others.length > 0 ? (
        <View style={{ gap: 10 }}>
          <SectionLabel>{t('home.otherRoutines')}</SectionLabel>
          {others.map((r) => (
            <ListRow
              key={r.id}
              title={r.name}
              subtitle={`${tCount('count.exercises', r.exerciseCount)} · ${lastDoneInline(r.lastDoneAt, now)}`}
              onPress={() => router.push(`/rutina/${r.id}`)}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function NextCard({
  routine,
  now,
  onStart,
  onFree,
  disabled,
}: {
  routine: RoutineSummary;
  now: Date;
  onStart: () => void;
  onFree: () => void;
  disabled: boolean;
}) {
  const meta = [
    tCount('count.exercises', routine.exerciseCount),
    routine.lastDoneAt
      ? t('home.lastDone', { when: lastDoneInline(routine.lastDoneAt, now) })
      : lastDoneInline(null, now),
  ].join(' · ');
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <SectionLabel>{t('home.nextLabel')}</SectionLabel>
        <Text variant="heading">{routine.name}</Text>
        <Text variant="small" muted>
          {meta}
        </Text>
      </View>
      <Button label={t('home.start')} icon="play" onPress={onStart} disabled={disabled} />
      <Button label={t('home.freeWorkout')} variant="ghost" onPress={onFree} disabled={disabled} />
    </Card>
  );
}

function ActiveCard({ workout, onContinue }: { workout: WorkoutView; onContinue: () => void }) {
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <SectionLabel>{t('home.activeLabel')}</SectionLabel>
        <Text variant="heading">{workout.routineName ?? t('workout.free')}</Text>
        <Text variant="small" muted tabular>
          {t('home.activeProgress', { done: workout.completedSets, total: workout.totalSets })}
        </Text>
      </View>
      <Button label={t('home.continue')} icon="play" onPress={onContinue} />
    </Card>
  );
}

function EmptyCard({
  onCreate,
  onFree,
  disabled,
}: {
  onCreate: () => void;
  onFree: () => void;
  disabled: boolean;
}) {
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <SectionLabel>{t('home.emptyLabel')}</SectionLabel>
        <Text variant="heading">{t('home.emptyTitle')}</Text>
        <Text variant="small" muted>
          {t('home.emptyBody')}
        </Text>
      </View>
      <Button label={t('home.createRoutine')} icon="plus" onPress={onCreate} />
      <Button label={t('home.freeWorkout')} variant="ghost" onPress={onFree} disabled={disabled} />
    </Card>
  );
}

function WeekCard({ todayKey, now }: { todayKey: string; now: Date }) {
  const { colors, font } = useTheme();
  // Recomputed only when the day changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const week = useMemo(() => weekOf(now), [todayKey]);
  const trained = useTrainedDays(week[0].date, week[6].date);
  const days = new Set(trained.data ?? []);
  const count = week.filter((d) => days.has(d.key)).length;

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionLabel>{t('home.week')}</SectionLabel>
        <Text variant="small" muted tabular>
          {tCount('count.workouts', count)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {week.map((d) => {
          const isTrained = days.has(d.key);
          const isToday = d.key === todayKey;
          const weekday = d.date.getDay();
          const name = `${t(`date.weekday.${weekday}` as StringKey)} ${d.date.getDate()}`;
          const label = isTrained
            ? t('home.dayTrained', { day: name })
            : isToday
              ? t('home.dayToday', { day: name })
              : name;
          return (
            <View
              key={d.key}
              accessible
              accessibilityLabel={label}
              style={{ alignItems: 'center', gap: 6, flex: 1 }}
            >
              <Text variant="small" muted>
                {t(`date.weekdayShort.${weekday}` as StringKey)}
              </Text>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isTrained ? colors.accent : 'transparent',
                  borderWidth: isToday && !isTrained ? 2 : 0,
                  borderColor: colors.text,
                }}
              >
                <Text
                  tabular
                  style={{
                    fontFamily: font.family.bold,
                    color: isTrained ? colors.onAccent : colors.text,
                  }}
                >
                  {d.date.getDate()}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}
