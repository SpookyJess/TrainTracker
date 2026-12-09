import { useLocalSearchParams } from 'expo-router';

import { ExerciseDetailScreen } from '../../src/ui/screens/ExerciseDetailScreen';

export default function EjercicioRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExerciseDetailScreen id={Number(id)} />;
}
