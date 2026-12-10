import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import {
  exerciseName,
  groupFamily,
  type ExerciseStatsView,
  type MovementFamily,
  type WeightUnit,
} from '../../services';
import {
  BackHeader,
  ExerciseIcon,
  RecordDisc,
  Screen,
  SectionLabel,
  Segmented,
  Text,
} from '../components';
import { selectionHaptic } from '../haptics';
import { useExerciseStats } from '../hooks/useExerciseStats';
import { useLocale } from '../LocaleProvider';
import {
  chartA11y,
  changePill,
  metricChange,
  metricLabel,
  metricPoints,
  metricShortLabel,
  metricsFor,
  metricValueText,
  recordText,
  sessionDateLabel,
  sessionSetsText,
  splitUnit,
  statCards,
  type StatsMetric,
} from '../stats/logic';
import { LineChart } from '../stats/LineChart';
import { t } from '../strings';
import { useTheme } from '../theme';

/**
 * Statistics of one exercise (mockup "R-Estadisticas"): its pictogram and name, the metric
 * picker (weight × reps only), the latest value as a 76 px figure with its 8-week change, a
 * one-stroke chart whose last point takes the family color, the best set with the record disc,
 * the other figures and the last sessions written as in the notebook.
 */
export function ExerciseStatsScreen({ id }: { id: number }) {
  const router = useRouter();
  const { colors, space } = useTheme();
  const { language, unit } = useLocale();
  const stats = useExerciseStats(id);
  const data = stats.data;

  return (
    <Screen padBottom contentStyle={{ gap: space.lg }}>
      <BackHeader onBack={() => router.back()} label={t('stats.title')} />

      {data ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <ExerciseIcon exercise={data.exercise} size={56} />
          <Text variant="title" accessibilityRole="header" style={{ flex: 1, lineHeight: 34 }}>
            {exerciseName(data.names, language)}
          </Text>
        </View>
      ) : null}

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
          <StatsBody
            view={data.view}
            now={data.now}
            unit={unit}
            family={groupFamily(data.exercise.muscleGroup)}
          />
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

function StatsBody({
  view,
  now,
  unit,
  family,
}: {
  view: ExerciseStatsView;
  now: string;
  unit: WeightUnit;
  family: MovementFamily | null;
}) {
  const { colors, radius, font, space } = useTheme();
  const metrics = metricsFor(view.type);
  const [chosen, setChosen] = useState<StatsMetric>(metrics[0]);
  const metric = metrics.includes(chosen) ? chosen : metrics[0];
  const points = metricPoints(view, metric);
  const last = points[points.length - 1];
  const pill = changePill(view.type, metric, metricChange(view, metric, now), unit);
  const bestLabel = t('stats.cardBestSet');
  const cards = statCards(view, unit).filter((c) => c.label !== bestLabel);
  const best = view.cards.bestSet ? recordText(view.type, view.cards.bestSet, unit) : null;
  const valueText = last ? metricValueText(view.type, metric, last.value, unit) : '–';
  const [figure, figureUnit] = splitUnit(valueText);
  const block = {
    backgroundColor: colors.surface,
    borderRadius: radius.button,
    borderCurve: 'continuous' as const,
  };

  return (
    <>
      {metrics.length > 1 ? (
        <Segmented
          options={metrics.map((m) => ({ value: m, label: metricShortLabel(m) }))}
          value={metric}
          accessibilityLabel={t('stats.metrics')}
          onChange={(m) => {
            selectionHaptic();
            setChosen(m);
          }}
        />
      ) : null}

      <View style={{ gap: 2 }}>
        <Text muted>{metricLabel(view.type, metric)}</Text>
        <Text
          selectable
          tabular
          accessibilityLabel={valueText}
          style={{
            fontSize: font.size.hero,
            lineHeight: 78,
            letterSpacing: -1,
            fontFamily: font.family.condBold,
          }}
        >
          {figure}
          {figureUnit ? (
            <Text style={{ fontSize: 34, letterSpacing: 0, fontFamily: font.family.condBold }}>
              {` ${figureUnit}`}
            </Text>
          ) : null}
        </Text>
        {pill ? (
          <Text
            tabular
            accessibilityLabel={pill.accessibilityLabel}
            style={{
              fontFamily: font.family.semibold,
              color: pill.direction === 'up' ? colors.up : colors.muted,
            }}
          >
            {pill.text}
          </Text>
        ) : null}
      </View>

      <LineChart
        values={points.map((p) => p.value)}
        lastColor={family ? colors[family] : colors.ink}
        accessibilityLabel={chartA11y(view.type, metric, points, unit)}
      />

      {best ? (
        <View
          accessible
          accessibilityLabel={`${t('stats.bestSet')}: ${best}`}
          style={[
            block,
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              paddingVertical: space.md,
              paddingHorizontal: 14,
            },
          ]}
        >
          <RecordDisc size={40} />
          <View style={{ flex: 1 }}>
            <Text muted variant="small">
              {t('stats.bestSet')}
            </Text>
            <Text tabular style={{ fontSize: 24, fontFamily: font.family.condBold }}>
              {best}
            </Text>
          </View>
        </View>
      ) : null}

      {cards.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {cards.map((c) => (
            <View
              key={c.label}
              accessible
              accessibilityLabel={`${c.label}: ${c.value}`}
              style={[block, { flex: 1, gap: 2, padding: space.md }]}
            >
              <Text muted variant="small" numberOfLines={1}>
                {c.label}
              </Text>
              <Text
                tabular
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ fontFamily: font.family.condBold, fontSize: 22 }}
              >
                {c.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {view.lastSessions.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t('stats.lastSessions')}</SectionLabel>
          <View style={[block, { paddingVertical: space.xs, paddingHorizontal: 14 }]}>
            {view.lastSessions.map((s, i) => {
              const date = sessionDateLabel(s.date);
              const sets = sessionSetsText(view.type, s.sets, unit);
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
                    paddingVertical: 8,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: colors.line,
                  }}
                >
                  <Text muted>{date}</Text>
                  <Text
                    tabular
                    selectable
                    style={{
                      flexShrink: 1,
                      textAlign: 'right',
                      fontSize: 19,
                      fontFamily: font.family.condSemibold,
                    }}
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
