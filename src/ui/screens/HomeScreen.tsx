import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  routineFamily,
  type Consistency,
  type PlanView,
  type RoutineSummary,
  type SportRef,
  type TrainedDay,
  type WorkoutView,
} from '../../services';
import { ActivitySheet, SportIcon } from '../activity';
import { Button, Card, ExerciseIcon, ListRow, Screen, SectionLabel, Text } from '../components';
import {
  dayKey,
  inlineText,
  lastDoneInline,
  lastDoneLabel,
  longDate,
  metaText,
  weekOf,
} from '../format';
import { successHaptic } from '../haptics';
import { lookColors } from '../history/Calendar';
import { dayLook, planErrorMessage, planTitle } from '../history/logic';
import {
  rackCalendarDay,
  rackDayLabel,
  showsTodayPlan,
  streakText,
  todayPlanButtons,
  weekProgressText,
} from '../home/logic';
import { useActiveWorkout, useStartWorkout } from '../hooks/useActiveWorkout';
import { useConsistency } from '../hooks/useConsistency';
import { usePlanActions, useTodayPlan } from '../hooks/usePlans';
import { useRoutines } from '../hooks/useRoutines';
import { useToday } from '../hooks/useToday';
import { useTrainedDays } from '../hooks/useTrainedDays';
import { useLocale } from '../LocaleProvider';
import { CARD_EXIT } from '../motion';
import { t, tCount, type StringKey } from '../strings';
import { useTheme } from '../theme';
import { PressableScale } from '../components/PressableScale';

/**
 * Inicio (mockup "R-Inicio"): the date and today's routine as the headline. A pending plan for
 * today ("Hoy toca") comes first: a routine plan with "Empezar entreno", "Ya lo hice" and "Hoy
 * no", a sport plan with "Apuntar" and "Hoy no"; without one, the next routine in rotation with
 * "Empezar entreno". Then the week as a rack of seven plates (gym days in the color of what was
 * trained, activities on the white plate, plans as rings) with "2 de 3" and the streak,
 * "Apuntar actividad", and the other routines, each with its family notch. Everything reloads
 * on focus, so changes made in Historial show on coming back.
 */
