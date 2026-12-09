import Database from 'better-sqlite3';
import type { SqlDatabase } from '../SqlDatabase';

/** In-memory better-sqlite3 adapter used by tests (Node only). */
export function createTestDatabase(): SqlDatabase {
  const db = new Database(':memory:');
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
  };
}
