/** @jest-environment node */
import { createTestDatabase } from '../testing/testDb';
import { migrate } from '../migrations';
import type { SqlDatabase } from '../SqlDatabase';
import { createRoutine, deleteRoutine } from '../routineRepo';
import {
  deletePlan,
  getPlanByDay,
  insertPlan,
  listPlansBetween,
  listPlansForRoutine,
  updatePlan,
} from '../planRepo';

async function freshDb(): Promise<SqlDatabase> {
  const db = createTestDatabase();
  await migrate(db);
  return db;
}

describe('planRepo', () => {
  it('round-trips a routine plan and a sport plan', async () => {
    const db = await freshDb();
    const rid = await createRoutine(db, 'Push');
    const id = await insertPlan(db, {
      day: '2026-03-02',
      routineId: rid,
      routineName: 'Push',
      createdAt: 'c',
    });
    expect(await getPlanByDay(db, '2026-03-02')).toEqual({
      id,
      day: '2026-03-02',
      routineId: rid,
      routineName: 'Push',
      routineSnapshot: null,
      sport: null,
      customName: null,
      status: null,
      createdAt: 'c',
    });
    await insertPlan(db, { day: '2026-03-03', sport: 'custom', customName: 'Padel' });
    expect(await getPlanByDay(db, '2026-03-03')).toMatchObject({
      routineId: null,
      sport: 'custom',
      customName: 'Padel',
    });
    expect(await getPlanByDay(db, '2026-03-04')).toBeNull();
  });

  it('rejects a second plan on the same day', async () => {
    const db = await freshDb();
    await insertPlan(db, { day: '2026-03-02', sport: 'running' });
    await expect(insertPlan(db, { day: '2026-03-02', sport: 'cycling' })).rejects.toThrow();
  });

  it('updates fields, null clears, undefined leaves, and deletes', async () => {
    const db = await freshDb();
    const id = await insertPlan(db, { day: '2026-03-02', sport: 'running' });
    await updatePlan(db, id, { status: 'done', day: '2026-03-09' });
    await updatePlan(db, id, {});
    expect(await getPlanByDay(db, '2026-03-09')).toMatchObject({
      status: 'done',
      sport: 'running',
    });
    await updatePlan(db, id, { status: null });
    expect((await getPlanByDay(db, '2026-03-09'))?.status).toBeNull();
    await deletePlan(db, id);
    expect(await getPlanByDay(db, '2026-03-09')).toBeNull();
  });

  it('lists inclusive ranges by day and plans per routine', async () => {
    const db = await freshDb();
    const r1 = await createRoutine(db, 'A');
    const r2 = await createRoutine(db, 'B');
    await insertPlan(db, { day: '2026-03-05', routineId: r1 });
    await insertPlan(db, { day: '2026-03-03', routineId: r2 });
    await insertPlan(db, { day: '2026-03-01', routineId: r1 });
    await insertPlan(db, { day: '2026-03-07', sport: 'running' });
    expect((await listPlansBetween(db, '2026-03-03', '2026-03-05')).map((p) => p.day)).toEqual([
      '2026-03-03',
      '2026-03-05',
    ]);
    expect((await listPlansForRoutine(db, r1)).map((p) => p.day)).toEqual([
      '2026-03-01',
      '2026-03-05',
    ]);
  });

  it('deleting a routine nulls routine_id and keeps the plan', async () => {
    const db = await freshDb();
    const rid = await createRoutine(db, 'Push');
    await insertPlan(db, { day: '2026-03-02', routineId: rid, routineName: 'Push' });
    await deleteRoutine(db, rid);
    expect(await getPlanByDay(db, '2026-03-02')).toMatchObject({
      routineId: null,
      routineName: 'Push',
    });
  });
});
