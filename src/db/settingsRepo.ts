import type { SqlDatabase } from './SqlDatabase';

/** The stored value, or `fallback` when the key is missing or its value is not valid JSON. */
export async function getSetting<T>(db: SqlDatabase, key: string, fallback: T): Promise<T> {
  const row = await db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting<T>(db: SqlDatabase, key: string, value: T): Promise<void> {
  await db.run(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, JSON.stringify(value)],
  );
}
