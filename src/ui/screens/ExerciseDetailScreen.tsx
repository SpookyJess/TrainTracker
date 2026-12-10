import { useRouter } from 'expo-router';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { exerciseName, exerciseSteps, type ExerciseDetail } from '../../services';
import { Button, Chip, ExerciseImage, Icon, Screen, SectionLabel, Text } from '../components';
import { useExerciseDetail } from '../hooks/useExercises';
import { useLocale } from '../LocaleProvider';
import { muscleGroupLabel, muscleLabel, t, type StringKey } from '../strings';
import { useTheme } from '../theme';

/** Reference rep ranges by goal (spec §5.5). */
const RANGES: [StringKey, StringKey][] = [
  ['detail.strength', 'detail.strengthRange'],
  ['detail.hypertrophy', 'detail.hypertrophyRange'],
  ['detail.endurance', 'detail.enduranceRange'],
];

export function ExerciseDetailScreen({ id }: { id: number }) {
  const router = useRouter();
  const { colors, font } = useTheme();
  const { language } = useLocale();
  const detail = useExerciseDetail(id);
  const exercise = detail.data;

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
          {exercise ? exerciseName(exercise, language) : ''}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {detail.error ? (
        <Text muted selectable>
          {detail.error.message}
        </Text>
      ) : exercise === null ? (
        <Text muted>{t('detail.notFound')}</Text>
      ) : exercise ? (
        <>
          <DetailBody exercise={exercise} />
          <Button
            label={t('detail.stats')}
            variant="ghost"
            onPress={() => router.push(`/estadisticas/${exercise.id}`)}
          />
        </>
      ) : null}
    </Screen>
  );
}

function DetailBody({ exercise }: { exercise: ExerciseDetail }) {
  const { colors, radius, font, space } = useTheme();
  const { language } = useLocale();
  const name = exerciseName(exercise, language);
  const { width } = useWindowDimensions();
  const photo = Math.floor((width - space.lg * 2 - space.sm) / 2);
  const { steps, untranslated: english } = exerciseSteps(exercise, language);
  const primary =
    exercise.primaryMuscles.length > 0 ? exercise.primaryMuscles : [exercise.muscleGroup];
  const primaryLabel = (k: string) =>
    exercise.primaryMuscles.length > 0 ? muscleLabel(k) : muscleGroupLabel(k);

  return (
    <>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {(['detail.start', 'detail.end'] as const).map((key, i) => (
          <View key={key} style={{ gap: space.xs, alignItems: 'center' }}>
            <ExerciseImage
              imageKey={exercise.images[i]}
              size={photo}
              radius={radius.card}
              accessibilityLabel={`${t(key)}: ${name}`}
            />
            <Text variant="small" muted>
              {t(key)}
            </Text>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {primary.map((m) => (
          <Chip key={`p-${m}`} label={t('detail.primary', { muscle: primaryLabel(m) })} selected />
        ))}
        {exercise.secondaryMuscles.map((m) => (
          <Chip key={`s-${m}`} label={muscleLabel(m)} />
        ))}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t('detail.howTo')}</SectionLabel>
        {english ? (
          <Text variant="small" muted>
            {t('detail.englishOnly')}
          </Text>
        ) : null}
        {steps.length === 0 ? <Text muted>{t('detail.noSteps')}</Text> : null}
        {steps.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: space.sm }}>
            <Text tabular style={{ minWidth: 18, lineHeight: 22 }}>
              {`${i + 1}.`}
            </Text>
            <Text style={{ flex: 1, lineHeight: 22 }}>{s}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t('detail.repRanges')}</SectionLabel>
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: radius.card,
            overflow: 'hidden',
          }}
        >
          {RANGES.map(([goal, range], i) => (
            <View
              key={goal}
              accessible
              accessibilityLabel={`${t(goal)}: ${t(range)}`}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                minHeight: 44,
                paddingHorizontal: space.lg,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: colors.border,
              }}
            >
              <Text style={{ fontFamily: font.family.semibold }}>{t(goal)}</Text>
              <Text muted tabular>
                {t(range)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}
