import { useFocusEffect, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';

import { exerciseName, type RoutineEditorItem } from '../../services';
import {
  Button,
  ExerciseIcon,
  Icon,
  OptionSheet,
  Screen,
  SectionLabel,
  Stepper,
  Text,
  type SheetOption,
} from '../components';
import { metaText, targetLabel } from '../format';
import { MAX_SETS, useRoutineEditor } from '../hooks/useRoutines';
import { useLocale } from '../LocaleProvider';
import { newPickerRequest, takePickedExercises } from '../pickerSelection';
import { splitUnit } from '../stats/logic';
import { equipmentLabel, muscleGroupLabel, t } from '../strings';
import { useTheme } from '../theme';
import { PressableScale } from '../components/PressableScale';

/** Rep ranges offered by the sheet (ruling "Rango de repeticiones en el editor"). */
const REP_RANGES: [number, number][] = [
  [1, 5],
  [3, 5],
  [5, 8],
  [6, 10],
  [8, 12],
  [10, 15],
  [12, 20],
  [15, 25],
];
/** Durations offered for timed exercises, in seconds. */
const DURATIONS = [20, 30, 45, 60, 90];

type Sheet = { kind: 'target' | 'menu'; index: number } | null;

export function RoutineEditorScreen({ routeId }: { routeId: string }) {
  const router = useRouter();
  const { colors, radius, font, space } = useTheme();
  const { language } = useLocale();
  const editor = useRoutineEditor(routeId);
  const { model, addExercises } = editor;
  const [request] = useState(newPickerRequest);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [saving, setSaving] = useState(false);
  // Synchronous guard: a double tap on Guardar must not create the routine twice.
  const savingRef = useRef(false);

  // Unsaved changes: Cancelar, Android back and the iOS swipe all ask before leaving.
  const disablePrevention = usePreventRemove(editor.dirty, ({ repeat }) => {
    Alert.alert(t('editor.discardTitle'), undefined, [
      { text: t('editor.keepEditing'), style: 'cancel' },
      {
        text: t('editor.discardConfirm'),
        style: 'destructive',
        onPress: () => {
          editor.discard();
          repeat();
        },
      },
    ]);
  });
  /** Leaves without the unsaved-changes prompt (after saving or deleting). */
  const leave = () => {
    disablePrevention();
    router.back();
  };

  // Exercises chosen in the picker arrive when this screen regains focus.
  useFocusEffect(
    useCallback(() => {
      const ids = takePickedExercises(request);
      if (ids) {
        addExercises(ids).catch((e: unknown) =>
          Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e)),
        );
      }
    }, [request, addExercises]),
  );

  const isNew = routeId === 'nueva';
  // With unsaved changes, usePreventRemove turns this into the discard prompt.
  const close = () => router.back();

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await editor.save();
      // Stay "saving" (button disabled) while the screen goes away.
      leave();
    } catch (e) {
      savingRef.current = false;
      setSaving(false);
      Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
    }
  };

  const duplicate = async () => {
    try {
      const copy = await editor.duplicate(t('editor.copySuffix'));
      router.replace(`/rutina/${copy}`);
    } catch (e) {
      Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
    }
  };

  const confirmDelete = () =>
    Alert.alert(t('editor.deleteTitle'), t('editor.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('editor.deleteConfirm'),
        style: 'destructive',
        onPress: () => {
          editor.deleteRoutine().then(
            () => leave(),
            (e: unknown) =>
              Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e)),
          );
        },
      },
    ]);

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <PressableScale
        accessibilityRole="button"
        onPress={close}
        style={{ minHeight: 44, minWidth: 64, justifyContent: 'center' }}
      >
        <Text muted style={{ fontFamily: font.family.semibold }}>
          {t('common.cancel')}
        </Text>
      </PressableScale>
      <Text
        variant="rowTitle"
        accessibilityRole="header"
        numberOfLines={1}
        style={{ flex: 1, textAlign: 'center' }}
      >
        {isNew ? t('editor.titleNew') : t('editor.titleEdit')}
      </Text>
      <Button
        label={t('editor.save')}
        onPress={save}
        disabled={!model || model.name.trim() === '' || saving}
        style={{ minHeight: 44, paddingHorizontal: 16 }}
      />
    </View>
  );

  if (editor.error) {
    return (
      <Screen padBottom>
        {header}
        <Text muted selectable>
          {isNew ? editor.error.message : t('editor.notFound')}
        </Text>
      </Screen>
    );
  }
  if (!model) return <Screen padBottom>{header}</Screen>;

  // Consecutive items of the same superset are drawn inside one tinted block.
  const blocks: { group: number | null; indexes: number[] }[] = [];
  model.exercises.forEach((e, i) => {
    const last = blocks[blocks.length - 1];
    if (last && e.supersetGroup !== null && last.group === e.supersetGroup) last.indexes.push(i);
    else blocks.push({ group: e.supersetGroup, indexes: [i] });
  });

  const sheetOptions = (): { title?: string; options: SheetOption[] } => {
    if (!sheet) return { options: [] };
    const i = sheet.index;
    const item = model.exercises[i];
    if (!item) return { options: [] };
    if (sheet.kind === 'target') {
      if (item.type === 'time') {
        return {
          title: t('editor.durationSheetTitle'),
          options: [
            ...DURATIONS.map((s) => ({
              label: t('editor.seconds', { n: s }),
              selected: item.targetDurationS === s,
              onPress: () => editor.setTarget(i, { kind: 'duration', seconds: s }),
            })),
            {
              label: t('editor.setsOnly'),
              selected: item.targetDurationS === null,
              onPress: () => editor.setTarget(i, { kind: 'duration', seconds: null }),
            },
          ],
        };
      }
      return {
        title: t('editor.rangeSheetTitle'),
        options: [
          ...REP_RANGES.map(([min, max]) => ({
            label: t('editor.reps', { min, max }),
            selected: item.repMin === min && item.repMax === max,
            onPress: () => editor.setTarget(i, { kind: 'reps', repMin: min, repMax: max }),
          })),
          {
            label: t('editor.setsOnly'),
            selected: item.repMin === null && item.repMax === null,
            onPress: () => editor.setTarget(i, { kind: 'reps', repMin: null, repMax: null }),
          },
        ],
      };
    }
    const next = model.exercises[i + 1];
    const options: SheetOption[] = [
      { label: t('editor.menuUp'), disabled: i === 0, onPress: () => editor.move(i, 'up') },
      {
        label: t('editor.menuDown'),
        disabled: i === model.exercises.length - 1,
        onPress: () => editor.move(i, 'down'),
      },
    ];
    if (next && (item.supersetGroup === null || next.supersetGroup !== item.supersetGroup)) {
      options.push({ label: t('editor.menuJoin'), onPress: () => editor.joinWithNext(i) });
    }
    if (item.supersetGroup !== null) {
      options.push({ label: t('editor.menuLeave'), onPress: () => editor.leaveSuperset(i) });
    }
    options.push(
      {
        label: t('editor.menuDetail'),
        afterClose: true,
        onPress: () => router.push(`/ejercicio/${item.exerciseId}`),
      },
      { label: t('editor.menuRemove'), onPress: () => editor.remove(i) },
    );
    return { title: exerciseName(item, language), options };
  };
  const { title: sheetTitle, options } = sheetOptions();

  const renderItem = (i: number) => (
    <EditorItemCard
      key={model.exercises[i].uid}
      item={model.exercises[i]}
      onLess={() => editor.changeSets(i, -1)}
      onMore={() => editor.changeSets(i, 1)}
      onSetSets={(n) => editor.setSets(i, n)}
      onTarget={() => setSheet({ kind: 'target', index: i })}
      onMenu={() => setSheet({ kind: 'menu', index: i })}
    />
  );

  return (
    <>
      <Screen padBottom>
        {header}

        <View style={{ gap: space.sm }}>
          <SectionLabel>{t('editor.name')}</SectionLabel>
          <TextInput
            value={model.name}
            onChangeText={editor.setName}
            placeholder={t('editor.namePlaceholder')}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t('editor.name')}
            maxLength={60}
            returnKeyType="done"
            style={{
              minHeight: 52,
              paddingHorizontal: 14,
              borderRadius: radius.button,
              borderCurve: 'continuous',
              borderWidth: 1.5,
              borderColor: colors.line,
              backgroundColor: colors.surface,
              color: colors.ink,
              fontFamily: font.family.condSemibold,
              fontSize: font.size.rowTitle,
            }}
          />
        </View>

        <View style={{ gap: 10 }}>
          <SectionLabel>{t('editor.exercises')}</SectionLabel>
          {model.exercises.length === 0 ? <Text muted>{t('editor.noExercises')}</Text> : null}
          {blocks.map((b) =>
            b.indexes.length > 1 ? (
              <View
                key={`group-${model.exercises[b.indexes[0]].uid}`}
                style={{
                  backgroundColor: colors.sunk,
                  borderRadius: radius.card,
                  borderCurve: 'continuous',
                  padding: 10,
                  gap: 10,
                }}
              >
                <Text variant="small" style={{ fontFamily: font.family.semibold, paddingLeft: 4 }}>
                  {t('editor.superset')}
                </Text>
                {b.indexes.map(renderItem)}
              </View>
            ) : (
              renderItem(b.indexes[0])
            ),
          )}
          <PressableScale
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/elegir-ejercicios', params: { request } })}
            style={({ pressed }) => ({
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: space.sm,
              borderRadius: radius.button,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: colors.line,
              backgroundColor: pressed ? colors.sunk : 'transparent',
            })}
          >
            <Icon name="plus" color={colors.ink} size={20} />
            <Text style={{ fontFamily: font.family.semibold }}>{t('editor.addExercise')}</Text>
          </PressableScale>
        </View>

        {model.id !== null ? (
          <View style={{ gap: space.sm, paddingTop: space.lg }}>
            <Button
              label={t('editor.duplicate')}
              variant="ghost"
              disabled={editor.dirty}
              onPress={duplicate}
            />
            <Button label={t('editor.delete')} variant="ghost" onPress={confirmDelete} />
          </View>
        ) : null}
      </Screen>
      <OptionSheet
        visible={sheet !== null}
        title={sheetTitle}
        options={options}
        onClose={() => setSheet(null)}
      />
    </>
  );
}

