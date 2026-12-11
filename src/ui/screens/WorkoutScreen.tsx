import { useKeepAwake } from 'expo-keep-awake';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, View, type AlertButton } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  exerciseName,
  groupFamily,
  type SetAdjustment,
  type SetKind,
  type SetValues,
  type SetView,
  type WorkoutExerciseView,
} from '../../services';
import {
  Button,
  Card,
  Icon,
  KeyboardScrollView,
  ListRow,
  OptionSheet,
  Screen,
  SectionLabel,
  showToast,
  Text,
  type SheetOption,
} from '../components';
import { LoadingScreen } from '../components/StatusScreen';
import { longDate } from '../format';
import { recordHaptic, successHaptic, tickHaptic } from '../haptics';
import { useSecondsSince } from '../hooks/useClock';
import { useWorkout } from '../hooks/useWorkout';
import { useLocale } from '../LocaleProvider';
import { newPickerRequest, takePickedExercises } from '../pickerSelection';
import { recordToastText } from '../stats/logic';
import { t } from '../strings';
import { CARD_ENTER, CARD_ENTER_REDUCED, CSS_EASE_OUT, duration, MARK_ENTER } from '../motion';
import { useTheme } from '../theme';
import { ExerciseCard } from '../workout/ExerciseCard';
import {
  currentExerciseId,
  editingSetId,
  exerciseAfterNext,
  finishSummary,
  formatClock,
  isLastPending,
  nextSubtitle,
} from '../workout/logic';
import { PressableScale } from '../components/PressableScale';

type Sheet =
  | { kind: 'set'; set: SetView; index: number }
  | { kind: 'exercise'; exercise: WorkoutExerciseView; index: number }
  | { kind: 'session' }
  | null;

export interface WorkoutScreenProps {
  /**
   * 'active' (default): the workout in progress. 'edit': the finished session `workoutId`,
   * opened from Historial to correct it: its date instead of the clock, no Siguiente or
   * Terminar, no keep-awake, no adding exercises, and "Borrar sesión" in the ⋯ menu.
   */
  mode?: 'active' | 'edit';
  workoutId?: number;
}

/**
 * Workout in progress (mockup "R-Entreno"): header with the running time and Terminar, a
 * segmented progress bar, the current exercise card and the "Siguiente" list. Sets come prefilled, a tapped
 * row is edited with −/+ (or by tapping its number to type it), and "Siguiente ejercicio"
 * marks every set of the
 * exercise done and moves on. The screen stays awake while it is open.
 *
 * In edit mode the same screen corrects a past session (see WorkoutScreenProps). Changes are
 * saved at once, as in the workout in progress.
 */
export function WorkoutScreen({ mode = 'active', workoutId }: WorkoutScreenProps) {
  if (mode === 'edit') return <WorkoutBody edit workoutId={workoutId} />;
  return (
    <>
      <KeepAwake />
      <WorkoutBody edit={false} />
    </>
  );
}

