import { spanishSortKey } from '../db/exerciseRepo';
import {
  createRoutine,
  deleteRoutine as deleteRoutineRow,
  duplicateRoutine,
  getRoutine,
  renameRoutine,
  replaceRoutineExercises,
  type RoutineExerciseInput,
} from '../db/routineRepo';
import type { SqlDatabase } from '../db/SqlDatabase';
import { routineFamily, type MovementFamily } from '../domain/families';
import type { ExerciseType } from '../domain/types';
import { todayKey } from './days';

/** One routine as listed on Inicio and Rutinas. */
export interface RoutineSummary {
  id: number;
  name: string;
  createdAt: string;
  exerciseCount: number;
  /** Distinct muscle groups of its exercises, in routine order (keys such as 'chest'). */
  muscleGroups: string[];
  /** The movement family most of its exercises belong to (ties: the first's); null if empty. */
  family: MovementFamily | null;
  /** Its first exercises (up to PREVIEW_EXERCISES), for their pictograms on Inicio. */
  preview: RoutinePreviewExercise[];
  /** `started_at` of the last finished workout of this routine, or null if never done. */
  lastDoneAt: string | null;
}

/** What a pictogram needs of an exercise (see src/ui/icons). */
export interface RoutinePreviewExercise {
  id: number;
  muscleGroup: string;
  type: ExerciseType;
  equipment: string | null;
}

/** How many exercises a routine summary previews. */
export const PREVIEW_EXERCISES = 3;

/** One exercise in the routine editor, with what the editor needs to draw it. */
export interface RoutineEditorItem {
  exerciseId: number;
  nameEs: string;
  nameEn: string;
  type: ExerciseType;
  muscleGroup: string;
  /** Equipment key (e.g. 'barbell'), or null when unknown. */
  equipment: string | null;
  /** Library image keys (start, end); empty for custom exercises. */
  images: string[];
  /** Items with the same number that sit next to each other form a superset. */
  supersetGroup: number | null;
  targetSets: number;
  /** null with repMax null = "Solo series" (no rep range). */
  repMin: number | null;
  repMax: number | null;
  /** Target seconds per set for timed exercises. */
  targetDurationS: number | null;
  /** Rest after a set (kept in the database; unused since there is no rest timer). */
  restS: number | null;
}

/** Editable copy of a routine. `id` is null for a routine that has not been saved yet. */
export interface RoutineEditorModel {
  id: number | null;
  name: string;
  exercises: RoutineEditorItem[];
}

const defaultNow = (): string => new Date().toISOString();

/** Default targets for an exercise added to a routine. */
export const DEFAULT_TARGETS: Record<
  ExerciseType,
  Pick<RoutineEditorItem, 'targetSets' | 'repMin' | 'repMax' | 'targetDurationS'>
> = {
  weight_reps: { targetSets: 3, repMin: 8, repMax: 12, targetDurationS: null },
  bodyweight: { targetSets: 3, repMin: 8, repMax: 12, targetDurationS: null },
  time: { targetSets: 3, repMin: null, repMax: null, targetDurationS: 30 },
  cardio: { targetSets: 1, repMin: null, repMax: null, targetDurationS: null },
};

interface ExerciseInfoRow {
  id: number;
  name_es: string;
  name_en: string;
  type: ExerciseType;
  muscle_group: string;
  equipment: string | null;
  image_start: string | null;
  image_end: string | null;
}

type ExerciseInfo = Pick<
  RoutineEditorItem,
  'exerciseId' | 'nameEs' | 'nameEn' | 'type' | 'muscleGroup' | 'equipment' | 'images'
>;

async function exerciseInfo(db: SqlDatabase, ids: number[]): Promise<Map<number, ExerciseInfo>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const rows = await db.all<ExerciseInfoRow>(
    `SELECT id, name_es, name_en, type, muscle_group, equipment, image_start, image_end
     FROM exercises WHERE id IN (${unique.map(() => '?').join(', ')})`,
    unique,
  );
  return new Map(
    rows.map((r) => [
      r.id,
      {
        exerciseId: r.id,
        nameEs: r.name_es,
        nameEn: r.name_en,
        type: r.type,
        muscleGroup: r.muscle_group,
        equipment: r.equipment,
        images: [r.image_start, r.image_end].filter((k): k is string => k !== null),
      },
    ]),
  );
}

function infoOf(map: Map<number, ExerciseInfo>, id: number): ExerciseInfo {
  const info = map.get(id);
  if (!info) throw new Error(`Exercise ${id} not found`);
  return info;
}

/** An empty model for a new routine. */
export function newRoutineEditor(): RoutineEditorModel {
  return { id: null, name: '', exercises: [] };
}

/** Editor items for exercises picked in the selector, with default targets for their type. */
export async function editorItemsFor(
  db: SqlDatabase,
  exerciseIds: number[],
): Promise<RoutineEditorItem[]> {
  const info = await exerciseInfo(db, exerciseIds);
  return exerciseIds.map((id) => {
    const e = infoOf(info, id);
    return { ...e, supersetGroup: null, ...DEFAULT_TARGETS[e.type], restS: null };
  });
}

