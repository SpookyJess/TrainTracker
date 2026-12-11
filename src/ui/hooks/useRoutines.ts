import { useCallback, useEffect, useState } from 'react';

import {
  deleteRoutine,
  duplicateRoutineNamed,
  editorItemsFor,
  getRoutineEditor,
  joinWithNext,
  leaveSuperset,
  listRoutineSummaries,
  moveEditorItem,
  newRoutineEditor,
  normalizeSupersets,
  pickNextRoutine,
  saveRoutine,
  type AppDatabase,
  type RoutineEditorItem,
  type RoutineEditorModel,
  type RoutineSummary,
} from '../../services';
import { useDatabase } from '../AppDataProvider';
import { useServiceQuery } from './useServiceQuery';
import { enqueue } from './writeQueue';

export interface RoutinesData {
  routines: RoutineSummary[];
  /** "Hoy toca" (see pickNextRoutine); null without routines. */
  next: RoutineSummary | null;
}

const loadRoutines = async (db: AppDatabase): Promise<RoutinesData> => {
  const [routines, next] = await Promise.all([listRoutineSummaries(db), pickNextRoutine(db)]);
  return { routines, next };
};

/** All routines plus the one that is due today; refetched on focus. */
export function useRoutines() {
  return useServiceQuery(loadRoutines);
}

/** Highest number of sets the editor's stepper allows. */
export const MAX_SETS = 10;

/** Value of the rep-range / duration sheet. */
export type TargetChoice =
  | { kind: 'reps'; repMin: number | null; repMax: number | null }
  | { kind: 'duration'; seconds: number | null };

/** An editor item with a local id, a stable React key across moves, joins and removals. */
export type EditorItem = RoutineEditorItem & { uid: number };
export type EditorModel = Omit<RoutineEditorModel, 'exercises'> & { exercises: EditorItem[] };

let lastUid = 0;

/**
 * Gives every item without one a fresh uid. The service helpers copy items with spread, so
 * existing uids survive them; anything new (load, add) gets one here.
 */
function withUids(model: RoutineEditorModel): EditorModel {
  return {
    ...model,
    exercises: model.exercises.map((e) => {
      const uid = (e as Partial<EditorItem>).uid;
      return typeof uid === 'number' ? { ...e, uid } : { ...e, uid: ++lastUid };
    }),
  };
}

/**
 * Local editing state of one routine. `routeId` is the route param: 'nueva' or a routine id.
 * Nothing is written until `save()`; the model is loaded once (not on focus) so returning from
 * the picker keeps unsaved edits.
 */
export function useRoutineEditor(routeId: string) {
  const db = useDatabase();
  const [model, setModel] = useState<EditorModel | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<RoutineEditorModel> => {
      if (routeId === 'nueva') return newRoutineEditor();
      const id = Number(routeId);
      if (!Number.isInteger(id)) throw new Error(`Invalid routine id ${routeId}`);
      return getRoutineEditor(db, id);
    };
    load().then(
      (m) => {
        if (active) setModel(withUids(m));
      },
      (e: unknown) => {
        if (active) setError(e instanceof Error ? e : new Error(String(e)));
      },
    );
    return () => {
      active = false;
    };
  }, [db, routeId]);

  const update = useCallback((change: (m: RoutineEditorModel) => RoutineEditorModel) => {
    setModel((m) => (m ? withUids(change(m)) : m));
    setDirty(true);
  }, []);

  const updateItem = useCallback(
    (index: number, patch: (item: RoutineEditorItem) => Partial<RoutineEditorItem>) =>
      update((m) => ({
        ...m,
        exercises: m.exercises.map((e, i) => (i === index ? { ...e, ...patch(e) } : e)),
      })),
    [update],
  );

  /** Appends exercises chosen in the picker, with the default targets for their type. */
  const addExercises = useCallback(
    async (exerciseIds: number[]) => {
      if (exerciseIds.length === 0) return;
      const items = await editorItemsFor(db, exerciseIds);
      update((m) => ({ ...m, exercises: [...m.exercises, ...items] }));
    },
    [db, update],
  );

  const actions = {
    /** Forget unsaved changes (the screen is about to close). */
    discard: () => setDirty(false),
    setName: (name: string) => update((m) => ({ ...m, name })),
    changeSets: (index: number, delta: number) =>
      updateItem(index, (e) => ({
        targetSets: Math.min(MAX_SETS, Math.max(1, e.targetSets + delta)),
      })),
    /** Sets typed by tapping the number: whole, clamped to 1..MAX_SETS. */
    setSets: (index: number, sets: number) =>
      updateItem(index, () => ({
        targetSets: Math.min(MAX_SETS, Math.max(1, Math.round(sets))),
      })),
    setTarget: (index: number, choice: TargetChoice) =>
      updateItem(index, () =>
        choice.kind === 'reps'
          ? { repMin: choice.repMin, repMax: choice.repMax }
          : { targetDurationS: choice.seconds },
      ),
    joinWithNext: (index: number) => update((m) => joinWithNext(m, index)),
    leaveSuperset: (index: number) => update((m) => leaveSuperset(m, index)),
    move: (index: number, direction: 'up' | 'down') =>
      update((m) => moveEditorItem(m, index, direction)),
    remove: (index: number) =>
      update((m) => ({
        ...m,
        exercises: normalizeSupersets(m.exercises.filter((_, i) => i !== index)),
      })),
    addExercises,
    /** Saves in one transaction; returns the routine id. */
    save: async (): Promise<number> => {
      if (!model) throw new Error('Routine not loaded');
      const id = await enqueue(() => saveRoutine(db, model));
      setDirty(false);
      return id;
    },
    /** Copies the saved routine as "<name> <suffix>"; returns the copy's id. */
    duplicate: async (suffix: string): Promise<number> => {
      if (!model?.id) throw new Error('Routine not saved');
      const id = model.id;
      return enqueue(() => duplicateRoutineNamed(db, id, suffix));
    },
    deleteRoutine: async (): Promise<void> => {
      if (!model?.id) return;
      const id = model.id;
      await enqueue(() => deleteRoutine(db, id));
      setDirty(false);
    },
  };

  return { model, error, dirty, ...actions };
}
