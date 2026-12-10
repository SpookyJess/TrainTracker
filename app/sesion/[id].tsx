import { useLocalSearchParams } from 'expo-router';

import { WorkoutScreen } from '../../src/ui/screens/WorkoutScreen';

/** A finished session, opened from Historial to correct it. */
export default function SesionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WorkoutScreen mode="edit" workoutId={Number(id)} />;
}
