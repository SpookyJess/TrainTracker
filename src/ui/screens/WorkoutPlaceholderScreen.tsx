import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, Card, Screen, Text } from '../components';
import { useActiveWorkout, useFinishWorkout } from '../hooks/useActiveWorkout';
import { t } from '../strings';

/**
 * Provisional workout screen so starting a workout works end to end. Task 5 replaces it with
 * the real workout-in-progress screen.
 */
export function WorkoutPlaceholderScreen() {
  const router = useRouter();
  const active = useActiveWorkout();
  const finish = useFinishWorkout();
  const [busy, setBusy] = useState(false);
  const workout = active.data;

  const onFinish = async () => {
    setBusy(true);
    try {
      await finish();
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (workout === undefined) return <Screen padBottom>{null}</Screen>;
  if (workout === null) {
    return (
      <Screen padBottom>
        <Text muted>{t('workout.none')}</Text>
        <Button label={t('common.back')} variant="ghost" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  return (
    <Screen padBottom>
      <Card>
        <Text variant="heading" accessibilityRole="header">
          {workout.routineName ?? t('workout.free')}
        </Text>
        <Text muted tabular>
          {t('home.activeProgress', { done: workout.completedSets, total: workout.totalSets })}
        </Text>
      </Card>
      <Button label={t('workout.finish')} onPress={onFinish} disabled={busy} />
    </Screen>
  );
}
