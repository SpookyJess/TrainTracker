import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  exerciseName,
  groupFamily,
  platesForSet,
  type PlateSettings,
  type SetAdjustment,
  type SetValues,
  type SetView,
  type WorkoutExerciseView,
} from '../../services';
import { Button, Card, ExerciseIcon, Icon, Stepper, Text, type NumberEntry } from '../components';
import { unitLabel, weightNumber } from '../format';
import { typedWeightToKg, weightInputRules, weightInputValue } from '../numberInput';
import { useLocale } from '../LocaleProvider';
import { splitUnit } from '../stats/logic';
import { t } from '../strings';
import { useTheme } from '../theme';
import {
  exerciseSubtitle,
  formatDuration,
  lastTimeText,
  previousLabel,
  setLabels,
  setRowName,
  setValueText,
  suggestionText,
  type SuggestionDirection,
} from './logic';
import { PlateDiagram } from './PlateDiagram';
import { SetRow } from './SetRow';
import { PressableScale } from '../components/PressableScale';

/** Steps of the time steppers: 5 s for timed exercises, 1 min for cardio. */
export const TIME_STEP_S = 5;
export const CARDIO_STEP_S = 60;
/** Highest values that can be typed: reps, seconds (timed) and minutes (cardio). */
export const MAX_TYPED_REPS = 999;
export const MAX_TYPED_SECONDS = 3600;
export const MAX_TYPED_MINUTES = 600;

export interface ExerciseCardProps {
  exercise: WorkoutExerciseView;
  /** Set the steppers edit (highlighted in the notebook), or null when there are no sets. */
  editingSetId: number | null;
  weightStepKg: number;
  /** Unit, plates and bar, for the plates to load under the steppers. */
  plateSettings: PlateSettings;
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

/**
 * Current exercise (mockup "R-Entreno"): pictogram, name and what was done last time; the sets
 * as notebook lines with the one being edited marked in the exercise's color; one full-width
 * stepper per value; the plates to load for barbell lifts; then "Añadir serie" and (in the
 * workout in progress) "Siguiente ejercicio".
 */
export function ExerciseCard({
  exercise,
  editingSetId,
  weightStepKg,
  plateSettings,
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
  const { colors, radius, space, minTouch } = useTheme();
  const { language, unit } = useLocale();
  const name = exerciseName(exercise, language);
  const labels = setLabels(exercise.sets);
  const timed = exercise.type === 'time' || exercise.type === 'cardio';
  const cardio = exercise.type === 'cardio';
  const editing = exercise.sets.find((s) => s.id === editingSetId) ?? null;
  const family = groupFamily(exercise.muscleGroup);
  const accent = family ? colors[family] : colors.ink;
  const suggestion =
    showSuggestion && exercise.suggestion
      ? suggestionText(exercise.suggestion, exercise.type, unit)
      : null;
  const lastTime = lastTimeText(exercise, unit);
  const plates =
    editing && !timed ? platesForSet(editing.weightKg, { ...plateSettings, unit }, exercise) : null;

  return (
    <Card style={{ marginHorizontal: space.lg, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <ExerciseIcon
          exercise={{
            id: exercise.exerciseId,
            muscleGroup: exercise.muscleGroup,
            type: exercise.type,
            equipment: exercise.equipment,
          }}
          size={56}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            variant="exercise"
            accessibilityRole="header"
            style={{ fontSize: 26, lineHeight: 28 }}
          >
            {name}
          </Text>
          <Text variant="small" muted>
            {lastTime ?? exerciseSubtitle(exercise)}
          </Text>
          {lastTime ? (
            <Text variant="small" muted>
              {exerciseSubtitle(exercise)}
            </Text>
          ) : null}
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('workout.exerciseMenu', { name })}
          onPress={onMenu}
          style={({ pressed }) => ({
            width: minTouch,
            height: minTouch,
            marginRight: -10,
            alignSelf: 'flex-start',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.button,
            backgroundColor: pressed ? colors.sunk : 'transparent',
          })}
        >
          <Icon name="more" color={colors.muted} size={22} strokeWidth={3} />
        </PressableScale>
      </View>

      {suggestion ? <SuggestionChip {...suggestion} /> : null}

      {exercise.sets.length > 0 ? (
        <View style={{ gap: 2 }}>
          {exercise.sets.map((set, i) => (
            <SetRow
              key={set.id}
              label={labels[i]}
              name={setRowName(labels[i], set.kind)}
              warmup={set.kind === 'warmup'}
              previous={previousLabel(set.previous, exercise.type, unit)}
              value={setValueText(set, exercise.type, unit)}
              completed={set.completed}
              editing={set.id === editingSetId}
              accent={accent}
              onSelect={() => onSelectSet(set)}
              onLongPress={() => onSetMenu(set)}
            />
          ))}
        </View>
      ) : null}

      {editing ? (
        // One stepper per row; tap a value to type it (the unit is shown beside it).
        <View style={{ gap: space.sm }}>
          {timed ? (
            <EditStepper
              key={`${editing.id}-time`}
              text={formatDuration(editing.durationS ?? 0, exercise.type)}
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
                onAdjust(editing, { durationDeltaS: -(cardio ? CARDIO_STEP_S : TIME_STEP_S) })
              }
              onMore={() =>
                onAdjust(editing, { durationDeltaS: cardio ? CARDIO_STEP_S : TIME_STEP_S })
              }
            />
          ) : (
            <>
              <EditStepper
                key={`${editing.id}-weight`}
                text={`${weightNumber(editing.weightKg ?? 0, unit)} ${unitLabel(unit)}`}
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
                text={t('workout.reps', { n: editing.reps ?? 0 })}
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
          {plates ? <PlateDiagram load={plates} /> : null}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          label={t('workout.addSetA11y')}
          variant="ghost"
          onPress={onAddSet}
          style={{ flex: 1, paddingHorizontal: space.sm }}
        />
        {onNext && nextLabel ? (
          <Button
            label={nextLabel}
            disabled={nextDisabled}
            onPress={onNext}
            style={{ flex: 1.6, paddingHorizontal: space.sm }}
          />
        ) : null}
      </View>
    </Card>
  );
}

/** A full-width stepper; `text` is the value with its unit ("82,5 kg"), split for display. */
function EditStepper(props: {
  text: string;
  entry: NumberEntry;
  valueLabel: string;
  lessLabel: string;
  moreLabel: string;
  lessDisabled: boolean;
  onLess: () => void;
  onMore: () => void;
}) {
  const [value, unit] = splitUnit(props.text);
  return (
    <Stepper
      value={value}
      unit={unit || undefined}
      valueLabel={props.valueLabel}
      entry={props.entry}
      decrementLabel={props.lessLabel}
      incrementLabel={props.moreLabel}
      decrementDisabled={props.lessDisabled}
      onDecrement={props.onLess}
      onIncrement={props.onMore}
    />
  );
}

/** Sunk note with an arrow: "↑ Sugerencia: sube a 62,5 kg × 8". */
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
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: radius.row,
        borderCurve: 'continuous',
        backgroundColor: colors.sunk,
      }}
    >
      <Svg
        width={14}
        height={14}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.ink}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Path d={path} />
      </Svg>
      <Text tabular style={{ fontSize: font.size.small, fontFamily: font.family.semibold }}>
        {text}
      </Text>
    </View>
  );
}