export function HomeScreen() {
  const router = useRouter();
  // Re-render in a new language at once (see i18n.ts).
  useLocale();
  const now = useToday();
  const todayKey = dayKey(now);
  const routines = useRoutines();
  const active = useActiveWorkout();
  const starter = useStartWorkout();
  const todayPlan = useTodayPlan(todayKey);
  const consistency = useConsistency(todayKey);
  // Recomputed only when the day changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const week = useMemo(() => weekOf(now), [todayKey]);
  const trained = useTrainedDays(week[0].date, week[6].date);
  const planActions = usePlanActions();

  // "Hoy no" hides the card at once (it fades out) while the write goes through.
  const [dismissed, setDismissed] = useState<number | null>(null);
  // Back on this screen the plan's status is current: forget the optimistic hide.
  useFocusEffect(useCallback(() => setDismissed(null), []));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [activityInitial, setActivityInitial] = useState<SportRef | undefined>(undefined);
  const [activityOpen, setActivityOpen] = useState(false);

  const reloadPlan = todayPlan.reload;
  const reloadTrained = trained.reload;
  const reloadConsistency = consistency.reload;
  /** The card, the week rack and the streak after a plan or activity change. */
  const refresh = useCallback(
    () => Promise.all([reloadPlan(), reloadTrained(), reloadConsistency()]),
    [reloadPlan, reloadTrained, reloadConsistency],
  );

  /** Runs a plan write, then refreshes; explains what went wrong. */
  const runPlanWrite = async (
    write: () => Promise<unknown>,
    onWritten?: () => void,
  ): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      await write();
      onWritten?.();
      await refresh();
      return true;
    } catch (e) {
      Alert.alert(t('common.error'), planErrorMessage(e));
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const openActivity = (initial?: SportRef) => {
    setActivityInitial(initial);
    setActivityOpen(true);
  };

  const workout = active.data ?? null;
  const loading =
    routines.data === undefined ||
    active.data === undefined ||
    (todayPlan.data === undefined && !todayPlan.error);
  const plan = showsTodayPlan(todayPlan.data, !!workout, dismissed) ? todayPlan.data : null;
  const next = routines.data?.next ?? null;
  const featured = workout
    ? null
    : plan
      ? plan.kind === 'routine'
        ? plan.routineId
        : null
      : (next?.id ?? null);
  const others = (routines.data?.routines ?? []).filter((r) => r.id !== featured);
  const planRoutine =
    plan?.routineId != null
      ? (routines.data?.routines.find((r) => r.id === plan.routineId) ?? null)
      : null;

  const headline = loading
    ? ''
    : workout
      ? t('home.activeLabel')
      : plan
        ? t('home.headline', { name: inlineText(planTitle(plan)) })
        : next
          ? t('home.headline', { name: inlineText(next.name) })
          : t('home.emptyTitle');

  const error = routines.error ?? active.error ?? todayPlan.error;

  return (
    <Screen contentStyle={{ paddingHorizontal: 20, gap: 22 }}>
      <View style={{ gap: 2, paddingTop: 12 }}>
        <Text muted>{longDate(now)}</Text>
        <Text variant="headline" accessibilityRole="header">
          {headline}
        </Text>
      </View>

      {error ? (
        <Text muted selectable>
          {error.message}
        </Text>
      ) : null}

      {loading ? null : workout ? (
        <ActiveCard workout={workout} onContinue={starter.continueWorkout} />
      ) : plan ? (
        <Animated.View key={`plan-${plan.id}`} exiting={CARD_EXIT}>
          <PlanCard
            plan={plan}
            routine={planRoutine}
            now={now}
            disabled={busy || starter.starting}
            onStart={() => {
              if (plan.routineId !== null) starter.startRoutine(plan.routineId);
            }}
            onLog={() => openActivity(plan.sport ?? undefined)}
            onDone={() => void runPlanWrite(() => planActions.markDone(todayKey), successHaptic)}
            onSkip={() => {
              const id = plan.id;
              setDismissed(id);
              // Done or failed, the plan's own status decides from here: skipped is not
              // pending, so the card stays away until it is pending again (undo, Cambiar).
              void runPlanWrite(() => planActions.skip(todayKey)).then(() => setDismissed(null));
            }}
          />
        </Animated.View>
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

      <View style={{ gap: 14 }}>
        <WeekRack
          week={week}
          todayKey={todayKey}
          days={trained.data}
          consistency={consistency.data}
        />
        <Button
          label={t('activity.logTitle')}
          icon="plus"
          variant="ghost"
          onPress={() => openActivity()}
        />
      </View>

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

      <ActivitySheet
        visible={activityOpen}
        day={todayKey}
        initial={activityInitial}
        onClose={() => setActivityOpen(false)}
        onSaved={() => void refresh()}
      />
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

/** A routine's first pictograms and "6 ejercicios. La última vez fue el martes." */
function RoutineBlock({ routine, now }: { routine: RoutineSummary; now: Date }) {
  const { font, space } = useTheme();
  const count = tCount('count.exercises', routine.exerciseCount);
  const meta = routine.lastDoneAt
    ? t('home.nextMeta', { count, when: lastDoneInline(routine.lastDoneAt, now) })
    : t('home.nextMetaNever', { count });
  const more = routine.exerciseCount - routine.preview.length;
  return (
    <>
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
    </>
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
  return (
    <Card family={routine.family} style={{ gap: 14 }}>
      <RoutineBlock routine={routine} now={now} />
      <Button label={t('home.start')} icon="play" onPress={onStart} disabled={disabled} />
    </Card>
  );
}

/**
 * "Hoy toca" for today's pending plan. A routine plan: its pictograms, "Empezar entreno", then
 * "Ya lo hice" and "Hoy no". A sport plan: its pictogram, "Apuntar" and "Hoy no".
 */
function PlanCard({
  plan,
  routine,
  now,
  disabled,
  onStart,
  onLog,
  onDone,
  onSkip,
}: {
  plan: PlanView;
  /** The planned routine's summary, when it is in the list. */
  routine: RoutineSummary | null;
  now: Date;
  disabled: boolean;
  onStart: () => void;
  onLog: () => void;
  onDone: () => void;
  onSkip: () => void;
}) {
  const buttons = todayPlanButtons(plan);
  return (
    <Card family={plan.kind === 'routine' ? plan.family : null} style={{ gap: 14 }}>
      {plan.kind === 'sport' && plan.sport ? (
        <SportIcon sport={plan.sport.sport} size={52} />
      ) : routine ? (
        <RoutineBlock routine={routine} now={now} />
      ) : plan.exerciseCount > 0 ? (
        <Text muted>{tCount('count.exercises', plan.exerciseCount)}</Text>
      ) : null}
      {buttons.primary === 'start' ? (
        <Button label={t('home.start')} icon="play" onPress={onStart} disabled={disabled} />
      ) : buttons.primary === 'log' ? (
        <Button label={t('plan.log')} icon="plus" onPress={onLog} disabled={disabled} />
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 32 }}>
        {buttons.secondary.map((b) => (
          <TextLink
            key={b}
            label={b === 'done' ? t('plan.done') : t('plan.skipToday')}
            onPress={b === 'done' ? onDone : onSkip}
            disabled={disabled}
          />
        ))}
      </View>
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

/**
 * "Esta semana": Monday to Sunday as a rack, each day drawn like the calendar (a gym day in its
 * family's plate color, an activity day on the white plate, a plan as a ring), with "2 de 3"
 * (trained days of the weekly goal) and the streak.
 */
function WeekRack({
  week,
  todayKey,
  days,
  consistency,
}: {
  week: { key: string; date: Date }[];
  todayKey: string;
  days: TrainedDay[] | undefined;
  consistency: Consistency | undefined;
}) {
  const { colors, font, radius } = useTheme();
  const byDay = new Map((days ?? []).map((d) => [d.day, d] as const));
  const streak = consistency ? streakText(consistency.streak.current) : null;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <SectionLabel style={{ flex: 1 }}>{t('home.week')}</SectionLabel>
        {consistency ? (
          <Text
            muted
            tabular
            accessibilityLabel={t('home.weekProgressA11y', {
              days: consistency.week.days,
              goal: consistency.week.goal,
            })}
            style={{ fontFamily: font.family.semibold }}
          >
            {weekProgressText(consistency.week.days, consistency.week.goal)}
          </Text>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {week.map((d) => {
          const day = rackCalendarDay(byDay.get(d.key));
          const look = dayLook(day);
          const c = lookColors(look, colors);
          const marked = look.fill !== null || look.ring !== null;
          const isToday = d.key === todayKey;
          const weekday = d.date.getDay();
          const name = `${t(`date.weekday.${weekday}` as StringKey)} ${d.date.getDate()}`;
          return (
            <View
              key={d.key}
              accessible
              accessibilityLabel={rackDayLabel(name, day, isToday)}
              style={{ alignItems: 'center', gap: 6 }}
            >
              <View
                style={{
                  width: 30,
                  height: 46,
                  borderRadius: radius.row - 2,
                  borderCurve: 'continuous',
                  backgroundColor: marked || isToday ? c.fill : colors.sunk,
                  // A plan is a 2 px ring, the white plate keeps its ink rim; today is an ink
                  // border on a plain day, else an outline just outside the plate.
                  borderWidth: c.ring
                    ? 2
                    : look.fill === 'white'
                      ? 1.5
                      : isToday && !marked
                        ? 2
                        : 0,
                  borderColor: c.ring ?? colors.ink,
                  outlineWidth: isToday && marked ? 2 : 0,
                  outlineOffset: 2,
                  outlineColor: colors.ink,
                }}
              >
                {look.dot ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: 4,
                      alignSelf: 'center',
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
      {streak ? (
        <Text muted tabular style={{ fontFamily: font.family.semibold }}>
          {streak}
        </Text>
      ) : null}
    </View>
  );
}