/** Loads a saved routine into an editor model; throws if it does not exist. */
export async function getRoutineEditor(db: SqlDatabase, id: number): Promise<RoutineEditorModel> {
  const routine = await getRoutine(db, id);
  if (!routine) throw new Error(`Routine ${id} not found`);
  const info = await exerciseInfo(
    db,
    routine.exercises.map((e) => e.exerciseId),
  );
  return {
    id: routine.id,
    name: routine.name,
    exercises: routine.exercises.map((e) => ({
      ...infoOf(info, e.exerciseId),
      supersetGroup: e.supersetGroup,
      targetSets: e.targetSets,
      repMin: e.repMin,
      repMax: e.repMax,
      targetDurationS: e.targetDurationS,
      restS: e.restS,
    })),
  };
}

/**
 * Supersets are runs of 2+ consecutive items with the same group number. Renumbers them 1..k
 * in order and sets the group of any other item (alone or cut off from its run) to null.
 */
export function normalizeSupersets(items: RoutineEditorItem[]): RoutineEditorItem[] {
  const out = items.map((e) => ({ ...e }));
  let next = 1;
  let i = 0;
  while (i < out.length) {
    const g = out[i].supersetGroup;
    let j = i + 1;
    while (g !== null && j < out.length && out[j].supersetGroup === g) j++;
    const group = g !== null && j - i >= 2 ? next++ : null;
    for (let k = i; k < j; k++) out[k].supersetGroup = group;
    i = j;
  }
  return out;
}

/** Bounds of the superset run containing index i (just [i, i] when it is not in one). */
function runAt(items: RoutineEditorItem[], i: number): [number, number] {
  const g = items[i].supersetGroup;
  if (g === null) return [i, i];
  let start = i;
  let end = i;
  while (start > 0 && items[start - 1].supersetGroup === g) start--;
  while (end < items.length - 1 && items[end + 1].supersetGroup === g) end++;
  return [start, end];
}

/** "Unir con el siguiente": puts item `index` and the next item (with its superset) in one superset. */
export function joinWithNext(model: RoutineEditorModel, index: number): RoutineEditorModel {
  const items = normalizeSupersets(model.exercises);
  if (index < 0 || index >= items.length - 1) return { ...model, exercises: items };
  const used = items.map((e) => e.supersetGroup ?? 0);
  const g = items[index].supersetGroup ?? Math.max(0, ...used) + 1;
  const [, end] = runAt(items, index + 1);
  for (let k = runAt(items, index)[0]; k <= end; k++) items[k].supersetGroup = g;
  return { ...model, exercises: normalizeSupersets(items) };
}

/** Takes item `index` out of its superset; a superset left with one item (or split) dissolves. */
export function leaveSuperset(model: RoutineEditorModel, index: number): RoutineEditorModel {
  const items = model.exercises.map((e, i) => (i === index ? { ...e, supersetGroup: null } : e));
  return { ...model, exercises: normalizeSupersets(items) };
}

/**
 * Moves item `index` one place up or down. Inside its own superset it swaps with the
 * neighbour; otherwise it leaves its superset and jumps over the neighbouring superset whole.
 */
export function moveEditorItem(
  model: RoutineEditorModel,
  index: number,
  direction: 'up' | 'down',
): RoutineEditorModel {
  const items = normalizeSupersets(model.exercises);
  const j = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= items.length || j < 0 || j >= items.length) return model;
  const moving = items[index];
  if (moving.supersetGroup !== null && moving.supersetGroup === items[j].supersetGroup) {
    [items[index], items[j]] = [items[j], items[index]];
    return { ...model, exercises: items };
  }
  const [start, end] = runAt(items, j);
  const rest = items.filter((_, k) => k !== index);
  // indexes in `rest` shift by one for positions after `index`
  const at = direction === 'up' ? start : end;
  rest.splice(at, 0, { ...moving, supersetGroup: null });
  return { ...model, exercises: normalizeSupersets(rest) };
}

function toInput(e: RoutineEditorItem): RoutineExerciseInput {
  return {
    exerciseId: e.exerciseId,
    supersetGroup: e.supersetGroup,
    targetSets: Math.max(1, Math.round(e.targetSets)),
    repMin: e.repMin,
    repMax: e.repMax,
    targetDurationS: e.targetDurationS,
    restS: e.restS,
  };
}

/** Creates (id null) or updates a routine with its exercises in one transaction; returns its id. */
export async function saveRoutine(
  db: SqlDatabase,
  model: RoutineEditorModel,
  now: () => string = defaultNow,
): Promise<number> {
  const name = model.name.trim();
  if (name.length === 0) throw new Error('Routine name is required');
  const items = normalizeSupersets(model.exercises).map(toInput);
  let id = model.id ?? 0;
  await db.transaction(async () => {
    if (model.id === null) {
      id = await createRoutine(db, name, now);
    } else {
      const exists = await db.get<{ id: number }>('SELECT id FROM routines WHERE id = ?', [
        model.id,
      ]);
      if (!exists) throw new Error(`Routine ${model.id} not found`);
      await renameRoutine(db, model.id, name, now);
      // Plans keep a copy of the routine's name; keep it in step.
      await db.run('UPDATE plans SET routine_name = ? WHERE routine_id = ?', [name, model.id]);
    }
    await replaceRoutineExercises(db, id, items, now);
  });
  return id;
}

