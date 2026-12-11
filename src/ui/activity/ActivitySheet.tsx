import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';

import {
  ACTIVITY_MAX_MINUTES,
  ACTIVITY_MIN_MINUTES,
  ACTIVITY_NOTE_MAX_LENGTH,
  CUSTOM_SPORT_MAX_LENGTH,
  DEFAULT_ACTIVITY_MINUTES,
  type ActivityView,
  type SportRef,
} from '../../services';
import { sameSport } from '../../domain/sports';
import { Button, PressableScale, Sheet, Stepper, Text } from '../components';
import type { EditableNumberHandle } from '../components';
import { dayKey, longDate } from '../format';
import { successHaptic } from '../haptics';
import { useActivityActions } from '../hooks/useActivities';
import { SportIcon } from '../icons/sportIcons';
import type { SportIconKey } from '../icons/sportShapes';
import { t } from '../strings';
import { useTheme } from '../theme';
import {
  chosenSport,
  clampDuration,
  cleanNote,
  dayDate,
  initialChoice,
  isActivityView,
  isChosen,
  needsDefault,
  sportChoices,
  sportLabel,
  stepDuration,
  type SportChoice,
} from './logic';

export interface ActivitySheetProps {
  visible: boolean;
  /** The day the activity is logged on (YYYY-MM-DD); a future day cannot be logged. */
  day: string;
  /**
   * An activity to edit (Guardar updates it, Borrar deletes it), or a sport to preselect (a
   * sport plan's "Apuntar"). Omitted: a new activity with nothing chosen.
   */
  initial?: ActivityView | SportRef;
  /** Hides the sheet (the parent sets `visible` to false). */
  onClose: () => void;
  /** After a save or a delete, right before `onClose`: reload what shows activities. */
  onSaved: () => void;
}

/**
 * "Apuntar actividad": a bottom sheet with the sport grid (fixed sports, then the custom names
 * already used, then "Otra…" to write one), the duration (steps of 5, tap to type, starting at
 * the last duration used for the sport) and an optional note. The usual case is two taps:
 * sport, Guardar. Every opening starts from `initial` again.
 */
export function ActivitySheet({ visible, day, initial, onClose, onSaved }: ActivitySheetProps) {
  // A fresh form per opening: the key changes when the sheet opens.
  const [opening, setOpening] = useState({ visible, count: 0 });
  if (visible !== opening.visible) {
    setOpening({ visible, count: opening.count + (visible ? 1 : 0) });
  }
  const editing = isActivityView(initial);
  return (
    <Sheet
      visible={visible}
      title={editing ? t('activity.editTitle') : t('activity.logTitle')}
      onClose={onClose}
      avoidKeyboard
    >
      <ActivityForm
        key={opening.count}
        day={day}
        initial={initial}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Sheet>
  );
}

type FormProps = Omit<ActivitySheetProps, 'visible'>;

