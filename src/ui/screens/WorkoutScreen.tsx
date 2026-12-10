import { useKeepAwake } from 'expo-keep-awake';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type {
  SetAdjustment,
  SetKind,
  SetView,
  WorkoutExerciseView,
  WorkoutView,
} from '../../services';
import {
  Button,
  Card,
  Icon,
  ListRow,
  OptionSheet,
  Screen,
  SectionLabel,
  Text,
  type SheetOption,
} from '../components';
import { LoadingScreen } from '../components/StatusScreen';
import { tickHaptic } from '../haptics';
import { useSecondsSince } from '../hooks/useClock';
import { useWorkout } from '../hooks/useWorkout';
import { newPickerRequest, takePickedExercises } from '../pickerSelection';
import { t } from '../strings';
import { useTheme } from '../theme';
import { ExerciseCard } from '../workout/ExerciseCard';
import {
  currentExerciseId,
  editingSetId,
  exerciseAfterNext,
  formatClock,
  isLastPending,
  nextSubtitle,
} from '../workout/logic';

type Sheet =
  | { kind: 'set'; set: SetView; index: number }
  | { kind: 'exercise'; exercise: WorkoutExerciseView; index: number }
  | null;

/**
 * Workout in progress (mockup "A · Grafito y lima"): header with the running time and
 * Terminar, the current exercise card and the "Siguiente" list. No keyboard: sets come
 * prefilled, a tapped row is edited with −/+, and "Siguiente ejercicio" marks every set of the
 * exercise done and moves on. The screen stays awake while it is open.
 */
