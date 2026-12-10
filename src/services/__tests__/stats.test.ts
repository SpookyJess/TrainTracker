/** @jest-environment node */
import type { TestDatabase } from '../../db/testing/testDb';
import { getExerciseStatsView } from '../stats';
import { exerciseOfType, libraryDb, logSession } from '../testing/fixtures';

const BENCH = 1;
const NOW = () => '2026-12-10T12:00:00.000Z'; // 8 weeks before: 2026-10-15T12:00Z

describe('stats service', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await libraryDb();
  });
  afterEach(() => db.close());

  async function benchHistory(): Promise<number[]> {
    const ids: number[] = [];
    const log = async (date: string, sets: Parameters<typeof logSession>[3]) =>
      ids.push(await logSession(db, BENCH, date, sets));
    await log('2026-07-01T10:00:00.000Z', [{ weightKg: 45, reps: 10 }]); // 1RM 60
    await log('2026-08-01T10:00:00.000Z', [{ weightKg: 45, reps: 10 }]); // 1RM 60
    await log('2026-09-01T10:00:00.000Z', [{ weightKg: 60, reps: 10 }]); // 1RM 80
    await log('2026-10-20T10:00:00.000Z', [
      { kind: 'warmup', weightKg: 20, reps: 10 },
      { weightKg: 60, reps: 5 }, // 1RM 70
    ]);
    await log('2026-11-15T10:00:00.000Z', [
      { weightKg: 75, reps: 6 }, // 1RM 90
      { kind: 'drop', parentSetId: -1, weightKg: 60, reps: 5 },
    ]);
    await log('2026-12-08T10:00:00.000Z', [
      { weightKg: 75, reps: 12 }, // 1RM 105
      { weightKg: 77.5, reps: 1 },
    ]);
    await log('2026-12-09T10:00:00.000Z', [{ weightKg: 100, reps: 10, completed: false }]);
    return ids;
  }

  it('weight_reps: per-session 1RM, max weight and volume series', async () => {
    await benchHistory();
    const v = await getExerciseStatsView(db, BENCH, NOW);
    const pts = (values: number[], dates: string[]) =>
      values.map((value, i) => ({ date: dates[i], value }));
    const dates = [
      '2026-07-01T10:00:00.000Z',
      '2026-08-01T10:00:00.000Z',
      '2026-09-01T10:00:00.000Z',
      '2026-10-20T10:00:00.000Z',
      '2026-11-15T10:00:00.000Z',
      '2026-12-08T10:00:00.000Z',
    ];
    expect(v.exerciseId).toBe(BENCH);
    expect(v.type).toBe('weight_reps');
    expect(v.series.oneRm).toEqual(pts([60, 60, 80, 70, 90, 105], dates));
    expect(v.series.primary).toEqual(v.series.oneRm);
    expect(v.series.maxWeight).toEqual(pts([45, 45, 60, 60, 75, 77.5], dates));
    expect(v.series.volume).toEqual(pts([450, 450, 600, 300, 750, 977.5], dates));
  });

  it('change8w: last session minus the first one of the last 8 weeks', async () => {
    await benchHistory();
    const v = await getExerciseStatsView(db, BENCH, NOW);
    expect(v.change8w).toBe(105 - 70);
  });

  it('change8w is null with fewer than two sessions in the window', async () => {
    await logSession(db, BENCH, '2026-09-01T10:00:00.000Z', [{ weightKg: 60, reps: 10 }]);
    await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 70, reps: 10 }]);
    expect((await getExerciseStatsView(db, BENCH, NOW)).change8w).toBeNull();
  });

  it('cards: max weight, best set and the volume of the last session', async () => {
    await benchHistory();
    const v = await getExerciseStatsView(db, BENCH, NOW);
    expect(v.cards).toEqual({
      maxWeightKg: 77.5,
      bestSet: { weightKg: 77.5, reps: 1, durationS: null, distanceM: null },
      lastVolumeKg: 977.5,
    });
  });

  it('lastSessions: the 5 most recent with working sets, newest first', async () => {
    const ids = await benchHistory();
    const v = await getExerciseStatsView(db, BENCH, NOW);
    expect(v.lastSessions.map((s) => s.workoutId)).toEqual([
      ids[5],
      ids[4],
      ids[3],
      ids[2],
      ids[1],
    ]);
    expect(v.lastSessions[0]).toEqual({
      workoutId: ids[5],
      date: '2026-12-08T10:00:00.000Z',
      sets: [
        { kind: 'normal', weightKg: 75, reps: 12, durationS: null, distanceM: null },
        { kind: 'normal', weightKg: 77.5, reps: 1, durationS: null, distanceM: null },
      ],
    });
    expect(v.lastSessions[1].sets.map((s) => [s.kind, s.weightKg, s.reps])).toEqual([
      ['normal', 75, 6],
      ['drop', 60, 5],
    ]);
    expect(v.lastSessions[2].sets.map((s) => [s.weightKg, s.reps])).toEqual([[60, 5]]); // no warmup
  });

  it('other types: the primary metric only', async () => {
    const hold = await exerciseOfType(db, 'time');
    await logSession(db, hold, '2026-11-01T10:00:00.000Z', [{ durationS: 40 }, { durationS: 45 }]);
    await logSession(db, hold, '2026-12-01T10:00:00.000Z', [{ durationS: 60 }]);
    const v = await getExerciseStatsView(db, hold, NOW);
    expect(v.type).toBe('time');
    expect(v.series).toEqual({
      primary: [
        { date: '2026-11-01T10:00:00.000Z', value: 45 },
        { date: '2026-12-01T10:00:00.000Z', value: 60 },
      ],
      oneRm: [],
      maxWeight: [],
      volume: [],
    });
    expect(v.change8w).toBe(15);
    expect(v.cards).toEqual({
      maxWeightKg: null,
      bestSet: { weightKg: null, reps: null, durationS: 60, distanceM: null },
      lastVolumeKg: null,
    });
    expect(v.lastSessions).toHaveLength(2);
  });

  it('lastVolumeKg is the newest session only: null when it has no volume', async () => {
    await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 60, reps: 10 }]);
    await logSession(db, BENCH, '2026-12-05T10:00:00.000Z', [{ weightKg: 0, reps: 10 }]);
    const v = await getExerciseStatsView(db, BENCH, NOW);
    expect(v.cards.lastVolumeKg).toBeNull();
    expect(v.series.volume).toEqual([{ date: '2026-12-01T10:00:00.000Z', value: 600 }]);
  });

  it('ignores completed sets with no values', async () => {
    await logSession(db, BENCH, '2026-12-01T10:00:00.000Z', [{ weightKg: 60, reps: 10 }]);
    await logSession(db, BENCH, '2026-12-05T10:00:00.000Z', [{}]);
    await logSession(db, BENCH, '2026-12-06T10:00:00.000Z', [{}, { weightKg: 50, reps: 5 }]);
    const v = await getExerciseStatsView(db, BENCH, NOW);
    expect(v.series.primary.map((p) => p.date)).toEqual([
      '2026-12-01T10:00:00.000Z',
      '2026-12-06T10:00:00.000Z',
    ]);
    expect(v.lastSessions.map((s) => [s.date, s.sets.length])).toEqual([
      ['2026-12-06T10:00:00.000Z', 1],
      ['2026-12-01T10:00:00.000Z', 1],
    ]);
    expect(v.cards.lastVolumeKg).toBe(250);
  });

  it('is empty with no history and throws for an unknown exercise', async () => {
    expect(await getExerciseStatsView(db, BENCH, NOW)).toEqual({
      exerciseId: BENCH,
      type: 'weight_reps',
      series: { primary: [], oneRm: [], maxWeight: [], volume: [] },
      change8w: null,
      cards: { maxWeightKg: null, bestSet: null, lastVolumeKg: null },
      lastSessions: [],
    });
    await expect(getExerciseStatsView(db, 999999, NOW)).rejects.toThrow(/not found/);
  });
});
