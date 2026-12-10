/** @jest-environment node */
import type { TestDatabase } from '../../db/testing/testDb';
import { getRoutine } from '../../db/routineRepo';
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
  type RoutineEditorItem,
  type RoutineEditorModel,
} from '../routines';
import { clock, exerciseOfType, libraryDb, logSession } from '../testing/fixtures';

async function makeRoutine(
  db: TestDatabase,
  name: string,
  exerciseIds: number[],
  now?: () => string,
): Promise<number> {
  const model: RoutineEditorModel = {
    ...newRoutineEditor(),
    name,
    exercises: await editorItemsFor(db, exerciseIds),
  };
  return saveRoutine(db, model, now);
}

describe('routines service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  it('editorItemsFor fills default targets per exercise type', async () => {
    const time = await exerciseOfType(db, 'time');
    const cardio = await exerciseOfType(db, 'cardio');
    const [bench, plank, run] = await editorItemsFor(db, [1, time, cardio]);
    expect(bench).toMatchObject({
      exerciseId: 1,
      nameEs: 'Press de banca',
      type: 'weight_reps',
      equipment: 'barbell',
      images: ['1-0', '1-1'],
      supersetGroup: null,
      targetSets: 3,
      repMin: 8,
      repMax: 12,
      targetDurationS: null,
      restS: null,
    });
    expect(plank).toMatchObject({ type: 'time', repMin: null, repMax: null, targetDurationS: 30 });
    expect(run).toMatchObject({
      type: 'cardio',
      targetSets: 1,
      repMin: null,
      targetDurationS: null,
    });
  });

  it('saveRoutine creates, then updates in place, and getRoutineEditor reads it back', async () => {
    const id = await makeRoutine(db, '  Empuje  ', [1, 2]);
    const model = await getRoutineEditor(db, id);
    expect(model.id).toBe(id);
    expect(model.name).toBe('Empuje');
    expect(model.exercises.map((e) => e.exerciseId)).toEqual([1, 2]);

    model.name = 'Empuje A';
    model.exercises = [model.exercises[1], { ...model.exercises[0], targetSets: 5 }];
    expect(await saveRoutine(db, model)).toBe(id);
    const again = await getRoutineEditor(db, id);
    expect(again.name).toBe('Empuje A');
    expect(again.exercises.map((e) => [e.exerciseId, e.targetSets])).toEqual([
      [2, 3],
      [1, 5],
    ]);
  });

  it('saveRoutine rejects an empty name and an unknown id, writing nothing', async () => {
    await expect(saveRoutine(db, { ...newRoutineEditor(), name: '   ' })).rejects.toThrow();
    await expect(
      saveRoutine(db, { id: 4242, name: 'X', exercises: await editorItemsFor(db, [1]) }),
    ).rejects.toThrow();
    expect(await listRoutineSummaries(db)).toEqual([]);
  });

  it('saveRoutine is atomic: a bad exercise rolls the whole save back', async () => {
    const id = await makeRoutine(db, 'Pierna', [1]);
    const model = await getRoutineEditor(db, id);
    model.name = 'Renamed';
    model.exercises = [...model.exercises, { ...model.exercises[0], exerciseId: 999_999 }];
    await expect(saveRoutine(db, model)).rejects.toThrow();
    const after = await getRoutine(db, id);
    expect(after?.name).toBe('Pierna');
    expect(after?.exercises.map((e) => e.exerciseId)).toEqual([1]);
  });

  it('getRoutineEditor throws for an unknown routine', async () => {
    await expect(getRoutineEditor(db, 4242)).rejects.toThrow();
  });

  it('listRoutineSummaries counts exercises, lists muscle groups and the last finished workout', async () => {
    const legs = (await db.get<{ id: number }>(
      "SELECT id FROM exercises WHERE muscle_group = 'legs' ORDER BY id LIMIT 1",
    ))!.id;
    const a = await makeRoutine(db, 'B rutina', [1, legs, 2]);
    const b = await makeRoutine(db, 'A rutina', []);
    await logSession(db, 1, '2026-12-01T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], a);
    await logSession(db, 1, '2026-12-03T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], a);
    // an unfinished workout does not count
    await db.run('INSERT INTO workouts (routine_id, started_at) VALUES (?, ?)', [
      a,
      '2026-12-05T10:00:00.000Z',
    ]);
    const list = await listRoutineSummaries(db);
    expect(list.map((r) => r.name)).toEqual(['A rutina', 'B rutina']);
    expect(list[0]).toMatchObject({
      id: b,
      exerciseCount: 0,
      muscleGroups: [],
      family: null,
      preview: [],
      lastDoneAt: null,
    });
    expect(list[1]).toMatchObject({
      id: a,
      exerciseCount: 3,
      muscleGroups: ['chest', 'legs'],
      // Two chest exercises and one legs: push.
      family: 'push',
      preview: [
        { id: 1, muscleGroup: 'chest', type: 'weight_reps', equipment: 'barbell' },
        { id: legs, muscleGroup: 'legs' },
        { id: 2, muscleGroup: 'chest' },
      ],
      lastDoneAt: '2026-12-03T10:00:00.000Z',
    });
  });

  it('duplicateRoutineNamed appends the translated suffix and copies the exercises', async () => {
    const id = await makeRoutine(db, 'Empuje', [1, 2]);
    const copy = await duplicateRoutineNamed(db, id, '(copia)');
    const m = await getRoutineEditor(db, copy);
    expect(m.name).toBe('Empuje (copia)');
    expect(m.exercises.map((e) => e.exerciseId)).toEqual([1, 2]);
  });

  it('deleteRoutine removes it and keeps past workouts', async () => {
    const id = await makeRoutine(db, 'Empuje', [1]);
    const w = await logSession(db, 1, '2026-12-01T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], id);
    await deleteRoutine(db, id);
    expect(await listRoutineSummaries(db)).toEqual([]);
    expect(await db.get('SELECT routine_id FROM workouts WHERE id = ?', [w])).toEqual({
      routine_id: null,
    });
  });

  describe('pickNextRoutine', () => {
    it('is null without routines', async () => {
      expect(await pickNextRoutine(db)).toBeNull();
    });

    it('prefers never-done routines, oldest created first', async () => {
      const now = clock();
      const a = await makeRoutine(db, 'Zeta', [1], now);
      const b = await makeRoutine(db, 'Alfa', [1], now);
      expect((await pickNextRoutine(db))?.id).toBe(a);
      await logSession(db, 1, '2026-12-02T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], a);
      expect((await pickNextRoutine(db))?.id).toBe(b);
    });

    it('otherwise picks the least recently done', async () => {
      const now = clock();
      const a = await makeRoutine(db, 'A', [1], now);
      const b = await makeRoutine(db, 'B', [1], now);
      const c = await makeRoutine(db, 'C', [1], now);
      await logSession(db, 1, '2026-12-01T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], a);
      await logSession(db, 1, '2026-12-02T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], b);
      await logSession(db, 1, '2026-12-03T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], c);
      expect((await pickNextRoutine(db))?.id).toBe(a);
      await logSession(db, 1, '2026-12-04T10:00:00.000Z', [{ weightKg: 50, reps: 8 }], a);
      expect((await pickNextRoutine(db))?.id).toBe(b);
    });

    it('skips routines with no exercises while others exist', async () => {
      const now = clock();
      await makeRoutine(db, 'Vacía', [], now);
      const b = await makeRoutine(db, 'Llena', [1], now);
      expect((await pickNextRoutine(db))?.id).toBe(b);
    });
  });

  describe('editor helpers', () => {
    async function items(n: number): Promise<RoutineEditorItem[]> {
      return editorItemsFor(
        db,
        Array.from({ length: n }, (_, i) => i + 1),
      );
    }

    it('joinWithNext groups an item with the next one and extends existing groups', async () => {
      const m: RoutineEditorModel = { id: null, name: 'x', exercises: await items(4) };
      const j1 = joinWithNext(m, 0);
      expect(j1.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, null, null]);
      const j2 = joinWithNext(j1, 1);
      expect(j2.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, 1, null]);
      // joining the last item is a no-op
      expect(joinWithNext(j2, 3).exercises.map((e) => e.supersetGroup)).toEqual([1, 1, 1, null]);
      expect(m.exercises.map((e) => e.supersetGroup)).toEqual([null, null, null, null]);
    });

    it('leaveSuperset takes one item out; a group of one dissolves', async () => {
      const m = joinWithNext({ id: null, name: 'x', exercises: await items(3) }, 0);
      expect(leaveSuperset(m, 1).exercises.map((e) => e.supersetGroup)).toEqual([null, null, null]);
    });

    it('normalizeSupersets renumbers groups and drops split or single groups', async () => {
      const base = await items(5);
      const groups = [7, 7, null, 7, 3];
      const out = normalizeSupersets(base.map((e, i) => ({ ...e, supersetGroup: groups[i] })));
      expect(out.map((e) => e.supersetGroup)).toEqual([1, 1, null, null, null]);
    });

    it('moveEditorItem swaps with a neighbour and leaves the group when it moves away', async () => {
      const m = joinWithNext({ id: null, name: 'x', exercises: await items(3) }, 0);
      const moved = moveEditorItem(m, 1, 'down');
      expect(moved.exercises.map((e) => e.exerciseId)).toEqual([1, 3, 2]);
      expect(moved.exercises.map((e) => e.supersetGroup)).toEqual([null, null, null]);
      expect(moveEditorItem(m, 0, 'up')).toEqual(m);
    });
  });
});
