import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { RoutineSummary } from '../../services';
import { Button, Card, Icon, Screen, Text } from '../components';
import { lastDoneLabel, muscleGroupsList } from '../format';
import { useStartWorkout } from '../hooks/useActiveWorkout';
import { useRoutines } from '../hooks/useRoutines';
import { useLocale } from '../LocaleProvider';
import { t, tCount } from '../strings';
import { useTheme } from '../theme';

export function RoutinesScreen() {
  // Re-render in a new language at once (see i18n.ts).
  useLocale();
  const router = useRouter();
  const { colors } = useTheme();
  const routines = useRoutines();
  const starter = useStartWorkout();
  const now = new Date();
  const list = routines.data?.routines;

  return (
    <Screen>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 8,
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
          style={{ backgroundColor: colors.surface }}
        />
      </View>

      {routines.error ? (
        <Text muted selectable>
          {routines.error.message}
        </Text>
      ) : null}

      {list && list.length === 0 ? (
        <Card>
          <Text variant="bodyLarge">{t('routines.emptyTitle')}</Text>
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
  const { colors, radius, font, space } = useTheme();
  const meta = [tCount('count.exercises', routine.exerciseCount)];
  if (routine.muscleGroups.length > 0) meta.push(muscleGroupsList(routine.muscleGroups));
  const last = lastDoneLabel(routine.lastDoneAt, now);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${routine.name}, ${meta.join(', ')}, ${last}`}
      onPress={onOpen}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: pressed ? colors.surface2 : colors.surface,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.family.bold, fontSize: 17 }} numberOfLines={2}>
          {routine.name}
        </Text>
        <Text variant="small" muted numberOfLines={2}>
          {meta.join(' · ')}
        </Text>
        <Text variant="small" muted>
          {last}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('routines.start', { name: routine.name })}
        accessibilityState={{ disabled: starting }}
        disabled={starting}
        onPress={onStart}
        hitSlop={4}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.accent,
          opacity: starting ? 0.4 : pressed ? 0.75 : 1,
        })}
      >
        <Icon name="play" color={colors.onAccent} size={20} />
      </Pressable>
    </Pressable>
  );
}
