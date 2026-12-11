import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { routineFamily, type RoutineSummary, type WorkoutView } from '../../services';
import { Button, Card, ExerciseIcon, ListRow, Screen, SectionLabel, Text } from '../components';
import {
  dayKey,
  familyLabel,
  inlineText,
  lastDoneInline,
  lastDoneLabel,
  longDate,
  metaText,
  weekOf,
} from '../format';
import { useActiveWorkout, useStartWorkout } from '../hooks/useActiveWorkout';
import { useRoutines } from '../hooks/useRoutines';
import { useTrainedDays } from '../hooks/useTrainedDays';
import { useLocale } from '../LocaleProvider';
import { t, tCount, type StringKey } from '../strings';
import { useTheme } from '../theme';
import { PressableScale } from '../components/PressableScale';

/**
 * Inicio (mockup "R-Inicio"): the date and today's routine as the headline, its block with the
 * family rim, its first pictograms and "Empezar entreno"; the week as a rack of seven plates in
 * the color of what was trained; and the other routines, each with its family notch.
 */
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

  const headline = loading
    ? ''
    : workout
      ? t('home.activeLabel')
      : next
        ? t('home.headline', { name: inlineText(next.name) })
        : t('home.emptyTitle');

  return (
    <Screen contentStyle={{ paddingHorizontal: 20, gap: 22 }}>
      <View style={{ gap: 2, paddingTop: 12 }}>
        <Text muted>{longDate(now)}</Text>
        <Text variant="headline" accessibilityRole="header">
          {headline}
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
          disabled={starter.starting}
        />
      ) : (
        <EmptyCard
          onCreate={() => router.push('/rutina/nueva')}
          onFree={starter.startFree}
          disabled={starter.starting}
        />
      )}

      <WeekRack todayKey={todayKey} now={now} />

      {others.length > 0 ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SectionLabel style={{ flex: 1 }}>{t('home.otherRoutines')}</SectionLabel>
            {workout ? null : (
              <TextLink
                label={t('home.freeWorkout')}
                onPress={starter.startFree}
                disabled={starter.starting}
              />
            )}
          </View>
          {others.map((r) => (
            <ListRow
              key={r.id}
              condensed
              family={r.family}
              title={r.name}
              subtitle={metaText([
                tCount('count.exercises', r.exerciseCount),
                lastDoneLabel(r.lastDoneAt, now),
              ])}
              onPress={() => router.push(`/rutina/${r.id}`)}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

/** A plain text action (muted 15/600) with a 44 px touch area. */
function TextLink({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { font, minTouch } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        minHeight: minTouch,
        justifyContent: 'center',
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}
    >
      <Text muted style={{ fontFamily: font.family.semibold }}>
        {label}
      </Text>
    </PressableScale>
  );
}

function NextCard({
  routine,
  now,
  onStart,
  disabled,
}: {
  routine: RoutineSummary;
  now: Date;
  onStart: () => void;
  disabled: boolean;
}) {
  const { font, space } = useTheme();
  const count = tCount('count.exercises', routine.exerciseCount);
  const meta = routine.lastDoneAt
    ? t('home.nextMeta', { count, when: lastDoneInline(routine.lastDoneAt, now) })
    : t('home.nextMetaNever', { count });
  const more = routine.exerciseCount - routine.preview.length;
  return (
    <Card family={routine.family} style={{ gap: 14 }}>
      {routine.preview.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          {routine.preview.map((e) => (
            <ExerciseIcon key={e.id} exercise={e} size={52} />
          ))}
          {more > 0 ? (
            <Text muted style={{ fontFamily: font.family.semibold }}>
              {t('home.moreExercises', { n: more })}
            </Text>
          ) : null}
        </View>
      ) : null}
      <Text muted style={{ lineHeight: 21 }}>
        {meta}
      </Text>
      <Button label={t('home.start')} icon="play" onPress={onStart} disabled={disabled} />
    </Card>
  );
}

function ActiveCard({ workout, onContinue }: { workout: WorkoutView; onContinue: () => void }) {
  const family = routineFamily(workout.exercises.map((e) => e.muscleGroup));
  return (
    <Card family={family} style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Text variant="rowTitle">{workout.routineName ?? t('workout.free')}</Text>
        <Text muted tabular>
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
    <Card style={{ gap: 14 }}>
      <Text muted style={{ lineHeight: 21 }}>
        {t('home.emptyBody')}
      </Text>
      <Button label={t('home.createRoutine')} icon="plus" onPress={onCreate} />
      <Button label={t('home.freeWorkout')} variant="ghost" onPress={onFree} disabled={disabled} />
    </Card>
  );
}

/** "Esta semana": Monday to Sunday as a rack, each trained day a plate in its family color. */
function WeekRack({ todayKey, now }: { todayKey: string; now: Date }) {
  const { colors, font, radius } = useTheme();
  // Recomputed only when the day changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const week = useMemo(() => weekOf(now), [todayKey]);
  const trained = useTrainedDays(week[0].date, week[6].date);
  const days = new Map(
    (trained.data ?? []).filter((d) => d.gym).map((d) => [d.day, d.family] as const),
  );
  const count = week.filter((d) => days.has(d.key)).length;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <SectionLabel style={{ flex: 1 }}>{t('home.week')}</SectionLabel>
        <Text muted tabular style={{ fontFamily: font.family.semibold }}>
          {tCount('count.workouts', count)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {week.map((d) => {
          const isTrained = days.has(d.key);
          const family = days.get(d.key) ?? null;
          const isToday = d.key === todayKey;
          const weekday = d.date.getDay();
          const name = `${t(`date.weekday.${weekday}` as StringKey)} ${d.date.getDate()}`;
          const trainedLabel = t('home.dayTrained', { day: name });
          const label = isTrained
            ? family
              ? t('common.withFamily', { text: trainedLabel, family: familyLabel(family) })
              : trainedLabel
            : isToday
              ? t('home.dayToday', { day: name })
              : name;
          return (
            <View
              key={d.key}
              accessible
              accessibilityLabel={label}
              style={{ alignItems: 'center', gap: 6 }}
            >
              <View
                style={{
                  width: 30,
                  height: 46,
                  borderRadius: radius.row - 2,
                  borderCurve: 'continuous',
                  backgroundColor: isTrained
                    ? family
                      ? colors[family]
                      : colors.ink
                    : isToday
                      ? 'transparent'
                      : colors.sunk,
                  borderWidth: isToday && !isTrained ? 2 : 0,
                  borderColor: colors.ink,
                }}
              />
              <Text
                tabular
                muted={!isToday}
                style={{ fontSize: font.size.label, fontFamily: font.family.semibold }}
              >
                {`${t(`date.weekdayShort.${weekday}` as StringKey)} ${d.date.getDate()}`}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
