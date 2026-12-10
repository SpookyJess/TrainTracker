import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { ExerciseStatsView } from '../../services';
import { Icon, Screen, SectionLabel, Text } from '../components';
import { selectionHaptic } from '../haptics';
import { useExerciseStats } from '../hooks/useExerciseStats';
import {
  chartA11y,
  changePill,
  metricChange,
  metricLabel,
  metricPoints,
  metricShortLabel,
  metricsFor,
  metricValueText,
  sessionDateLabel,
  sessionSetsText,
  statCards,
  type StatsMetric,
} from '../stats/logic';
import { LineChart } from '../stats/LineChart';
import { t } from '../strings';
import { useTheme } from '../theme';

/**
 * Statistics of one exercise (mockup "Estadisticas"): the metric picker (weight × reps only),
 * the latest value with its 8-week change, the line chart, three fichas and the last sessions.
 */
export function ExerciseStatsScreen({ id }: { id: number }) {
  const router = useRouter();
  const { colors, font } = useTheme();
  const stats = useExerciseStats(id);
  const data = stats.data;

  return (
    <Screen padBottom>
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
          numberOfLines={2}
          style={{
            flex: 1,
            textAlign: 'center',
            fontFamily: font.family.bold,
            fontSize: font.size.bodyLarge + 1,
          }}
        >
          {data?.name ?? ''}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {stats.error ? (
        <Text muted selectable>
          {stats.error.message}
        </Text>
      ) : data === null ? (
        <Text muted>{t('detail.notFound')}</Text>
      ) : data ? (
        data.view.series.primary.length === 0 ? (
          <Text muted style={{ textAlign: 'center', paddingVertical: 48 }}>
            {t('stats.empty')}
          </Text>
        ) : (
          <StatsBody view={data.view} now={data.now} />
        )
      ) : (
        <ActivityIndicator
          accessibilityLabel={t('app.loading')}
          color={colors.muted}
          style={{ paddingVertical: 48 }}
        />
      )}
    </Screen>
  );
}

function StatsBody({ view, now }: { view: ExerciseStatsView; now: string }) {
  const { colors, radius, font, space } = useTheme();
  const metrics = metricsFor(view.type);
  const [chosen, setChosen] = useState<StatsMetric>(metrics[0]);
  const metric = metrics.includes(chosen) ? chosen : metrics[0];
  const points = metricPoints(view, metric);
  const last = points[points.length - 1];
  const pill = changePill(view.type, metric, metricChange(view, metric, now));
  const cards = statCards(view);

  return (
    <>
      {metrics.length > 1 ? (
        <Segmented
          options={metrics.map((m) => ({ value: m, label: metricShortLabel(m) }))}
          value={metric}
          onChange={(m) => {
            selectionHaptic();
            setChosen(m);
          }}
        />
      ) : null}

      <View style={{ gap: space.xs }}>
        <Text muted style={{ fontSize: font.size.small }}>
          {metricLabel(view.type, metric)}
        </Text>
        <Text
          selectable
          tabular
          style={{ fontSize: 40, lineHeight: 46, fontFamily: font.family.bold }}
        >
          {last ? metricValueText(view.type, metric, last.value) : '–'}
        </Text>
        {pill ? (
          <View
            accessible
            accessibilityLabel={pill.accessibilityLabel}
            style={{
              alignSelf: 'flex-start',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: radius.pill,
              backgroundColor: colors.tint,
            }}
          >
            {pill.direction === 'none' ? null : (
              <Text style={{ fontFamily: font.family.semibold, fontSize: font.size.small }}>
                {pill.direction === 'up' ? '↑' : '↓'}
              </Text>
            )}
            <Text tabular style={{ fontFamily: font.family.semibold, fontSize: font.size.small }}>
              {pill.text}
            </Text>
          </View>
        ) : null}
      </View>

      <LineChart
        values={points.map((p) => p.value)}
        accessibilityLabel={chartA11y(view.type, metric, points)}
      />

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {cards.map((c) => (
          <View
            key={c.label}
            accessible
            accessibilityLabel={`${c.label}: ${c.value}`}
            style={{
              flex: 1,
              gap: 2,
              padding: space.md,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.card,
              borderCurve: 'continuous',
            }}
          >
            <Text muted numberOfLines={1} style={{ fontSize: font.size.label + 1 }}>
              {c.label}
            </Text>
            <Text
              tabular
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontFamily: font.family.bold, fontSize: font.size.bodyLarge }}
            >
              {c.value}
            </Text>
          </View>
        ))}
      </View>

      {view.lastSessions.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t('stats.lastSessions')}</SectionLabel>
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.card,
              borderCurve: 'continuous',
              overflow: 'hidden',
            }}
          >
            {view.lastSessions.map((s, i) => {
              const date = sessionDateLabel(s.date);
              const sets = sessionSetsText(view.type, s.sets);
              return (
                <View
                  key={s.workoutId}
                  accessible
                  accessibilityLabel={`${date}: ${sets}`}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: space.md,
                    minHeight: 44,
                    paddingHorizontal: space.lg,
                    paddingVertical: 10,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: colors.border,
                  }}
                >
                  <Text muted>{date}</Text>
                  <Text
                    tabular
                    selectable
                    style={{ flexShrink: 1, textAlign: 'right', fontFamily: font.family.bold }}
                  >
                    {sets}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors, radius, font } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('stats.metrics')}
      style={{
        flexDirection: 'row',
        padding: 4,
        gap: 4,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        backgroundColor: colors.surface2,
      }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) onChange(o.value);
            }}
            style={{
              flex: 1,
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.button - 3,
              borderCurve: 'continuous',
              backgroundColor: selected ? colors.surface : 'transparent',
            }}
          >
            <Text
              muted={!selected}
              style={{
                fontSize: font.size.body - 1,
                fontFamily: selected ? font.family.bold : font.family.semibold,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
