import { useLocalSearchParams } from 'expo-router';

import { ExercisePickerScreen } from '../src/ui/screens/ExercisePickerScreen';

/** Modal. `request` identifies the opener that receives the picked ids (see pickerSelection). */
export default function ElegirEjerciciosRoute() {
  const { request } = useLocalSearchParams<{ request?: string }>();
  return <ExercisePickerScreen request={request} />;
}
