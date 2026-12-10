import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { exerciseName, MUSCLE_GROUPS, sortByName, type Exercise } from '../../services';
import { Button, ExerciseImage, Icon, Text } from '../components';
import { useExerciseList } from '../hooks/useExercises';
import { useLocale } from '../LocaleProvider';
import { deliverPickedExercises } from '../pickerSelection';
import { equipmentLabel, muscleGroupLabel, t } from '../strings';
import { useTheme } from '../theme';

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
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('picker.close')}
          onPress={() => dismiss(null)}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="x" color={colors.text} size={22} />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={{
            flex: 1,
            textAlign: 'center',
            fontFamily: font.family.bold,
            fontSize: font.size.bodyLarge + 1,
          }}
        >
          {t('picker.title')}
        </Text>
        <View style={{ width: 44 }} />
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          minHeight: 44,
          paddingHorizontal: space.md,
          borderRadius: radius.button,
          backgroundColor: colors.surface2,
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
            color: colors.text,
            fontFamily: font.family.regular,
            fontSize: font.size.body,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {MUSCLE_GROUPS.map((g) => {
          const on = group === g;
          return (
            <Pressable
              key={g}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setGroup(on ? null : g)}
              style={({ pressed }) => ({
                minHeight: 44,
                justifyContent: 'center',
                paddingHorizontal: 14,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? colors.text : colors.border,
                backgroundColor: on ? colors.text : colors.surface,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Text
                style={{
                  fontFamily: font.family.semibold,
                  fontSize: font.size.small,
                  color: on ? colors.bg : colors.text,
                }}
              >
                {muscleGroupLabel(g)}
              </Text>
            </Pressable>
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
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={`${name}, ${sub}`}
        onPress={() => toggle(item.id)}
        onLongPress={() => router.push(`/ejercicio/${item.id}`)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          padding: space.sm,
          paddingRight: space.md,
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: on ? colors.text : colors.border,
          backgroundColor: pressed ? colors.surface2 : colors.surface,
        })}
      >
        <ExerciseImage imageKey={item.imageStart} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.family.semibold }} numberOfLines={2}>
            {name}
          </Text>
          <Text variant="small" muted numberOfLines={1}>
            {sub}
          </Text>
        </View>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: on ? colors.accent : colors.border,
            backgroundColor: on ? colors.accent : 'transparent',
          }}
        >
          <Icon name="check" color={on ? colors.onAccent : colors.muted} size={16} />
        </View>
      </Pressable>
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
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Button label={addLabel} onPress={confirm} disabled={selected.length === 0} />
      </View>
    </View>
  );
}
