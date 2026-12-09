export interface SqlDatabase {
  run(sql: string, params?: unknown[]): Promise<{ lastInsertRowId: number; changes: number }>;
  all<T>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T>(sql: string, params?: unknown[]): Promise<T | null>;
  exec(sql: string): Promise<void>;
  /**
   * Runs `fn` inside BEGIN/COMMIT; rolls back and rethrows if it throws.
   *
   * - Not re-entrant: calling `transaction` while another one is open fails (SQLite
   *   rejects a nested BEGIN). So repo functions that open their own transaction
   *   (`startWorkout`, `reorderWorkoutExercises`, `setRoutineExercises`,
   *   `duplicateRoutine`, `migrate`, `exportBackup`, `importBackup`) must not be called
   *   from inside another transaction. Their non-transactional variants (`insertWorkout`,
   *   `writeWorkoutExerciseOrder`, `replaceRoutineExercises`) are for use inside one.
   * - Not exclusive: with expo-sqlite (`withTransactionAsync`) any query issued on the
   *   same connection while `fn` is awaiting runs inside this transaction. Callers must
   *   not run unrelated queries concurrently while a transaction is open, or those
   *   queries will be committed or rolled back with it.
   */
  transaction(fn: () => Promise<void>): Promise<void>;
}
