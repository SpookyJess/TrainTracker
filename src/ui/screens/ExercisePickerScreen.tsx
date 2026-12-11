import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { exerciseName, MUSCLE_GROUPS, sortByName, type Exercise } from '../../services';
import { BackHeader, Button, Chip, ExerciseIcon, Icon, Text } from '../components';
import { useExerciseList } from '../hooks/useExercises';
import { useLocale } from '../LocaleProvider';
import { deliverPickedExercises } from '../pickerSelection';
import { equipmentLabel, muscleGroupLabel, t } from '../strings';
import { useTheme } from '../theme';
import { PressableScale } from '../components/PressableScale';

/**
 * Multi-select exercise picker (modal). Confirming hands the ids, in tap order, to the opener
 * through pickerSelection under the `request` id it passed. Long-press a row for its ficha.
 */
export function ExercisePickerScreen({ request }: { request: string | undefined }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, font, space } = useTheme();
  const [group, setGroup] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const list = useExerciseList(group, search);
  const { language } = useLocale();
  // The service lists them in Spanish order; in English they are re-sorted by English name.
  const exercises = useMemo(
    () =>
      list.data && language === 'en'
        ? sortByName(list.data, (e) => exerciseName(e, 'en'))
        : list.data,
    [list.data, language],
  );

  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  // "Añadir" and × leave the modal once, however many times they are tapped.
  const closing = useRef(false);
  const dismiss = (ids: number[] | null) => {
    if (closing.current) return;
    closing.current = true;
    if (request && ids) deliverPickedExercises(request, ids);
    router.back();
  };
  const confirm = () => dismiss(selected);

  const addLabel =
    selected.length === 0
      ? t('picker.addNone')
      : selected.length === 1
        ? t('picker.addOne')
        : t('picker.addMany', { n: selected.length });

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <BackHeader icon="x" backLabel={t('picker.close')} onBack={() => dismiss(null)} />
      <Text variant="title" accessibilityRole="header">
        {t('picker.title')}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          minHeight: 44,
          paddingHorizontal: space.md,
          borderRadius: radius.button,
          borderCurve: 'continuous',
          backgroundColor: colors.sunk,
        }}
      >
        <Icon name="search" color={colors.muted} size={18} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('picker.search')}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t('picker.search')}
          returnKeyType="search"
          autoCorrect={false}
          style={{
            flex: 1,
            minHeight: 44,
            color: colors.ink,
            fontFamily: font.family.medium,
            fontSize: font.size.body,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {MUSCLE_GROUPS.map((g) => {
          const on = group === g;
          return (
            <Chip
              key={g}
              label={muscleGroupLabel(g)}
              selected={on}
              onPress={() => setGroup(on ? null : g)}
            />
          );
        })}
      </View>
    </View>
  );

  const renderRow = ({ item }: { item: Exercise }) => {
    const on = selected.includes(item.id);
    const sub = equipmentLabel(item.equipment) ?? muscleGroupLabel(item.muscleGroup);
    const name = exerciseName(item, language);
    return (
      <PressableScale
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={`${name}, ${sub}`}
        onPress={() => toggle(item.id)}
        onLongPress={() => router.push(`/ejercicio/${item.id}`)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          padding: space.sm - 2,
          paddingRight: space.md - 2,
          borderRadius: radius.button,
          borderCurve: 'continuous',
          borderWidth: 2,
          borderColor: on ? colors.ink : 'transparent',
          backgroundColor: pressed ? colors.sunk : colors.surface,
        })}
      >
        <ExerciseIcon exercise={item} size={52} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text variant="rowTitle" style={{ fontSize: 20, lineHeight: 23 }} numberOfLines={2}>
            {name}
          </Text>
          <Text variant="small" muted numberOfLines={1}>
            {sub}
          </Text>
        </View>
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: radius.row - 2,
            borderCurve: 'continuous',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: on ? colors.action : colors.line,
            backgroundColor: on ? colors.action : 'transparent',
          }}
        >
          {on ? <Icon name="check" color={colors.onAction} size={16} strokeWidth={2.6} /> : null}
        </View>
      </PressableScale>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={exercises ?? []}
        extraData={language}
        keyExtractor={(e) => String(e.id)}
        renderItem={renderRow}
        ListHeaderComponent={header}
        ListEmptyComponent={
          list.data || list.error ? (
            <Text muted style={{ textAlign: 'center', paddingVertical: space.xl }}>
              {list.error ? list.error.message : t('picker.empty')}
            </Text>
          ) : undefined
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingTop: insets.top + space.sm,
          paddingHorizontal: space.lg,
          paddingBottom: space.lg,
          gap: space.sm,
        }}
      />
      <View
        style={{
          paddingHorizontal: space.lg,
          paddingTop: space.md,
          paddingBottom: insets.bottom + space.md,
          borderTopWidth: 1,
          borderTopColor: colors.line,
          backgroundColor: colors.surface,
        }}
      >
        <Button label={addLabel} onPress={confirm} disabled={selected.length === 0} />
      </View>
    </View>
  );
}