function WorkoutBody({ edit, workoutId }: { edit: boolean; workoutId?: number }) {
  const router = useRouter();
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const { language, unit } = useLocale();
  const workout = useWorkout(edit ? (workoutId ?? Number.NaN) : null);
  const { view, addExercises } = workout;
  /** Exercise the user picked (or the app advanced to); null follows the active set. */
  const [chosen, setChosen] = useState<number | null>(null);
  /** Row the user tapped for the steppers; null means the default row (see editingSetId). */
  const [editingSet, setEditingSet] = useState<number | null>(null);
  const [request] = useState(newPickerRequest);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [closing, setClosing] = useState(false);
  /** Terminar is running (completing, confirming or closing): a second tap does nothing. */
  const finishing = useRef(false);
  const lastNextAt = useRef(0);
  /** Workout exercises already checked for a record: each is announced at most once. */
  const announced = useRef(new Set<number>());
  /**
   * False until the screen's first layout: what is on screen when it opens appears at once;
   * only what changes afterwards (the next card, a new check) animates in.
   */
  const [settled, setSettled] = useState(false);
  const reduced = useReducedMotion();

  // Exercises chosen in the picker arrive when this screen regains focus.
  useFocusEffect(
    useCallback(() => {
      if (edit) return;
      const ids = takePickedExercises(request);
      if (ids) addExercises(ids);
    }, [edit, request, addExercises]),
  );

  /** Active: back to Inicio. Edit: back to Historial. */
  const goHome = useCallback(() => {
    if (edit) {
      if (router.canGoBack()) router.back();
      else router.replace('/historial');
    } else if (router.canDismiss()) router.dismissTo('/');
    else router.replace('/');
  }, [edit, router]);

  if (workout.error && view === undefined) {
    return (
      <Screen padBottom>
        <Text selectable muted>
          {workout.error.message}
        </Text>
        <Button label={t('common.back')} variant="ghost" onPress={goHome} />
      </Screen>
    );
  }
  if (view === undefined) return <LoadingScreen />;
  if (view === null) {
    return (
      <Screen padBottom>
        <Text muted>{t(edit ? 'session.notFound' : 'workout.none')}</Text>
        <Button label={t('common.back')} variant="ghost" onPress={goHome} />
      </Screen>
    );
  }

  // A past session opens on its first exercise; the workout in progress follows the active set.
  const currentId = edit
    ? ((view.exercises.find((e) => e.workoutExerciseId === chosen) ?? view.exercises[0])
        ?.workoutExerciseId ?? null)
    : currentExerciseId(view, chosen);
  const current = view.exercises.find((e) => e.workoutExerciseId === currentId) ?? null;
  const editingId = current ? editingSetId(current, editingSet) : null;
  const lastPending = current ? isLastPending(view.exercises, current.workoutExerciseId) : false;
  const others = view.exercises.filter((e) => e.workoutExerciseId !== currentId);

  /**
   * Active mode only: once the exercise's sets are saved, checks whether its best set beats
   * every earlier session and, if so, shows "Nuevo récord: 85 kg × 6" with a light tick. Never
   * awaited by the caller, so it delays neither the next exercise nor leaving on Terminar
   * (the toast lives above the navigator, so after Terminar it shows on Inicio).
   */
  const notifyRecord = (exercise: WorkoutExerciseView, saved: Promise<boolean>) => {
    if (edit || announced.current.has(exercise.workoutExerciseId)) return;
    saved
      .then((ok) => (ok ? workout.recordAfter(exercise.workoutExerciseId) : null))
      .then(
        (check) => {
          if (!check?.isNew || announced.current.has(exercise.workoutExerciseId)) return;
          announced.current.add(exercise.workoutExerciseId);
          showToast(recordToastText(exercise.type, check.best, unit));
          recordHaptic();
        },
        // A failed check only means no toast; the sets themselves are already saved.
        () => undefined,
      );
  };

  /** "Siguiente ejercicio": every set of the exercise done, then the next one with sets left. */
  const goNext = (exercise: WorkoutExerciseView) => {
    // A quick double tap would otherwise complete the next exercise unseen.
    const now = Date.now();
    if (now - lastNextAt.current < 400) return;
    lastNextAt.current = now;
    const { view: after, saved } = workout.completeExercise(exercise.workoutExerciseId);
    tickHaptic();
    notifyRecord(exercise, saved);
    setEditingSet(null);
    if (after) setChosen(exerciseAfterNext(after.exercises, exercise.workoutExerciseId));
  };
  const adjust = (set: SetView, delta: SetAdjustment) => {
    setEditingSet(set.id);
    workout.adjust(set.id, delta);
  };
  /** A value typed into a stepper: the same path as −/+, with absolute values. */
  const setValues = (set: SetView, values: SetValues) => {
    setEditingSet(set.id);
    workout.setValues(set.id, values);
  };

  const choose = (weId: number) => {
    setChosen(weId);
    setEditingSet(null);
  };

  const release = () => {
    finishing.current = false;
  };

  const closeWorkout = async (action: () => Promise<unknown>) => {
    setClosing(true);
    try {
      await action();
      goHome();
    } catch (e) {
      Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
      setClosing(false);
      release();
    }
  };

  /**
   * Terminar (header, or "Terminar entreno" on the last exercise). Nothing is written until the
   * user picks an option: Terminar completes the current exercise's sets and finishes,
   * Descartar entreno deletes the workout, Cancelar changes nothing. Guarded so it cannot run
   * twice.
   */
  const startFinish = () => {
    if (finishing.current) return;
    finishing.current = true;
    const currentExercise = current;
    const currentWeId = currentExercise?.workoutExerciseId ?? null;
    const { done, total, canDiscard } = finishSummary(view, currentWeId);
    const buttons: AlertButton[] = [
      { text: t('common.cancel'), style: 'cancel', onPress: release },
    ];
    if (canDiscard) {
      buttons.push({
        text: t('workout.discardWorkout'),
        style: 'destructive',
        onPress: () => closeWorkout(workout.discard),
      });
    }
    buttons.push({
      text: t('workout.finish'),
      onPress: () =>
        closeWorkout(async () => {
          const finished = workout.finish(currentWeId);
          // Not awaited by closeWorkout: the check runs after finishing, behind the navigation.
          if (currentExercise)
            notifyRecord(
              currentExercise,
              finished.then(() => true),
            );
          await finished;
          successHaptic();
        }),
    });
    Alert.alert(t('workout.finishTitle'), t('workout.finishBody', { done, total }), buttons, {
      cancelable: true,
      onDismiss: release,
    });
  };

  const confirmRemove = (exercise: WorkoutExerciseView) => {
    const remove = () => {
      if (chosen === exercise.workoutExerciseId) setChosen(null);
      workout.remove(exercise.workoutExerciseId);
    };
    if (!exercise.sets.some((s) => s.completed)) {
      remove();
      return;
    }
    Alert.alert(
      t('workout.removeTitle', { name: exerciseName(exercise, language) }),
      t('workout.removeBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('workout.removeConfirm'), style: 'destructive', onPress: remove },
      ],
    );
  };

  /** Edit mode, ⋯ → Borrar sesión: native confirm, then delete and go back. */
  const confirmDeleteSession = () => {
    const remove = async () => {
      setClosing(true);
      try {
        // False for a second tap while the first delete runs (guarded in useWorkout).
        if (!(await workout.deleteSession())) return;
        goHome();
      } catch (e) {
        Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
        setClosing(false);
      }
    };
    Alert.alert(t('session.deleteTitle'), t('session.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('session.deleteConfirm'), style: 'destructive', onPress: remove },
    ]);
  };

  const sheetOptions = (): SheetOption[] => {
    if (!sheet) return [];
    if (sheet.kind === 'session') {
      return [
        {
          label: t('session.delete'),
          // The confirmation dialog must not open over the closing sheet (iOS drops it).
          afterClose: true,
          onPress: () => confirmDeleteSession(),
        },
      ];
    }
    if (sheet.kind === 'set') {
      const { set, index } = sheet;
      const kind = (k: SetKind, label: string, disabled = false): SheetOption => ({
        label,
        selected: set.kind === k,
        disabled,
        onPress: () => workout.changeKind(set.id, k),
      });
      return [
        kind('normal', t('workout.kindNormal')),
        kind('warmup', t('workout.kindWarmup')),
        // The first set cannot be a drop (it has nothing to drop from).
        kind('drop', t('workout.kindDrop'), index === 0),
        {
          label: t('workout.deleteSet'),
          onPress: () => {
            if (editingSet === set.id) setEditingSet(null);
            workout.removeSet(set.id);
          },
        },
      ];
    }
    const { exercise, index } = sheet;
    // Edit mode: an exercise skipped in the past session can be marked done afterwards.
    const markDone: SheetOption[] =
      edit && exercise.sets.some((s) => !s.completed)
        ? [
            {
              label: t('session.markDone'),
              onPress: () => {
                workout.completeExercise(exercise.workoutExerciseId);
              },
            },
          ]
        : [];
    return [
      ...markDone,
      {
        label: t('workout.menuUp'),
        disabled: index === 0,
        onPress: () => workout.move(exercise.workoutExerciseId, 'up'),
      },
      {
        label: t('workout.menuDown'),
        disabled: index === view.exercises.length - 1,
        onPress: () => workout.move(exercise.workoutExerciseId, 'down'),
      },
      {
        label: t('workout.menuDetail'),
        afterClose: true,
        onPress: () => router.push(`/ejercicio/${exercise.exerciseId}`),
      },
      {
        label: t(edit ? 'session.menuRemove' : 'workout.menuRemove'),
        // The confirmation dialog must not open over the closing sheet (iOS drops it).
        afterClose: true,
        onPress: () => confirmRemove(exercise),
      },
    ];
  };

  const openPicker = () => router.push({ pathname: '/elegir-ejercicios', params: { request } });

  const name = view.routineName ?? t('workout.free');

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {edit ? (
        <EditHeader
          name={name}
          startedAt={view.startedAt}
          topInset={insets.top}
          disabled={closing}
          onBack={goHome}
          onMenu={() => setSheet({ kind: 'session' })}
        />
      ) : (
        <Header
          name={name}
          startedAt={view.startedAt}
          topInset={insets.top}
          disabled={closing}
          onFinish={startFinish}
        />
      )}
      {edit ? null : <Progress exercises={view.exercises} currentId={currentId} />}
      <KeyboardScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xl, gap: space.lg }}
      >
        {current ? (
          <Animated.View
            key={current.workoutExerciseId}
            entering={settled ? (reduced ? CARD_ENTER_REDUCED : CARD_ENTER) : undefined}
          >
            <ExerciseCard
              exercise={current}
              editingSetId={editingId}
              weightStepKg={workout.settings.weightStepKg}
              plateSettings={workout.settings}
              showSuggestion={!edit}
              {...(edit
                ? {}
                : {
                    nextLabel: t(lastPending ? 'workout.finishWorkout' : 'workout.nextExercise'),
                    nextDisabled: closing,
                    onNext: () => (lastPending ? startFinish() : goNext(current)),
                  })}
              onSelectSet={(set) => setEditingSet(set.id)}
              onSetMenu={(set) => setSheet({ kind: 'set', set, index: current.sets.indexOf(set) })}
              onAdjust={adjust}
              onSetValues={setValues}
              onAddSet={() => workout.addSet(current.workoutExerciseId)}
              onMenu={() =>
                setSheet({
                  kind: 'exercise',
                  exercise: current,
                  index: view.exercises.indexOf(current),
                })
              }
            />
          </Animated.View>
        ) : (
          <Card style={{ marginHorizontal: space.lg }}>
            <Text muted>{t(edit ? 'session.empty' : 'workout.empty')}</Text>
          </Card>
        )}

        <View
          style={{ marginHorizontal: space.lg, gap: space.sm }}
          onLayout={settled ? undefined : () => setSettled(true)}
        >
          {others.length > 0 ? (
            <SectionLabel>{t(edit ? 'workout.otherExercises' : 'workout.next')}</SectionLabel>
          ) : null}
          {others.map((e) => {
            // In a past session every exercise is done: the chevron says more than a check.
            const done = !edit && e.sets.length > 0 && e.sets.every((s) => s.completed);
            return (
              <ListRow
                key={e.workoutExerciseId}
                condensed
                family={groupFamily(e.muscleGroup)}
                title={exerciseName(e, language)}
                subtitle={nextSubtitle(e)}
                onPress={() => choose(e.workoutExerciseId)}
                trailing={
                  done ? <DoneMark animate={settled} /> : undefined // Chevron by default.
                }
              />
            );
          })}
          {edit ? null : (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t('workout.addExercise')}
              onPress={openPicker}
              style={({ pressed }) => ({
                minHeight: 48,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: space.sm,
                borderRadius: 12,
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: colors.line,
                backgroundColor: pressed ? colors.sunk : 'transparent',
              })}
            >
              <Icon name="plus" color={colors.muted} size={18} />
              <Text muted style={{ fontSize: 14 }}>
                {t('workout.addExercise')}
              </Text>
            </PressableScale>
          )}
        </View>
      </KeyboardScrollView>

      <OptionSheet
        visible={sheet !== null}
        title={
          sheet?.kind === 'set'
            ? t('workout.setKindTitle')
            : sheet?.kind === 'exercise'
              ? exerciseName(sheet.exercise, language)
              : sheet?.kind === 'session'
                ? name
                : undefined
        }
        options={sheetOptions()}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

