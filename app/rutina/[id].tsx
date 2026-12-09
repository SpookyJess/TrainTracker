import { useLocalSearchParams } from 'expo-router';

import { RoutineEditorScreen } from '../../src/ui/screens/RoutineEditorScreen';

/** `/rutina/nueva` creates a routine; `/rutina/<id>` edits one. */
export default function RutinaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // key: a fresh editor state per routine (e.g. after "Duplicar" replaces the route).
  return <RoutineEditorScreen key={id} routeId={id} />;
}
