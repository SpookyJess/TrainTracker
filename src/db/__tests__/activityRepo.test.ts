/** @jest-environment node */
import { createTestDatabase } from '../testing/testDb';
import { migrate } from '../migrations';
import type { SqlDatabase } from '../SqlDatabase';
import {
  deleteActivity,
  insertActivity,
  lastDurationFor,
  listActivitiesBetween,
  listCustomSportNames,
  updateActivity,
} from '../activityRepo';

async function freshDb(): Promise<SqlDatabase> {
  const db = createTestDatabase();
  await migrate(db);
  return db;
}

const base = { sport: 'running', durationMin: 30, createdAt: 'c' };

describe('activityRepo', () => {
  it('round-trips an activity', async () => {
    const db = await freshDb();
    const id = await insertActivity(db, { ...base, day: '2026-03-02', note: 'easy' });
    expect(await listActivitiesBetween(db, '2026-03-02', '2026-03-02')).toEqual([
      {
        id,
        day: '2026-03-02',
        sport: 'running',
        customName: null,
        durationMin: 30,
        note: 'easy',
        createdAt: 'c',
      },
    ]);
  });

  it('updates only the given fields and deletes', async () => {
    const db = await freshDb();
    const id = await insertActivity(db, { ...base, day: '2026-03-02', note: 'x' });
    await updateActivity(db, id, { durationMin: 45, note: null });
    await updateActivity(db, id, {});
    const [a] = await listActivitiesBetween(db, '2026-03-01', '2026-03-31');
    expect(a).toMatchObject({ durationMin: 45, note: null, sport: 'running', day: '2026-03-02' });
    await deleteActivity(db, id);
    expect(await listActivitiesBetween(db, '2026-03-01', '2026-03-31')).toEqual([]);
  });

  it('lists inclusive ranges ordered by day then id', async () => {
    const db = await freshDb();
    const b = await insertActivity(db, { ...base, day: '2026-03-05' });
    const a1 = await insertActivity(db, { ...base, day: '2026-03-03' });
    const a2 = await insertActivity(db, { ...base, day: '2026-03-03' });
    await insertActivity(db, { ...base, day: '2026-03-06' });
    await insertActivity(db, { ...base, day: '2026-03-02' });
    const rows = await listActivitiesBetween(db, '2026-03-03', '2026-03-05');
    expect(rows.map((r) => r.id)).toEqual([a1, a2, b]);
  });

  it('lastDurationFor returns the latest duration per sport and custom name', async () => {
    const db = await freshDb();
    expect(await lastDurationFor(db, 'running', null)).toBeNull();
    await insertActivity(db, { ...base, day: '2026-03-01', durationMin: 20 });
    await insertActivity(db, { ...base, day: '2026-03-04', durationMin: 50 });
    await insertActivity(db, { ...base, day: '2026-03-02', durationMin: 99 });
    await insertActivity(db, {
      ...base,
      sport: 'custom',
      customName: 'Escalada',
      day: '2026-03-01',
      durationMin: 70,
    });
    expect(await lastDurationFor(db, 'running', null)).toBe(50);
    expect(await lastDurationFor(db, 'custom', 'Escalada')).toBe(70);
    expect(await lastDurationFor(db, 'custom', 'Otro')).toBeNull();
  });

  it('listCustomSportNames is distinct and most recent first', async () => {
    const db = await freshDb();
    const c = (customName: string, day: string) =>
      insertActivity(db, { ...base, sport: 'custom', customName, day });
    await c('Escalada', '2026-03-01');
    await c('Padel', '2026-03-02');
    await c('Escalada', '2026-03-03');
    await c('Yoga', '2026-03-03');
    await insertActivity(db, { ...base, day: '2026-03-09' });
    expect(await listCustomSportNames(db)).toEqual(['Yoga', 'Escalada', 'Padel']);
  });
});