/** The running time in big figures over the workout's name, and Terminar. */
function Header({
  name,
  startedAt,
  topInset,
  disabled,
  onFinish,
}: {
  name: string;
  startedAt: string;
  topInset: number;
  disabled: boolean;
  onFinish: () => void;
}) {
  const { colors, radius, font, space, minTouch } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
        paddingTop: topInset + space.md,
        paddingHorizontal: space.lg,
        paddingBottom: space.sm,
      }}
    >
      <View style={{ flex: 1 }}>
        <ElapsedClock startedAt={startedAt} />
        <Text accessibilityRole="header" muted numberOfLines={1}>
          {name}
        </Text>
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onFinish}
        style={({ pressed }) => ({
          height: minTouch,
          paddingHorizontal: space.lg,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.row,
          borderCurve: 'continuous',
          borderWidth: 1.5,
          borderColor: colors.line,
          backgroundColor: pressed ? colors.sunk : 'transparent',
          opacity: disabled ? 0.5 : 1,
        })}
      >
        <Text style={{ fontSize: font.size.body, fontFamily: font.family.semibold }}>
          {t('workout.finish')}
        </Text>
      </PressableScale>
    </View>
  );
}

/** Keeps the screen awake while mounted (the workout in progress only). */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/** Edit mode: back, the session's date and name, and the ⋯ menu (Borrar sesión). */
function EditHeader({
  name,
  startedAt,
  topInset,
  disabled,
  onBack,
  onMenu,
}: {
  name: string;
  startedAt: string;
  topInset: number;
  disabled: boolean;
  onBack: () => void;
  onMenu: () => void;
}) {
  const { colors, radius, space, minTouch } = useTheme();
  const started = new Date(startedAt);
  const date =
    started.getFullYear() === new Date().getFullYear()
      ? longDate(started)
      : t('session.dateWithYear', { date: longDate(started), year: started.getFullYear() });
  const iconButton = (
    label: string,
    icon: 'back' | 'more',
    onPress: () => void,
    isDisabled: boolean,
  ) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: minTouch,
        height: minTouch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.button,
        backgroundColor: pressed ? colors.sunk : 'transparent',
        opacity: isDisabled ? 0.5 : 1,
      })}
    >
      <Icon name={icon} color={icon === 'more' ? colors.muted : colors.ink} size={22} />
    </PressableScale>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingTop: topInset + space.md,
        paddingHorizontal: space.sm,
        paddingBottom: space.md,
      }}
    >
      {iconButton(t('common.back'), 'back', onBack, false)}
      <View style={{ flex: 1, gap: 2 }}>
        <Text muted variant="small" numberOfLines={1}>
          {date}
        </Text>
        <Text variant="rowTitle" accessibilityRole="header" numberOfLines={2}>
          {name}
        </Text>
      </View>
      {iconButton(t('session.menu'), 'more', onMenu, disabled)}
    </View>
  );
}

