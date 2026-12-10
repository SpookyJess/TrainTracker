import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  exerciseName,
  type SetAdjustment,
  type SetValues,
  type SetView,
  type WeightUnit,
  type WorkoutExerciseView,
} from '../../services';
import { Button, Card, Icon, Stepper, Text, type NumberEntry } from '../components';
import { unitLabel, weightText } from '../format';
import { typedWeightToKg, weightInputRules, weightInputValue } from '../numberInput';
import { useLocale } from '../LocaleProvider';
import { t } from '../strings';
import { useTheme } from '../theme';
import {
  exerciseSubtitle,
  formatDuration,
  formatReps,
  formatWeight,
  previousLabel,
  setLabels,
  suggestionText,
  type SuggestionDirection,
} from './logic';
import { SET_COLUMNS, SetRow, SINGLE_VALUE_WIDTH } from './SetRow';

/** Steps of the time steppers: 5 s for timed exercises, 1 min for cardio. */
export const TIME_STEP_S = 5;
export const CARDIO_STEP_S = 60;
/** Highest values that can be typed: reps, seconds (timed) and minutes (cardio). */
export const MAX_TYPED_REPS = 999;
export const MAX_TYPED_SECONDS = 3600;
export const MAX_TYPED_MINUTES = 600;

export interface ExerciseCardProps {
  exercise: WorkoutExerciseView;
  /** Set the steppers edit (lime outline), or null when there are no sets. */
  editingSetId: number | null;
  weightStepKg: number;
  /** Show the suggestion chip (default true; off when correcting a past session). */
  showSuggestion?: boolean;
  /**
   * "Siguiente ejercicio", or "Terminar entreno" on the last exercise with sets left. Leave
   * `onNext` out (edit mode) and there is no button.
   */
  nextLabel?: string;
  nextDisabled?: boolean;
  onNext?: () => void;
  onSelectSet: (set: SetView) => void;
  onSetMenu: (set: SetView) => void;
  onAdjust: (set: SetView, delta: SetAdjustment) => void;
  /** A value typed by tapping a stepper's number (absolute; weight already in kg). */
  onSetValues: (set: SetView, values: SetValues) => void;
  onAddSet: () => void;
  onMenu: () => void;
}

function values(set: SetView, type: WorkoutExerciseView['type'], unit: WeightUnit): string[] {
  if (type === 'time' || type === 'cardio') return [formatDuration(set.durationS, type)];
  return [formatWeight(set.weightKg, unit), formatReps(set.reps)];
}

/**
 * Current exercise: name, subtitle, suggestion, set table, steppers, "+ Añadir serie" and (in
 * the workout in progress) the "Siguiente ejercicio" button.
 */