/** Copies a routine; the copy is named "<name> <suffix>" (the UI passes the translated suffix). */
export async function duplicateRoutineNamed(
  db: SqlDatabase,
  id: number,
  suffix: string,
  now: () => string = defaultNow,
): Promise<number> {
  const source = await getRoutine(db, id);
  if (!source) throw new Error(`Routine ${id} not found`);
  const name = [source.name, suffix.trim()].filter((p) => p.length > 0).join(' ');
  return duplicateRoutine(db, id, now, name);
}

/**
 * Deletes a routine; its past workouts stay, with no routine. Its plans before `today` keep
 * its name and a copy of it (`routine_snapshot`: the editor model without id) so "Copiar
 * rutina" can recreate it; its plans for `today` and later are deleted. One transaction.
 */
export async function deleteRoutine(
  db: SqlDatabase,
  id: number,
  today: string = todayKey(),
): Promise<void> {
  await db.transaction(async () => {
    const exists = await db.get<{ id: number }>('SELECT id FROM routines WHERE id = ?', [id]);
    if (exists) {
      const { name, exercises } = await getRoutineEditor(db, id);
      await db.run(
        'UPDATE plans SET routine_name = ?, routine_snapshot = ? WHERE routine_id = ? AND day < ?',
        [name, JSON.stringify({ name, exercises }), id, today],
      );
      await db.run('DELETE FROM plans WHERE routine_id = ? AND day >= ?', [id, today]);
    }
    await deleteRoutineRow(db, id);
  });
}

/** All routines with their counts, muscle groups and last finished workout, by name. */
export async function listRoutineSummaries(db: SqlDatabase): Promise<RoutineSummary[]> {
  const rows = await db.all<{
    id: number;
    name: string;
    created_at: string;
    exercise_count: number;
    last_done_at: string | null;
  }>(
    `SELECT r.id, r.name, r.created_at,
       (SELECT COUNT(*) FROM routine_exercises re WHERE re.routine_id = r.id) AS exercise_count,
       (SELECT MAX(w.started_at) FROM workouts w
         WHERE w.routine_id = r.id AND w.finished_at IS NOT NULL) AS last_done_at
     FROM routines r`,
  );
  const groups = await db.all<{
    routine_id: number;
    id: number;
    muscle_group: string;
    type: ExerciseType;
    equipment: string | null;
  }>(
    `SELECT re.routine_id, e.id, e.muscle_group, e.type, e.equipment FROM routine_exercises re
     JOIN exercises e ON e.id = re.exercise_id
     ORDER BY re.routine_id, re.position, re.id`,
  );
  /** Every exercise's group, in routine order (for the family). */
  const byRoutine = new Map<number, string[]>();
  const previews = new Map<number, RoutinePreviewExercise[]>();
  for (const g of groups) {
    const list = byRoutine.get(g.routine_id) ?? [];
    list.push(g.muscle_group);
    byRoutine.set(g.routine_id, list);
    const preview = previews.get(g.routine_id) ?? [];
    if (preview.length < PREVIEW_EXERCISES) {
      preview.push({ id: g.id, muscleGroup: g.muscle_group, type: g.type, equipment: g.equipment });
    }
    previews.set(g.routine_id, preview);
  }
  const summaries = rows.map((r) => ({
    key: spanishSortKey(r.name),
    summary: {
      id: r.id,
      name: r.name,
      createdAt: r.created_at,
      exerciseCount: r.exercise_count,
      muscleGroups: [...new Set(byRoutine.get(r.id) ?? [])],
      family: routineFamily(byRoutine.get(r.id) ?? []),
      preview: previews.get(r.id) ?? [],
      lastDoneAt: r.last_done_at,
    },
  }));
  summaries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.summary.id - b.summary.id));
  return summaries.map((s) => s.summary);
}

/**
 * "Hoy toca": the routine that has gone longest without being done. Never-done routines come
 * first, oldest created first. Routines with no exercises are skipped while any other exists.
 * Null when there are no routines.
 */
export async function pickNextRoutine(db: SqlDatabase): Promise<RoutineSummary | null> {
  const all = await listRoutineSummaries(db);
  const withExercises = all.filter((r) => r.exerciseCount > 0);
  const candidates = withExercises.length > 0 ? withExercises : all;
  const rank = (r: RoutineSummary): [number, string, number] =>
    r.lastDoneAt === null ? [0, r.createdAt, r.id] : [1, r.lastDoneAt, r.id];
  let best: RoutineSummary | null = null;
  for (const r of candidates) {
    if (!best) {
      best = r;
      continue;
    }
    const [a0, a1, a2] = rank(r);
    const [b0, b1, b2] = rank(best);
    if (a0 < b0 || (a0 === b0 && (a1 < b1 || (a1 === b1 && a2 < b2)))) best = r;
  }
  return best;
}
