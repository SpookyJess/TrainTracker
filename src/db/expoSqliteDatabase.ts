import { openDatabaseAsync, type SQLiteBindValue } from 'expo-sqlite';
import type { SqlDatabase } from './SqlDatabase';

export async function openExpoDatabase(name = 'gym.db'): Promise<SqlDatabase> {
  const db = await openDatabaseAsync(name);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const bind = (params?: unknown[]) => (params ?? []) as SQLiteBindValue[];
  return {
    async run(sql, params) {
      const r = await db.runAsync(sql, bind(params));
      return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
    },
    all: <T>(sql: string, params?: unknown[]) => db.getAllAsync<T>(sql, bind(params)),
    get: <T>(sql: string, params?: unknown[]) => db.getFirstAsync<T>(sql, bind(params)),
    exec: (sql) => db.execAsync(sql),
    transaction: (fn) => db.withTransactionAsync(fn),
  };
}