/** The running time, "24:10", in 30 px condensed figures. It ticks on its own. */
function ElapsedClock({ startedAt }: { startedAt: string }) {
  const { font } = useTheme();
  const time = formatClock(useSecondsSince(startedAt));
  return (
    <Text
      tabular
      accessibilityLabel={t('workout.headerA11y', { time })}
      style={{ fontSize: 30, lineHeight: 34, fontFamily: font.family.condBold }}
    >
      {time}
    </Text>
  );
}

/**
 * One segment per exercise: done ones in iron, the current one in its family color, the rest
 * sunk; then "Ejercicio 2 de 6".
 */
function Progress({
  exercises,
  currentId,
}: {
  exercises: WorkoutExerciseView[];
  currentId: number | null;
}) {
  const { colors, space } = useTheme();
  if (exercises.length === 0) return null;
  const index = exercises.findIndex((e) => e.workoutExerciseId === currentId);
  const text = t('workout.progress', { n: Math.max(index, 0) + 1, total: exercises.length });
  return (
    <View
      accessible
      accessibilityLabel={text}
      style={{ gap: 6, paddingHorizontal: space.lg, paddingBottom: space.md }}
    >
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {exercises.map((e) => {
          const current = e.workoutExerciseId === currentId;
          const done = e.sets.length > 0 && e.sets.every((s) => s.completed);
          const family = groupFamily(e.muscleGroup);
          return (
            <Animated.View
              key={e.workoutExerciseId}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 3,
                transitionProperty: 'backgroundColor',
                transitionDuration: duration.enter,
                transitionTimingFunction: CSS_EASE_OUT,
                backgroundColor: current
                  ? family
                    ? colors[family]
                    : colors.ink
                  : done
                    ? colors.ink
                    : colors.sunk,
              }}
            />
          );
        })}
      </View>
      <Text muted variant="small" tabular>
        {text}
      </Text>
    </View>
  );
}

/** The check of a finished exercise; grows in when the exercise is finished on screen. */
function DoneMark({ animate }: { animate: boolean }) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={animate ? MARK_ENTER : undefined}>
      <Icon name="check" color={colors.ink} size={22} strokeWidth={2.6} />
    </Animated.View>
  );
}
