import { useLocalSearchParams } from 'expo-router';

import { ExerciseStatsScreen } from '../../src/ui/screens/ExerciseStatsScreen';

export default function EstadisticasRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExerciseStatsScreen id={Number(id)} />;
}