export function ExerciseCard({
  exercise,
  editingSetId,
  weightStepKg,
  showSuggestion = true,
  nextLabel,
  nextDisabled = false,
  onNext,
  onSelectSet,
  onSetMenu,
  onAdjust,
  onSetValues,
  onAddSet,
  onMenu,
}: ExerciseCardProps) {
  const { colors, radius, font, space, minTouch } = useTheme();
  const { language, unit } = useLocale();
  const name = exerciseName(exercise, language);
  const labels = setLabels(exercise.sets);
  const timed = exercise.type === 'time' || exercise.type === 'cardio';
  const editing = exercise.sets.find((s) => s.id === editingSetId) ?? null;
  const suggestion =
    showSuggestion && exercise.suggestion
      ? suggestionText(exercise.suggestion, exercise.type, unit)
      : null;
  const headerStyle = { textAlign: 'center' as const };
  const cardio = exercise.type === 'cardio';

  return (
    <Card style={{ marginHorizontal: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="cardTitle" accessibilityRole="header">
            {name}
          </Text>
          <Text variant="small" muted>
            {exerciseSubtitle(exercise)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('workout.exerciseMenu', { name })}
          onPress={onMenu}
          style={({ pressed }) => ({
            width: minTouch,
            height: minTouch,
            marginTop: -10,
            marginRight: -10,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.button,
            backgroundColor: pressed ? colors.surface2 : 'transparent',
          })}
        >
          <Icon name="more" color={colors.muted} size={22} />
        </Pressable>
      </View>

      {suggestion ? <SuggestionChip {...suggestion} /> : null}

      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', gap: SET_COLUMNS.gap, paddingHorizontal: 2 }}
      >
        <Text variant="label" style={[headerStyle, { width: SET_COLUMNS.label - 2, fontSize: 11 }]}>
          {t('workout.colSet')}
        </Text>
        <Text variant="label" style={{ flex: 1, fontSize: 11 }}>
          {t('workout.colPrevious')}
        </Text>
        {timed ? (
          <Text variant="label" style={[headerStyle, { width: SINGLE_VALUE_WIDTH, fontSize: 11 }]}>
            {t(exercise.type === 'cardio' ? 'workout.colMinutes' : 'workout.colTime')}
          </Text>
        ) : (
          <>
            <Text variant="label" style={[headerStyle, { width: SET_COLUMNS.kg, fontSize: 11 }]}>
              {unitLabel(unit)}
            </Text>
            <Text variant="label" style={[headerStyle, { width: SET_COLUMNS.reps, fontSize: 11 }]}>
              {t('workout.colReps')}
            </Text>
          </>
        )}
      </View>

      <View style={{ gap: space.xs }}>
        {exercise.sets.map((set, i) => (
          <SetRow
            key={set.id}
            label={labels[i]}
            warmup={set.kind === 'warmup'}
            previous={previousLabel(set.previous, exercise.type, unit)}
            values={values(set, exercise.type, unit)}
            completed={set.completed}
            editing={set.id === editingSetId}
            onSelect={() => onSelectSet(set)}
            onLongPress={() => onSetMenu(set)}
          />
        ))}
      </View>

      {editing ? (
        // Tap a value to type it; no unit after the field here (the column headers say it, and
        // two steppers share the row).
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {timed ? (
            <EditStepper
              key={`${editing.id}-time`}
              value={formatDuration(editing.durationS ?? 0, exercise.type)}
              entry={{
                value: editing.durationS === null ? null : editing.durationS / (cardio ? 60 : 1),
                min: 0,
                max: cardio ? MAX_TYPED_MINUTES : MAX_TYPED_SECONDS,
                decimals: 0,
                onSubmit: (n) => onSetValues(editing, { durationS: cardio ? n * 60 : n }),
              }}
              valueLabel={t('workout.timeLabel')}
              lessLabel={t('workout.lessTime')}
              moreLabel={t('workout.moreTime')}
              lessDisabled={!editing.durationS}
              onLess={() =>
                onAdjust(editing, {
                  durationDeltaS: -(exercise.type === 'cardio' ? CARDIO_STEP_S : TIME_STEP_S),
                })
              }
              onMore={() =>
                onAdjust(editing, {
                  durationDeltaS: exercise.type === 'cardio' ? CARDIO_STEP_S : TIME_STEP_S,
                })
              }
            />
          ) : (
            <>
              <EditStepper
                key={`${editing.id}-weight`}
                value={weightText(editing.weightKg ?? 0, unit)}
                entry={{
                  ...weightInputRules(unit),
                  value: weightInputValue(editing.weightKg, unit),
                  onSubmit: (n) => onSetValues(editing, { weightKg: typedWeightToKg(n, unit) }),
                }}
                valueLabel={t('workout.weightLabel')}
                lessLabel={t('workout.lessWeight')}
                moreLabel={t('workout.moreWeight')}
                lessDisabled={!editing.weightKg}
                onLess={() => onAdjust(editing, { weightDeltaKg: -weightStepKg })}
                onMore={() => onAdjust(editing, { weightDeltaKg: weightStepKg })}
              />
              <EditStepper
                key={`${editing.id}-reps`}
                value={t('workout.reps', { n: editing.reps ?? 0 })}
                entry={{
                  value: editing.reps,
                  min: 0,
                  max: MAX_TYPED_REPS,
                  decimals: 0,
                  onSubmit: (n) => onSetValues(editing, { reps: n }),
                }}
                valueLabel={t('workout.repsLabel')}
                lessLabel={t('workout.lessReps')}
                moreLabel={t('workout.moreReps')}
                lessDisabled={!editing.reps}
                onLess={() => onAdjust(editing, { repsDelta: -1 })}
                onMore={() => onAdjust(editing, { repsDelta: 1 })}
              />
            </>
          )}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('workout.addSetA11y')}
        onPress={onAddSet}
        style={({ pressed }) => ({
          height: minTouch,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.button,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: colors.border,
          backgroundColor: pressed ? colors.surface2 : 'transparent',
        })}
      >
        <Text muted style={{ fontSize: 14, fontFamily: font.family.semibold }}>
          {t('workout.addSet')}
        </Text>
      </Pressable>

      {onNext && nextLabel ? (
        <Button label={nextLabel} disabled={nextDisabled} onPress={onNext} />
      ) : null}
    </Card>
  );
}

function EditStepper(props: {
  value: string;
  entry: NumberEntry;
  valueLabel: string;
  lessLabel: string;
  moreLabel: string;
  lessDisabled: boolean;
  onLess: () => void;
  onMore: () => void;
}) {
  return (
    <Stepper
      value={props.value}
      valueLabel={props.valueLabel}
      entry={props.entry}
      decrementLabel={props.lessLabel}
      incrementLabel={props.moreLabel}
      decrementDisabled={props.lessDisabled}
      onDecrement={props.onLess}
      onIncrement={props.onMore}
      style={{ flex: 1, padding: 4, justifyContent: 'space-between' }}
    />
  );
}

/** Tint pill with an arrow: "↑ Sugerencia: sube a 62,5 kg × 8". */
function SuggestionChip({ text, direction }: { text: string; direction: SuggestionDirection }) {
  const { colors, radius, font } = useTheme();
  const path =
    direction === 'up'
      ? 'M12 19V5M6 11l6-6 6 6'
      : direction === 'down'
        ? 'M12 5v14M6 13l6 6 6-6'
        : 'M5 12h14M13 6l6 6-6 6';
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: radius.pill,
        backgroundColor: colors.tint,
      }}
    >
      <Svg
        width={14}
        height={14}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.text}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Path d={path} />
      </Svg>
      <Text style={{ fontSize: 13, fontFamily: font.family.semibold }}>{text}</Text>
    </View>
  );
}
