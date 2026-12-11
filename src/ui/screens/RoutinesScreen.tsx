import { useRouter } from 'expo-router';
import { View } from 'react-native';

import type { RoutineSummary } from '../../services';
import { Button, Card, Icon, Screen, Text } from '../components';
import { lastDoneLabel, metaText, muscleGroupsList } from '../format';
import { useStartWorkout } from '../hooks/useActiveWorkout';
import { useRoutines } from '../hooks/useRoutines';
import { useLocale } from '../LocaleProvider';
import { t, tCount } from '../strings';
import { NOTCH, useTheme } from '../theme';
import { PressableScale } from '../components/PressableScale';

export function RoutinesScreen() {
  // Re-render in a new language at once (see i18n.ts).
  useLocale();
  const router = useRouter();
  const routines = useRoutines();
  const starter = useStartWorkout();
  const now = new Date();
  const list = routines.data?.routines;

  return (
    <Screen contentStyle={{ gap: 10 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 8,
          paddingBottom: 6,
        }}
      >
        <Text variant="title" accessibilityRole="header">
          {t('routines.title')}
        </Text>
        <Button
          label={t('routines.new')}
          accessibilityLabel={t('routines.newA11y')}
          icon="plus"
          variant="ghost"
          onPress={() => router.push('/rutina/nueva')}
        />
      </View>

      {routines.error ? (
        <Text muted selectable>
          {routines.error.message}
        </Text>
      ) : null}

      {list && list.length === 0 ? (
        <Card>
          <Text variant="rowTitle">{t('routines.emptyTitle')}</Text>
          <Text muted>{t('routines.emptyBody')}</Text>
        </Card>
      ) : null}

      {list?.map((r) => (
        <RoutineCard
          key={r.id}
          routine={r}
          now={now}
          onOpen={() => router.push(`/rutina/${r.id}`)}
          onStart={() => starter.startRoutine(r.id)}
          starting={starter.starting}
        />
      ))}
    </Screen>
  );
}

/** A routine: family notch, condensed name, what it trains, when it was last done and ▷. */
function RoutineCard({
  routine,
  now,
  onOpen,
  onStart,
  starting,
}: {
  routine: RoutineSummary;
  now: Date;
  onOpen: () => void;
  onStart: () => void;
  starting: boolean;
}) {
  const { colors, radius, space } = useTheme();
  const meta = metaText([
    tCount('count.exercises', routine.exerciseCount),
    routine.muscleGroups.length > 0 ? muscleGroupsList(routine.muscleGroups) : null,
  ]);
  const last = lastDoneLabel(routine.lastDoneAt, now);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${routine.name}, ${meta}, ${last}`}
      onPress={onOpen}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: 14,
        paddingLeft: routine.family ? 10 : space.lg,
        paddingRight: space.md,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        backgroundColor: pressed ? colors.sunk : colors.surface,
      })}
    >
      {routine.family ? (
        <View
          style={{
            width: NOTCH,
            alignSelf: 'stretch',
            borderRadius: NOTCH / 2,
            backgroundColor: colors[routine.family],
          }}
        />
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="rowTitle" numberOfLines={2}>
          {routine.name}
        </Text>
        <Text variant="small" muted numberOfLines={2}>
          {meta}
        </Text>
        <Text variant="small" muted>
          {last}
        </Text>
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('routines.start', { name: routine.name })}
        accessibilityState={{ disabled: starting }}
        disabled={starting}
        onPress={onStart}
        hitSlop={4}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: radius.button,
          borderCurve: 'continuous',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.action,
          opacity: starting ? 0.4 : pressed ? 0.8 : 1,
        })}
      >
        <Icon name="play" color={colors.onAction} size={20} strokeWidth={2.4} />
      </PressableScale>
    </PressableScale>
  );
}
