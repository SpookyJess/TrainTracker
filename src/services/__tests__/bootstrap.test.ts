/** @jest-environment node */
import { LIBRARY, LIBRARY_VERSION } from '../../library';
import { createTestDatabase, type TestDatabase } from '../../db/testing/testDb';

// The expo-sqlite adapter needs a native module; tests swap it for better-sqlite3.
jest.mock('../../db/expoSqliteDatabase', () => ({ openExpoDatabase: jest.fn() }));

type BootstrapModule = typeof import('../bootstrap');
type AdapterModule = typeof import('../../db/expoSqliteDatabase');

/**
 * Fresh copies of the modules, so the cached connection in openAppDatabase starts empty.
 * Uses require: Jest's module registry reset does not cover dynamic import() here.
 */
function load(): { svc: BootstrapModule; openExpoDatabase: jest.Mock } {
  let svc!: BootstrapModule;
  let adapter!: AdapterModule;
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    svc = require('../bootstrap');
    adapter = require('../../db/expoSqliteDatabase');
    /* eslint-enable @typescript-eslint/no-require-imports */
  });
  return { svc, openExpoDatabase: adapter.openExpoDatabase as unknown as jest.Mock };
}

async function count(db: TestDatabase, sql: string): Promise<number> {
  return (await db.get<{ n: number }>(sql))!.n;
}

describe('bootstrap', () => {
  let db: TestDatabase;
  beforeEach(() => {
    db = createTestDatabase();
  });
  afterEach(() => db.close());

  it('migrates and loads the whole library', async () => {
    const { svc } = load();
    await svc.bootstrap(db);
    expect(LIBRARY).toHaveLength(245);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM exercises')).toBe(245);
    const v = await db.get<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'library_version'",
    );
    expect(JSON.parse(v!.value)).toBe(LIBRARY_VERSION);
  });

  it('changes nothing when called a second time', async () => {
    const { svc } = load();
    await svc.bootstrap(db);
    const snapshot = async () => ({
      exercises: await db.all('SELECT * FROM exercises ORDER BY id'),
      settings: await db.all('SELECT * FROM settings ORDER BY key'),
      changes: await count(db, 'SELECT total_changes() AS n'),
    });
    const before = await snapshot();
    await svc.bootstrap(db);
    const after = await snapshot();
    expect(after.exercises).toEqual(before.exercises);
    expect(after.settings).toEqual(before.settings);
    // total_changes() counts every row written on this connection: no writes happened.
    expect(after.changes).toBe(before.changes);
  });
});

describe('openAppDatabase', () => {
  it('opens and bootstraps once, sharing the connection between calls', async () => {
    const { svc, openExpoDatabase } = load();
    const db = createTestDatabase();
    openExpoDatabase.mockResolvedValue(db);
    const [a, b] = await Promise.all([svc.openAppDatabase(), svc.openAppDatabase()]);
    expect(a).toBe(db);
    expect(b).toBe(db);
    expect(await svc.openAppDatabase()).toBe(db);
    expect(openExpoDatabase).toHaveBeenCalledTimes(1);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM exercises')).toBe(245);
    db.close();
  });

  it('retries after a failed attempt', async () => {
    const { svc, openExpoDatabase } = load();
    const db = createTestDatabase();
    openExpoDatabase.mockRejectedValueOnce(new Error('disk full')).mockResolvedValueOnce(db);
    await expect(svc.openAppDatabase()).rejects.toThrow('disk full');
    expect(await svc.openAppDatabase()).toBe(db);
    expect(openExpoDatabase).toHaveBeenCalledTimes(2);
    db.close();
  });
});
