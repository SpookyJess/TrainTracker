import Database from 'better-sqlite3';
import type { SqlDatabase } from '../SqlDatabase';

export interface TestDatabase extends SqlDatabase {
  close(): void;
}

/**
 * better-sqlite3 adapter used by tests (Node only). In memory by default; pass a file
 * path to simulate an app restart by closing it and opening the same file again.
 */
export function createTestDatabase(filename = ':memory:'): TestDatabase {
  const db = new Database(filename);
  db.pragma('foreign_keys = ON');
  return {
    async run(sql, params = []) {
      const r = db.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: r.changes };
    },
    async all<T>(sql: string, params: unknown[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async exec(sql) {
      db.exec(sql);
    },
    async transaction(fn) {
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    close() {
      db.close();
    },
  };
}