export function WorkoutScreen() {
  useKeepAwake();
  const router = useRouter();
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const workout = useWorkout();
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

  // Exercises chosen in the picker arrive when this screen regains focus.
  useFocusEffect(
    useCallback(() => {
      const ids = takePickedExercises(request);
      if (ids) addExercises(ids);
    }, [request, addExercises]),
  );

  const goHome = useCallback(() => {
    if (router.canDismiss()) router.dismissTo('/');
    else router.replace('/');
  }, [router]);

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
        <Text muted>{t('workout.none')}</Text>
        <Button label={t('common.back')} variant="ghost" onPress={goHome} />
      </Screen>
    );
  }

  const currentId = currentExerciseId(view, chosen);
  const current = view.exercises.find((e) => e.workoutExerciseId === currentId) ?? null;
  const editingId = current ? editingSetId(current, editingSet) : null;
  const lastPending = current ? isLastPending(view.exercises, current.workoutExerciseId) : false;
  const others = view.exercises.filter((e) => e.workoutExerciseId !== currentId);

  /** "Siguiente ejercicio": every set of the exercise done, then the next one with sets left. */
  const goNext = (exercise: WorkoutExerciseView) => {
    const { view: after } = workout.completeExercise(exercise.workoutExerciseId);
    tickHaptic();
    setEditingSet(null);
    if (after) setChosen(exerciseAfterNext(after.exercises, exercise.workoutExerciseId));
  };
  const adjust = (set: SetView, delta: SetAdjustment) => {
    setEditingSet(set.id);
    workout.adjust(set.id, delta);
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

  const confirmFinish = (v: WorkoutView) => {
    const dismiss = { cancelable: true, onDismiss: release };
    if (v.completedSets === 0) {
      Alert.alert(
        t('workout.discardTitle'),
        t('workout.discardBody'),
        [
          { text: t('common.cancel'), style: 'cancel', onPress: release },
          {
            text: t('workout.discard'),
            style: 'destructive',
            onPress: () => closeWorkout(workout.discard),
          },
        ],
        dismiss,
      );
      return;
    }
    Alert.alert(
      t('workout.finishTitle'),
      t('workout.finishBody', { done: v.completedSets, total: v.totalSets }),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: release },
        { text: t('workout.finish'), onPress: () => closeWorkout(workout.finish) },
      ],
      dismiss,
    );
  };

  /**
   * Terminar (header, or the card's button on the last exercise): the current exercise's sets
   * are marked done, then the usual confirm. Guarded so it cannot run twice.
   */
  const startFinish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    let after: WorkoutView = view;
    if (current) {
      const result = workout.completeExercise(current.workoutExerciseId);
      if (!(await result.saved)) {
        release(); // The failure is already reported.
        return;
      }
      if (result.view) after = result.view;
    }
    confirmFinish(after);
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
    Alert.alert(t('workout.removeTitle', { name: exercise.nameEs }), t('workout.removeBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('workout.removeConfirm'), style: 'destructive', onPress: remove },
    ]);
  };

  const sheetOptions = (): SheetOption[] => {
    if (!sheet) return [];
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
    return [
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
        label: t('workout.menuRemove'),
        // The confirmation dialog must not open over the closing sheet (iOS drops it).
        afterClose: true,
        onPress: () => confirmRemove(exercise),
      },
    ];
  };

  const openPicker = () => router.push({ pathname: '/elegir-ejercicios', params: { request } });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        name={view.routineName ?? t('workout.free')}
        startedAt={view.startedAt}
        topInset={insets.top}
        disabled={closing}
        onFinish={startFinish}
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xl, gap: space.lg }}
      >
        {current ? (
          <ExerciseCard
            exercise={current}
            editingSetId={editingId}
            weightStepKg={workout.settings.weightStepKg}
            nextLabel={t(lastPending ? 'workout.finishWorkout' : 'workout.nextExercise')}
            nextDisabled={closing}
            onNext={() => (lastPending ? startFinish() : goNext(current))}
            onSelectSet={(set) => setEditingSet(set.id)}
            onSetMenu={(set) => setSheet({ kind: 'set', set, index: current.sets.indexOf(set) })}
            onAdjust={adjust}
            onAddSet={() => workout.addSet(current.workoutExerciseId)}
            onMenu={() =>
              setSheet({
                kind: 'exercise',
                exercise: current,
                index: view.exercises.indexOf(current),
              })
            }
          />
        ) : (
          <Card style={{ marginHorizontal: space.lg }}>
            <Text muted>{t('workout.empty')}</Text>
          </Card>
        )}

        <View style={{ marginHorizontal: space.lg, gap: space.sm }}>
          {others.length > 0 ? <SectionLabel>{t('workout.next')}</SectionLabel> : null}
          {others.map((e) => {
            const done = e.sets.length > 0 && e.sets.every((s) => s.completed);
            return (
              <ListRow
                key={e.workoutExerciseId}
                title={e.nameEs}
                subtitle={nextSubtitle(e)}
                onPress={() => choose(e.workoutExerciseId)}
                trailing={
                  done ? <DoneMark /> : undefined // Chevron by default.
                }
              />
            );
          })}
          <Pressable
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
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surface2 : 'transparent',
            })}
          >
            <Icon name="plus" color={colors.muted} size={18} />
            <Text muted style={{ fontSize: 14 }}>
              {t('workout.addExercise')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <OptionSheet
        visible={sheet !== null}
        title={
          sheet?.kind === 'set'
            ? t('workout.setKindTitle')
            : sheet?.kind === 'exercise'
              ? sheet.exercise.nameEs
              : undefined
        }
        options={sheetOptions()}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

/** "ENTRENO EN CURSO · 24:13", the workout name and Terminar. The clock ticks on its own. */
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
        paddingHorizontal: 20,
        paddingBottom: space.md,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <ElapsedLabel startedAt={startedAt} />
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={{ fontSize: 26, lineHeight: 30, fontFamily: font.family.bold }}
        >
          {name}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onFinish}
        style={({ pressed }) => ({
          height: minTouch,
          paddingHorizontal: 18,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.button,
          borderCurve: 'continuous',
          backgroundColor: colors.accent,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <Text
          style={{
            color: colors.onAccent,
            fontSize: font.size.body,
            fontFamily: font.family.semibold,
          }}
        >
          {t('workout.finish')}
        </Text>
      </Pressable>
    </View>
  );
}

function ElapsedLabel({ startedAt }: { startedAt: string }) {
  const time = formatClock(useSecondsSince(startedAt));
  return (
    <Text variant="label" tabular accessibilityLabel={t('workout.headerA11y', { time })}>
      {t('workout.header', { time })}
    </Text>
  );
}

function DoneMark() {
  const { colors, radius } = useTheme();
  return (
    <View
      style={{
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: colors.accent,
      }}
    >
      <Icon name="check" color={colors.onAccent} size={16} />
    </View>
  );
}
