import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { RecordRow } from '../../services';
import { Icon, ListRow, Text } from '../components';
import { useRecords } from '../hooks/useRecords';
import { recordDateLabel } from '../profile/logic';
import { filterBySearch } from '../search';
import { recordText } from '../stats/logic';
import { t } from '../strings';
import { useTheme } from '../theme';

/**
 * Récords: the best set of every exercise, with a search box (the list is loaded once and
 * filtered in memory, ignoring accents and case). A row opens the exercise's statistics.
 */
export function RecordsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, font, space } = useTheme();
  const records = useRecords();
  const [search, setSearch] = useState('');
  const all = records.data;
  const shown = useMemo(
    () => (all ? filterBySearch(all, search, (r) => `${r.name} ${r.nameEn ?? ''}`) : undefined),
    [all, search],
  );

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="back" color={colors.text} size={22} />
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
          {t('records.title')}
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
          placeholder={t('records.search')}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t('records.search')}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          style={{
            flex: 1,
            minHeight: 44,
            color: colors.text,
            fontFamily: font.family.regular,
            fontSize: font.size.body,
          }}
        />
      </View>
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + space.sm,
        paddingBottom: insets.bottom + space.lg,
        paddingHorizontal: space.lg,
      }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      data={shown ?? []}
      keyExtractor={(r) => String(r.exerciseId)}
      ListHeaderComponent={header}
      ItemSeparatorComponent={Separator}
      ListEmptyComponent={
        records.error ? (
          <Text muted selectable>
            {records.error.message}
          </Text>
        ) : !all ? (
          <ActivityIndicator
            accessibilityLabel={t('app.loading')}
            color={colors.muted}
            style={{ paddingVertical: 48 }}
          />
        ) : all.length === 0 ? (
          <View style={{ gap: space.xs, paddingVertical: 48, alignItems: 'center' }}>
            <Text variant="bodyLarge">{t('records.emptyTitle')}</Text>
            <Text muted style={{ textAlign: 'center' }}>
              {t('records.emptyBody')}
            </Text>
          </View>
        ) : (
          <Text muted style={{ textAlign: 'center', paddingVertical: 48 }}>
            {t('records.noMatch', { query: search.trim() })}
          </Text>
        )
      }
      renderItem={({ item }) => (
        <RecordItem record={item} onPress={() => router.push(`/estadisticas/${item.exerciseId}`)} />
      )}
    />
  );
}

function Separator() {
  const { space } = useTheme();
  return <View style={{ height: space.sm }} />;
}

function RecordItem({ record, onPress }: { record: RecordRow; onPress: () => void }) {
  const { font } = useTheme();
  const what = recordText(record.type, record.best);
  const date = recordDateLabel(record.date);
  return (
    <ListRow
      title={record.name}
      subtitle={date}
      accessibilityLabel={t('records.rowA11y', { name: record.name, record: what, date })}
      onPress={onPress}
      trailing={
        <Text tabular style={{ fontFamily: font.family.bold }}>
          {what}
        </Text>
      }
    />
  );
}