function ActivityForm({ day, initial, onClose, onSaved }: FormProps) {
  const { colors, radius, font, space } = useTheme();
  const actions = useActivityActions();
  const editing = isActivityView(initial) ? initial : null;
  const today = dayKey(new Date());
  const future = !editing && day > today;

  const [customNames, setCustomNames] = useState<string[]>([]);
  const [choice, setChoice] = useState<SportChoice | null>(() => initialChoice(initial));
  const [duration, setDurationState] = useState(editing?.durationMin ?? DEFAULT_ACTIVITY_MINUTES);
  const [note, setNote] = useState(editing?.note ?? '');
  const [saving, setSaving] = useState(false);

  // The duration also lives in a ref: Guardar first saves a number being typed, then reads it.
  const durationRef = useRef(duration);
  const durationField = useRef<EditableNumberHandle>(null);
  /** Bumped by every default request, so a late default for an older sport is dropped. */
  const defaultRequest = useRef(0);
  /** The user set the duration (− / + / typed) since the sport last changed. */
  const durationTouched = useRef(false);
  /** The sport whose default duration is applied or on its way, and that request. */
  const defaultFor = useRef<SportRef | null>(editing);
  const pendingDefault = useRef<Promise<void> | null>(null);
  const savingRef = useRef(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const otherY = useRef(0);
  const live = useRef(true);

  const applyDuration = (minutes: number) => {
    durationRef.current = minutes;
    setDurationState(minutes);
  };
  /** A duration the user chose: a default loading for the sport no longer replaces it. */
  const setDuration = (minutes: number) => {
    durationTouched.current = true;
    applyDuration(minutes);
  };

  /**
   * Starts the duration from the sport's last one (the stored one for the edited sport), unless
   * the user has set it meanwhile. Resolves once applied or dropped.
   */
  const loadDefault = (ref: SportRef): Promise<void> => {
    const id = ++defaultRequest.current;
    defaultFor.current = ref;
    const load =
      editing && sameSport(ref, editing)
        ? Promise.resolve(editing.durationMin)
        : actions.defaultDuration(ref);
    const done = load.then(
      (minutes) => {
        if (live.current && id === defaultRequest.current && !durationTouched.current) {
          applyDuration(minutes);
        }
      },
      () => undefined,
    );
    pendingDefault.current = done;
    return done;
  };

  useEffect(() => {
    live.current = true;
    actions.customSports().then(
      (names) => {
        if (live.current) setCustomNames(names);
      },
      () => undefined,
    );
    // A preselected sport (a plan's "Apuntar") starts from its last duration.
    if (initial && !isActivityView(initial)) void loadDefault(initial);
    return () => {
      live.current = false;
    };
    // Once per opening: the form is remounted for each one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keepSport = initial?.sport;
  const keepName = initial?.customName ?? null;
  const choices = useMemo(
    () => sportChoices(customNames, keepSport ? { sport: keepSport, customName: keepName } : null),
    [customNames, keepSport, keepName],
  );
  const chosen = chosenSport(choice);

  const pick = (ref: SportRef) => {
    if (isChosen(choice, ref)) return;
    setChoice({ kind: 'sport', ref });
    durationTouched.current = false;
    void loadDefault(ref);
  };

  const pickOther = () => {
    if (choice?.kind === 'other') return;
    setChoice({ kind: 'other', name: '' });
    durationTouched.current = false;
    // A default still loading for the previous sport no longer applies.
    defaultRequest.current++;
    defaultFor.current = null;
    pendingDefault.current = null;
  };

  /** The typed name is done: start from its last duration, as for a grid sport. */
  const otherNameDone = () => {
    const ref = chosenSport(choice);
    if (choice?.kind !== 'other' || !ref) return;
    if (defaultFor.current && sameSport(defaultFor.current, ref)) return;
    void loadDefault(ref);
  };

  const save = async () => {
    durationField.current?.commit();
    const ref = chosenSport(choice);
    if (!ref || future || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    // Guardar right after choosing (or typing a name): wait for that sport's last duration.
    if (needsDefault(durationTouched.current, defaultFor.current, ref)) await loadDefault(ref);
    else if (!durationTouched.current && pendingDefault.current) await pendingDefault.current;
    const fields = {
      sport: ref.sport,
      customName: ref.customName,
      durationMin: clampDuration(durationRef.current),
      note: cleanNote(note),
    };
    try {
      if (editing) await actions.edit(editing.id, fields);
      else await actions.log({ day, ...fields }, dayKey(new Date()));
      successHaptic();
      onSaved();
      onClose();
    } catch (e) {
      savingRef.current = false;
      if (live.current) setSaving(false);
      Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
    }
  };

  const confirmDelete = () => {
    if (!editing) return;
    Alert.alert(t('activity.deleteTitle'), t('activity.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('activity.deleteConfirm'),
        style: 'destructive',
        onPress: () => {
          if (savingRef.current) return;
          savingRef.current = true;
          actions.remove(editing.id).then(
            () => {
              onSaved();
              onClose();
            },
            (e: unknown) => {
              savingRef.current = false;
              Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
            },
          );
        },
      },
    ]);
  };

  const fieldStyle = {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius.button,
    borderCurve: 'continuous' as const,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: font.family.regular,
    fontSize: font.size.bodyLarge,
  };

  return (
    <>
      <ScrollView
        ref={scroll}
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ gap: space.lg, paddingBottom: space.sm }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text muted style={{ paddingHorizontal: space.xs, marginTop: -space.xs }}>
          {longDate(dayDate(day))}
        </Text>

        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          <Text style={{ fontFamily: font.family.semibold, paddingHorizontal: space.xs }}>
            {t('activity.sport')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {choices.map((ref) => (
              <SportChip
                key={ref.sport === 'custom' ? `custom:${ref.customName}` : ref.sport}
                icon={ref.sport}
                label={sportLabel(ref)}
                selected={isChosen(choice, ref)}
                onPress={() => pick(ref)}
              />
            ))}
            <SportChip
              icon="custom"
              label={t('activity.other')}
              selected={choice?.kind === 'other'}
              onPress={pickOther}
            />
          </View>
          {choice?.kind === 'other' ? (
            <View onLayout={(e) => (otherY.current = e.nativeEvent.layout.y)}>
              <TextInput
                autoFocus
                value={choice.name}
                onChangeText={(name) => setChoice({ kind: 'other', name })}
                onFocus={() => scroll.current?.scrollTo({ y: otherY.current, animated: true })}
                onEndEditing={otherNameDone}
                placeholder={t('activity.otherPlaceholder')}
                placeholderTextColor={colors.muted}
                accessibilityLabel={t('activity.otherName')}
                maxLength={CUSTOM_SPORT_MAX_LENGTH}
                autoCapitalize="sentences"
                returnKeyType="done"
                cursorColor={colors.ink}
                selectionColor={colors.muted}
                style={[fieldStyle, { fontFamily: font.family.condSemibold, fontSize: 20 }]}
              />
            </View>
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={{ fontFamily: font.family.semibold, paddingHorizontal: space.xs }}>
            {t('activity.duration')}
          </Text>
          <Stepper
            ref={durationField}
            value={duration}
            unit={t('activity.minutes')}
            valueLabel={t('activity.duration')}
            decrementLabel={t('activity.lessTime')}
            incrementLabel={t('activity.moreTime')}
            onDecrement={() => setDuration(stepDuration(durationRef.current, -1))}
            onIncrement={() => setDuration(stepDuration(durationRef.current, 1))}
            decrementDisabled={duration <= ACTIVITY_MIN_MINUTES}
            incrementDisabled={duration >= ACTIVITY_MAX_MINUTES}
            entry={{
              value: duration,
              min: ACTIVITY_MIN_MINUTES,
              max: ACTIVITY_MAX_MINUTES,
              decimals: 0,
              suffix: t('activity.minutes'),
              onSubmit: (n) => setDuration(clampDuration(n)),
            }}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={{ fontFamily: font.family.semibold, paddingHorizontal: space.xs }}>
            {t('activity.note')}
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            onFocus={() => scroll.current?.scrollToEnd({ animated: true })}
            placeholder={t('activity.notePlaceholder')}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t('activity.note')}
            maxLength={ACTIVITY_NOTE_MAX_LENGTH}
            returnKeyType="done"
            cursorColor={colors.ink}
            selectionColor={colors.muted}
            style={fieldStyle}
          />
        </View>

        {future ? (
          <Text muted style={{ paddingHorizontal: space.xs }}>
            {t('activity.futureDay')}
          </Text>
        ) : null}
      </ScrollView>

      <View style={{ gap: space.sm, paddingTop: space.sm }}>
        <Button label={t('activity.save')} onPress={save} disabled={!chosen || future || saving} />
        {editing ? (
          <Button label={t('activity.delete')} variant="ghost" onPress={confirmDelete} />
        ) : null}
      </View>
    </>
  );
}

interface SportChipProps {
  icon: SportIconKey;
  label: string;
  selected: boolean;
  onPress: () => void;
}

/**
 * A sport in the grid: its pictogram and name. Chosen: a sunk fill and an iron border (not the
 * iron fill of other chips, which would swallow the pictogram's ink) and a bold name.
 */
function SportChip({ icon, label, selected, onPress }: SportChipProps) {
  const { colors, radius, font } = useTheme();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingLeft: 8,
        paddingRight: 12,
        borderRadius: radius.row,
        borderCurve: 'continuous',
        borderWidth: 1.5,
        borderColor: selected ? colors.ink : colors.line,
        backgroundColor: selected || pressed ? colors.sunk : colors.surface,
      })}
    >
      <SportIcon sport={icon} size={28} tile={false} />
      <Text
        numberOfLines={1}
        style={{
          fontFamily: selected ? font.family.bold : font.family.semibold,
          fontSize: font.size.small,
        }}
      >
        {label}
      </Text>
    </PressableScale>
  );
}