function EditorItemCard({
  item,
  onLess,
  onMore,
  onSetSets,
  onTarget,
  onMenu,
}: {
  item: RoutineEditorItem;
  onLess: () => void;
  onMore: () => void;
  /** Sets typed by tapping the number. */
  onSetSets: (n: number) => void;
  onTarget: () => void;
  onMenu: () => void;
}) {
  const { colors, radius, font, space } = useTheme();
  const { language } = useLocale();
  const subtitle = metaText([equipmentLabel(item.equipment), muscleGroupLabel(item.muscleGroup)]);
  const target = targetLabel(item);
  const [sets, setsUnit] = splitUnit(
    item.targetSets === 1 ? t('editor.setsOne') : t('editor.sets', { n: item.targetSets }),
  );
  return (
    <PressableScale
      onLongPress={onMenu}
      accessibilityHint={t('common.more')}
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        padding: space.md,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <ExerciseIcon
          exercise={{
            id: item.exerciseId,
            muscleGroup: item.muscleGroup,
            type: item.type,
            equipment: item.equipment,
          }}
          size={44}
        />
        <View style={{ flex: 1, gap: 1 }}>
          <Text variant="rowTitle" style={{ fontSize: 20, lineHeight: 23 }} numberOfLines={2}>
            {exerciseName(item, language)}
          </Text>
          {subtitle ? (
            <Text variant="small" muted numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${t('common.more')}: ${exerciseName(item, language)}`}
          onPress={onMenu}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.button,
            backgroundColor: pressed ? colors.sunk : 'transparent',
          })}
        >
          <Icon name="more" color={colors.muted} size={22} strokeWidth={3} />
        </PressableScale>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Stepper
          size="compact"
          style={{ flex: 1 }}
          value={sets}
          unit={setsUnit || undefined}
          valueLabel={t('editor.setsLabel')}
          entry={{
            value: item.targetSets,
            min: 1,
            max: MAX_SETS,
            decimals: 0,
            onSubmit: onSetSets,
          }}
          onDecrement={onLess}
          onIncrement={onMore}
          decrementLabel={t('editor.lessSets')}
          incrementLabel={t('editor.moreSets')}
          decrementDisabled={item.targetSets <= 1}
          incrementDisabled={item.targetSets >= MAX_SETS}
        />
        {target ? (
          <PressableScale
            accessibilityRole="button"
            onPress={onTarget}
            style={({ pressed }) => ({
              minHeight: 44,
              paddingHorizontal: 14,
              justifyContent: 'center',
              borderRadius: radius.button,
              borderCurve: 'continuous',
              backgroundColor: pressed ? colors.line : colors.sunk,
            })}
          >
            <Text tabular style={{ fontSize: 18, fontFamily: font.family.condBold }}>
              {target}
            </Text>
          </PressableScale>
        ) : null}
      </View>
    </PressableScale>
  );
}
