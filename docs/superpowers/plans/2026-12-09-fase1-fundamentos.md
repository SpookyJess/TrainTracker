# Fase 1 — Fundamentos: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Regla del autor:** antes de empezar a ejecutar este plan (y antes de cada fase de desarrollo), avisar al autor y esperar su "sí".

**Goal:** Crear el proyecto Expo y toda la lógica sin interfaz: modelo de datos, base de datos local con migraciones, cálculos, estadísticas, sobrecarga progresiva y copia de seguridad. Todo probado con tests.

**Architecture:** La lógica de negocio vive en `src/domain/` como funciones puras, sin dependencias de React ni de Expo. El acceso a datos vive en `src/db/` detrás de una interfaz `SqlDatabase`, que en la app implementa `expo-sqlite` y en los tests `better-sqlite3`. Así los repositorios y las migraciones se prueban en Node. Esta fase no tiene pantallas: la UI llega cuando estén aprobadas las maquetas del diseño visual.

**Tech Stack:** Expo (SDK estable más reciente) · React Native · TypeScript estricto · expo-sqlite · Jest (jest-expo) · better-sqlite3 (solo tests) · ESLint + Prettier · GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-gym-app-design.md`

## Hoja de ruta (fases siguientes, cada una con su propio plan)

1. **Fase 1 — Fundamentos** (este plan).
2. **Diseño visual** con el autor: maquetas minimalistas de las pantallas principales. No es un plan de código; sus maquetas aprobadas son la entrada de la fase 4.
3. **Fase 3 — Biblioteca de ejercicios:** verificar la licencia de free-exercise-db, seleccionar 200-250 ejercicios, comprimir las imágenes a WebP, traducir nombres e instrucciones y generar los datos semilla.
4. **Fase 4 — Pantallas núcleo:** navegación, entreno en curso (sin teclado, temporizador, notificaciones), rutinas.
5. **Fase 5 — Resto de pantallas:** historial/calendario, estadísticas y gráficas, IMC y perfil, ajustes, exportar/importar, i18n ES/EN.
6. **Fase 6 — Publicación en GitHub:** README con capturas, licencia, APK en Releases vía EAS. Google Play y la web, más adelante.

## Global Constraints

- TypeScript `strict: true`; prohibido `any` explícito (regla de ESLint en error).
- Datos 100% locales: ninguna dependencia hace peticiones de red.
- El peso se guarda **siempre en kg** en la base de datos; la conversión a lb es solo de presentación.
- Tipos de ejercicio: `weight_reps` | `bodyweight` | `time` | `cardio`.
- Tipos de serie: `normal` | `warmup` | `drop`. Las superseries son una agrupación de ejercicios (`superset_group`), no un tipo de serie.
- Las series `warmup` nunca cuentan para récords, estadísticas ni sobrecarga progresiva.
- 1RM estimado con la fórmula de Epley: `peso × (1 + reps / 30)`; con `reps === 1` devuelve el peso.
- El archivo de copia lleva `formatVersion`; esta fase define la versión `1`.
- Licencia del código: MIT. Commits pequeños, en inglés, con prefijo convencional (`feat:`, `test:`, `chore:`…).
- **Sin coautoría:** los commits NO llevan `Co-Authored-By` ni ningún pie de "Generated with Claude". El autor es el único autor, con su identidad de git ya configurada.
- **Interfaz separada de la lógica:** `src/domain/`, `src/db/` y `src/backup/` no importan nada de `react`, `react-native` ni `src/ui/`. Lo garantiza una regla de ESLint (`no-restricted-imports`) en esas carpetas, configurada en la Task 1. La interfaz (fases siguientes) solo usará `src/services/`.
- El repositorio git ya existe (rama `main`); la Task 1 no ejecuta `git init`.

## Review Focus

1. **Ejercicio sin historial:** la sugerencia de sobrecarga devuelve `null` y la precarga devuelve series vacías; no hay errores ni `NaN`. → Task 5 y Task 6.
2. **Sesión con solo calentamientos:** las estadísticas y la sobrecarga la ignoran como si no existiera. → Task 4 y Task 5.
3. **Copia de seguridad corrupta, de otra app o de una versión futura:** se rechaza con un error claro y los datos actuales no cambian (rollback). → Task 9.
4. **Valores límite:** bajar el peso por debajo de 0, reps 0 y peso 0 dan valores válidos, nunca negativos ni `NaN`. → Task 2 y Task 3.
5. **App cerrada a mitad de entreno:** el entreno sin `finished_at` se recupera con `getActiveWorkout`. → Task 8.

---

### Task 1: Proyecto, calidad y CI

**Files:**
- Create: proyecto Expo en la raíz del repo (`package.json`, `app.json`, `App.tsx`, `tsconfig.json`)
- Create: `.eslintrc.js` o `eslint.config.js`, `.prettierrc`, `jest.config.js`, `.github/workflows/ci.yml`, `LICENSE` (MIT), `.gitignore`
- Test: `src/__tests__/sanity.test.ts`

**Interfaces:**
- Produces: los scripts `npm run typecheck`, `npm run lint`, `npm test`, que usan todas las tareas.

- [ ] **Step 1:** Comprobar que `git status` funciona en la raíz (el repo ya existe en `main`).
- [ ] **Step 2:** `npx create-expo-app@latest . --template blank-typescript`. Si se niega porque la carpeta no está vacía (por `docs/`), crearlo en una carpeta temporal y mover el contenido a la raíz.
- [ ] **Step 3:** Activar `"strict": true` en `tsconfig.json`. Añadir ESLint (config de Expo + `@typescript-eslint/no-explicit-any: error` + `no-restricted-imports` que prohíbe `react`, `react-native`, `expo-*` (salvo `expo-sqlite` en `src/db/expoSqliteDatabase.ts`) y `**/ui/**` dentro de `src/domain/**`, `src/db/**` y `src/backup/**`) y Prettier. Añadir los scripts `typecheck` (`tsc --noEmit`), `lint` y `test` (`jest`).
- [ ] **Step 4:** Instalar `jest-expo`, `jest` y `@types/jest`, y configurar `preset: 'jest-expo'`. Escribir `sanity.test.ts` con `expect(1 + 1).toBe(2)`.
- [ ] **Step 5:** Ejecutar `npm run typecheck && npm run lint && npm test`. Esperado: los tres terminan sin errores y el test pasa.
- [ ] **Step 6:** Crear `ci.yml`, que en push y PR ejecuta `npm ci`, `typecheck`, `lint` y `test` en `ubuntu-latest` con Node 22.
- [ ] **Step 7:** Commit `chore: scaffold Expo project with TS strict, lint, jest and CI`.

### Task 2: Tipos de dominio y unidades

**Files:**
- Create: `src/domain/types.ts`, `src/domain/units.ts`
- Test: `src/domain/__tests__/units.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type ExerciseType = 'weight_reps' | 'bodyweight' | 'time' | 'cardio';
  export type SetKind = 'normal' | 'warmup' | 'drop';
  export type WeightUnit = 'kg' | 'lb';
  export interface LoggedSet {
    kind: SetKind;
    parentSetId: number | null; // sub-series de un drop set
    weightKg: number | null;    // en bodyweight = lastre (0 si no hay)
    reps: number | null;
    durationS: number | null;
    distanceM: number | null;
    completed: boolean;
  }
  export interface SessionLog {   // un ejercicio dentro de un entreno
    workoutId: number;
    date: string;                 // ISO 8601
    sets: LoggedSet[];
  }
  export interface RepTarget { repMin: number; repMax: number; }
  ```
- Produces (`units.ts`): `kgToLb(kg: number): number`, `lbToKg(lb: number): number`, `stepWeight(currentKg: number, stepKg: number, direction: 1 | -1): number`.

- [ ] **Step 1: Tests**
  ```ts
  expect(kgToLb(100)).toBeCloseTo(220.462, 2);
  expect(lbToKg(220.462)).toBeCloseTo(100, 2);
  expect(stepWeight(60, 2.5, 1)).toBe(62.5);
  expect(stepWeight(1, 2.5, -1)).toBe(0);         // nunca negativo
  expect(stepWeight(0.1 + 0.2, 0.1, 1)).toBe(0.4); // sin error de coma flotante
  ```
- [ ] **Step 2:** `npx jest src/domain/__tests__/units.test.ts`. Esperado: FAIL (módulo no existe).
- [ ] **Step 3:** Implementar. `stepWeight` redondea el resultado a 2 decimales y lo limita a un mínimo de 0.
- [ ] **Step 4:** Ejecutar los tests. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(domain): add core types and unit helpers`.

### Task 3: Cálculos (1RM e IMC)

**Files:**
- Create: `src/domain/calc.ts`
- Test: `src/domain/__tests__/calc.test.ts`

**Interfaces:**
- Produces: `estimate1RM(weightKg: number, reps: number): number`, `bmi(weightKg: number, heightCm: number): number | null`, `bmiCategory(bmi: number): 'underweight' | 'normal' | 'overweight' | 'obese'`.

- [ ] **Step 1: Tests**
  ```ts
  expect(estimate1RM(100, 1)).toBe(100);
  expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 2);
  expect(estimate1RM(100, 0)).toBe(0);
  expect(estimate1RM(0, 10)).toBe(0);
  expect(bmi(70, 175)).toBeCloseTo(22.86, 2);
  expect(bmi(70, 0)).toBeNull();
  expect(bmiCategory(18.4)).toBe('underweight');
  expect(bmiCategory(18.5)).toBe('normal');
  expect(bmiCategory(25)).toBe('overweight');
  expect(bmiCategory(30)).toBe('obese');
  ```
- [ ] **Step 2:** Ejecutar. Esperado: FAIL.
- [ ] **Step 3:** Implementar (Epley; con reps ≤ 0 o peso ≤ 0 devuelve 0; categorías de la OMS: <18.5, <25, <30, ≥30).
- [ ] **Step 4:** Ejecutar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(domain): add 1RM and BMI calculations`.

### Task 4: Estadísticas por ejercicio

**Files:**
- Create: `src/domain/stats.ts`
- Test: `src/domain/__tests__/stats.test.ts`

**Interfaces:**
- Consumes: `SessionLog`, `ExerciseType` (Task 2), `estimate1RM` (Task 3).
- Produces:
  ```ts
  export function workingSets(sets: LoggedSet[]): LoggedSet[]; // completadas y no warmup
  export interface SessionPoint { date: string; value: number; }
  export interface ExerciseStats {
    maxWeightKg: number | null;      // weight_reps; bodyweight = lastre máx.
    best1RMKg: number | null;        // solo weight_reps
    maxReps: number | null;          // weight_reps y bodyweight
    bestDurationS: number | null;    // time
    longestDistanceM: number | null; // cardio
    bestPaceSPerKm: number | null;   // cardio, menor es mejor
    series: SessionPoint[];          // por sesión: 1RM (weight_reps), reps máx. (bodyweight), duración (time), distancia (cardio)
    volumeKg: number | null;         // suma peso×reps de las series de trabajo, solo weight_reps
  }
  export function exerciseStats(type: ExerciseType, history: SessionLog[]): ExerciseStats;
  export function isPersonalRecord(type: ExerciseType, history: SessionLog[], candidate: LoggedSet): boolean;
  ```

- [ ] **Step 1: Tests** (con helpers de fábrica `set({...})` y `session(date, sets)` en el propio test):
  - `workingSets` excluye `warmup` y las series no completadas.
  - `weight_reps` con sesiones [80×8, 85×5] → `maxWeightKg` 85 y `best1RMKg` ≈ 101.33 (80×8 = 101.33 frente a 85×5 = 99.17); `series` tiene 2 puntos ordenados por fecha.
  - Una sesión con solo `warmup` → no aparece en `series` y todo es `null` si no hay otras.
  - Historial vacío → todos los campos `null` y `series` `[]`.
  - `time` [30 s, 45 s] → `bestDurationS` 45; `best1RMKg` `null`.
  - `cardio` 5000 m en 1500 s → `bestPaceSPerKm` 300.
  - `isPersonalRecord` es true para 90×5 si el mejor 1RM previo era 101.33 (90×5 = 105) y false para 80×5.
- [ ] **Step 2:** Ejecutar. Esperado: FAIL.
- [ ] **Step 3:** Implementar. Los drop sets cuentan para el volumen (todas sus sub-series); para peso máximo y 1RM solo cuenta la serie principal (`parentSetId === null`).
- [ ] **Step 4:** Ejecutar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(domain): add per-exercise stats and PR detection`.

### Task 5: Sobrecarga progresiva

**Files:**
- Create: `src/domain/overload.ts`
- Test: `src/domain/__tests__/overload.test.ts`

**Interfaces:**
- Consumes: `SessionLog`, `RepTarget`, `ExerciseType` (Task 2), `workingSets` (Task 4), `stepWeight` (Task 2).
- Produces:
  ```ts
  export type SuggestionReason = 'increase_weight' | 'increase_reps' | 'increase_time' | 'repeat' | 'deload';
  export interface Suggestion { weightKg: number | null; reps: number | null; durationS: number | null; reason: SuggestionReason; }
  export const OVERLOAD_CONFIG = { sessionsToIncrease: 2, sessionsToDeload: 3, deloadFactor: 0.9, timeStepS: 5 } as const;
  export function suggestNext(type: ExerciseType, history: SessionLog[], target: RepTarget, stepKg: number): Suggestion | null;
  ```
  `history` va ordenado de la sesión más antigua a la más reciente. Solo se usan las series `normal` completadas.

- [ ] **Step 1: Tests** (`target = {repMin: 8, repMax: 12}`, `stepKg = 2.5`):
  - Historial vacío o solo calentamientos → `null`.
  - `cardio` → `null` siempre.
  - Últimas 2 sesiones con todas las series a ≥12 reps con 60 kg → `{weightKg: 62.5, reps: 8, reason: 'increase_weight'}`.
  - Solo la última sesión a ≥12 (la anterior no) → `{weightKg: 60, reps: 12, reason: 'repeat'}`.
  - Última sesión con todas las series dentro del rango, mínimo 9 reps → `{weightKg: 60, reps: 10, reason: 'increase_reps'}`.
  - Últimas 3 sesiones con alguna serie por debajo de 8 → `{weightKg: 55, reason: 'deload'}` (60 × 0,9 = 54, redondeado al múltiplo de 2,5 más cercano: 55).
  - 1 o 2 sesiones fallidas (no 3) → `repeat` con el mismo peso.
  - Si el peso trabajado cambió entre sesiones, solo cuentan como "seguidas" las sesiones con el mismo peso que la última.
  - `bodyweight` sin lastre (peso 0), 2 sesiones a ≥12 → `{weightKg: 0, reps: 13, reason: 'increase_reps'}`; con lastre 10 kg → `{weightKg: 12.5, reps: 8, reason: 'increase_weight'}`.
  - `time`: si en las 2 últimas sesiones todas las series de trabajo llegan a la duración máxima de la última sesión (por ejemplo, 45 s en ambas) → `{durationS: 50, reason: 'increase_time'}`; si solo una → `repeat` con 45 s.
  - `increase_reps` nunca pasa de `repMax` en `weight_reps`. Si la última sesión ya estaba en `repMax` pero solo una vez, es `repeat`. En `bodyweight` sin lastre no hay tope de repeticiones.
- [ ] **Step 2:** Ejecutar. Esperado: FAIL.
- [ ] **Step 3:** Implementar `suggestNext` según los casos. Reglas en orden: deload → increase_weight → increase_reps → repeat. Peso de referencia = el peso más alto de las series `normal` de la última sesión. Documentar las reglas en un comentario de cabecera, que luego se reutiliza en el README.
- [ ] **Step 4:** Ejecutar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(domain): add history-based progressive overload suggestions`.

### Task 6: Precarga de series

**Files:**
- Create: `src/domain/prefill.ts`
- Test: `src/domain/__tests__/prefill.test.ts`

**Interfaces:**
- Consumes: `SessionLog`, `LoggedSet` (Task 2), `Suggestion` (Task 5).
- Produces: `prefillSets(last: SessionLog | null, suggestion: Suggestion | null, targetSets: number): LoggedSet[]` — series con `completed: false` listas para marcar con un toque.

- [ ] **Step 1: Tests:**
  - Sin sesión previa ni sugerencia → `targetSets` series vacías (campos `null`, `kind: 'normal'`).
  - Con la última sesión [warmup 40×10, 60×10, 60×9] y sin sugerencia → copia esas series, incluido el calentamiento, con `completed: false`.
  - Con sugerencia `increase_weight` 62,5×8 → el calentamiento se conserva y las series `normal` pasan a 62,5×8.
  - Si `targetSets` es mayor que las series de la última sesión, se repite la última serie normal hasta completar.
- [ ] **Step 2:** Ejecutar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Ejecutar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(domain): add set prefill from history and suggestion`.

### Task 7: Base de datos y migraciones

**Files:**
- Create: `src/db/SqlDatabase.ts`, `src/db/expoSqliteDatabase.ts`, `src/db/migrations.ts`, `src/db/testing/testDb.ts` (adaptador de better-sqlite3; fuera de `__tests__` para que Jest no lo trate como test)
- Test: `src/db/__tests__/migrations.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface SqlDatabase {
    run(sql: string, params?: unknown[]): Promise<{ lastInsertRowId: number; changes: number }>;
    all<T>(sql: string, params?: unknown[]): Promise<T[]>;
    get<T>(sql: string, params?: unknown[]): Promise<T | null>;
    exec(sql: string): Promise<void>;
    transaction(fn: () => Promise<void>): Promise<void>;
  }
  export function openExpoDatabase(name?: string): Promise<SqlDatabase>; // expo-sqlite, activa foreign_keys y WAL
  export function createTestDatabase(): SqlDatabase;                    // better-sqlite3 en memoria
  export const MIGRATIONS: string[];                                     // índice i = versión i+1
  export function migrate(db: SqlDatabase): Promise<number>;            // devuelve la versión final (PRAGMA user_version)
  ```
- Esquema de la migración 1 (todas las ids `INTEGER PRIMARY KEY AUTOINCREMENT`, fechas en texto ISO, `ON DELETE CASCADE` en los hijos):
  - `exercises(id, slug UNIQUE NULL, name_es, name_en, name_search, type, muscle_group, equipment NULL, instructions_es NULL, instructions_en NULL, image_start NULL, image_end NULL, is_custom INTEGER)`
  - `routines(id, name, created_at, updated_at)`
  - `routine_exercises(id, routine_id→routines, exercise_id→exercises, position, superset_group NULL, target_sets, rep_min NULL, rep_max NULL, target_duration_s NULL, rest_s NULL)`
  - `workouts(id, routine_id NULL→routines ON DELETE SET NULL, started_at, finished_at NULL, notes NULL)`
  - `workout_exercises(id, workout_id→workouts, exercise_id→exercises, position, superset_group NULL, rep_min NULL, rep_max NULL, notes NULL)`
  - `sets(id, workout_exercise_id→workout_exercises, position, kind CHECK IN ('normal','warmup','drop'), parent_set_id NULL→sets, weight_kg NULL, reps NULL, duration_s NULL, distance_m NULL, completed INTEGER, completed_at NULL)`
  - `settings(key PRIMARY KEY, value)` — perfil (altura, peso), unidades, saltos y descanso por defecto.
  - `CHECK` en `exercises.type` con los 4 tipos e índices en `sets(workout_exercise_id)`, `workout_exercises(exercise_id)` y `workouts(started_at)`.

- [ ] **Step 1:** Instalar `expo-sqlite` (`npx expo install expo-sqlite`) y en dev `better-sqlite3` y `@types/better-sqlite3`.
- [ ] **Step 2: Tests:** `migrate` sobre una base vacía devuelve 1 y crea las 7 tablas; ejecutarlo dos veces no falla y sigue devolviendo 1; insertar un set con `kind = 'foo'` falla; borrar un workout borra sus workout_exercises y sus sets; `transaction` hace rollback si la función lanza un error.
- [ ] **Step 3:** Ejecutar. Esperado: FAIL.
- [ ] **Step 4:** Implementar. `migrate` aplica dentro de una transacción cada migración con índice ≥ `user_version` y actualiza `user_version`. El adaptador de Expo usa `runAsync` / `getAllAsync` / `getFirstAsync` / `execAsync` / `withTransactionAsync`.
- [ ] **Step 5:** Ejecutar. Esperado: PASS.
- [ ] **Step 6:** Commit `feat(db): add SqlDatabase abstraction and initial schema migration`.

### Task 8: Repositorios

**Files:**
- Create: `src/db/exerciseRepo.ts`, `src/db/routineRepo.ts`, `src/db/workoutRepo.ts`, `src/db/settingsRepo.ts`
- Test: `src/db/__tests__/repos.test.ts`

**Interfaces:**
- Consumes: `SqlDatabase`, `migrate`, `createTestDatabase` (Task 7); tipos de Task 2.
- Produces (todas las funciones reciben `db: SqlDatabase` como primer parámetro):
  - exerciseRepo: `listExercises(db, filter?: { muscleGroup?: string; search?: string })`, `getExercise(db, id)`, `createCustomExercise(db, input: { name: string; type: ExerciseType; muscleGroup: string }): Promise<number>`. La búsqueda ignora mayúsculas y acentos (por ejemplo, "press banca" encuentra "Press de banca").
  - routineRepo: `createRoutine(db, name)`, `renameRoutine`, `deleteRoutine`, `duplicateRoutine(db, id): Promise<number>`, `setRoutineExercises(db, routineId, items: RoutineExerciseInput[])` (reemplaza la lista en orden), `getRoutine(db, id)`, `listRoutines(db)`.
  - workoutRepo: `startWorkout(db, routineId: number | null): Promise<number>` (si `routineId` existe, copia sus ejercicios en orden), `getActiveWorkout(db)` (el entreno con `finished_at` NULL más reciente), `addWorkoutExercise`, `removeWorkoutExercise`, `reorderWorkoutExercises`, `addSet`, `updateSet`, `completeSet(db, setId)`, `deleteSet`, `finishWorkout(db, id)`, `getWorkout(db, id)`, `listWorkoutDates(db, fromIso, toIso): Promise<string[]>` (días `YYYY-MM-DD` con al menos un entreno terminado), `getExerciseHistory(db, exerciseId, limit = 10): Promise<SessionLog[]>` (de la más antigua a la más reciente, solo entrenos terminados).
  - settingsRepo: `getSetting<T>(db, key, fallback: T)`, `setSetting(db, key, value)` (valor serializado en JSON).

- [ ] **Step 1: Tests:**
  - Iniciar un entreno desde una rutina con 3 ejercicios crea 3 `workout_exercises` en el mismo orden y con el mismo `superset_group`.
  - `getActiveWorkout` devuelve el entreno no terminado; tras `finishWorkout` devuelve `null`.
  - `getExerciseHistory` devuelve los `SessionLog` en orden cronológico, respeta `limit` y excluye el entreno en curso.
  - `listWorkoutDates` agrupa dos entrenos del mismo día en una sola fecha.
  - `duplicateRoutine` copia los ejercicios; borrar la original no afecta a la copia.
  - La búsqueda de ejercicios encuentra "Press de banca" con "press banca" y con "PRESS".
  - `getSetting` devuelve el `fallback` si no existe la clave.
- [ ] **Step 2:** Ejecutar. Esperado: FAIL.
- [ ] **Step 3:** Implementar. Para la búsqueda sin acentos, rellenar `exercises.name_search` en JS al insertar: los nombres ES y EN en minúsculas, con `normalize('NFD')` y sin diacríticos. Buscar con `LIKE` sobre esa columna, normalizando igual el texto buscado.
- [ ] **Step 4:** Ejecutar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(db): add exercise, routine, workout and settings repositories`.

### Task 9: Copia de seguridad (exportar/importar)

**Files:**
- Create: `src/backup/backup.ts`
- Test: `src/backup/__tests__/backup.test.ts`

**Interfaces:**
- Consumes: `SqlDatabase`, `migrate` (Task 7); repositorios (Task 8) solo en los tests.
- Produces:
  ```ts
  export const BACKUP_FORMAT_VERSION = 1;
  export const BACKUP_APP_ID = 'gym-app'; // provisional, hasta que haya nombre
  export interface BackupFile { app: string; formatVersion: number; schemaVersion: number; exportedAt: string; tables: Record<string, unknown[]>; }
  export class BackupError extends Error { code: 'invalid_json' | 'wrong_app' | 'future_version' | 'invalid_data'; }
  export function exportBackup(db: SqlDatabase): Promise<string>;              // JSON
  export function importBackup(db: SqlDatabase, json: string): Promise<void>;  // reemplaza todos los datos del usuario
  ```
  Se exportan todas las tablas salvo los ejercicios de la biblioteca (`is_custom = 0`), que vienen con la app; los ejercicios propios sí van en la copia.

- [ ] **Step 1: Tests:**
  - Ida y vuelta: crear rutina, entreno con series y ajustes; exportar; importar en una base nueva; las consultas devuelven lo mismo (`getExerciseHistory`, `listRoutines`, `getSetting`).
  - El texto `"no es json"` lanza `BackupError` con código `invalid_json`; `{app:'otra'}` lanza `wrong_app`; `formatVersion: 2` lanza `future_version`.
  - Si la importación falla a mitad (por ejemplo, una fila con un `kind` inválido) → `invalid_data`, y la base conserva exactamente los datos que tenía antes.
- [ ] **Step 2:** Ejecutar. Esperado: FAIL.
- [ ] **Step 3:** Implementar. Validar la cabecera antes de tocar nada. Importar dentro de `transaction`: borrar los datos del usuario y reinsertar respetando el orden de las claves foráneas, conservando las ids originales.
- [ ] **Step 4:** Ejecutar. Esperado: PASS.
- [ ] **Step 5:** Ejecutar la batería completa: `npm run typecheck && npm run lint && npm test`. Esperado: todo verde.
- [ ] **Step 6:** Commit `feat(backup): add versioned JSON export/import with rollback`.

---

## Pendientes heredados para fases siguientes

Salen de las revisiones de la fase 1 (ya terminada). Cada fase debe incluirlos en su plan.

- **Fase 3 (obligatorio antes de la primera versión pública):** reservar un rango de ids para la biblioteca de ejercicios (por ejemplo, la biblioteca por debajo de 100000 y los ejercicios propios a partir de 100000, con `sqlite_sequence`). Los ids de la biblioteca deben ser estables y no reutilizarse nunca. `importBackup` debe rechazar ejercicios propios con id por debajo del umbral. Sin esto, una versión que añada ejercicios chocaría con los ejercicios propios de los usuarios y haría fallar las copias antiguas.
- **Fase 3:** probar el escapado de `%` y `_` en la búsqueda, y ordenar por `name_search` para que la Ñ y las vocales con tilde se ordenen bien.
- **Fase 4:** la capa de servicios debe volver a enlazar los drop sets precargados (los `drop` sin `parentSetId` pertenecen a la serie no-drop anterior). `transaction()` no admite anidarse: los servicios no deben envolver funciones de repositorio que ya abren su propia transacción. Hacer una prueba en un dispositivo real del adaptador de expo-sqlite.
- **Fase 4/5:** `finishWorkout` sobrescribe la hora de fin si se llama dos veces. Un reordenado parcial puede dejar posiciones duplicadas. El sufijo `' (copy)'` de `duplicateRoutine` debe venir traducido desde el servicio.
- **Fase 5:** añadir comprobaciones con `Number.isFinite` en `calc.ts` y `units.ts` antes del formulario de perfil (IMC). Distinguir un error de escritura (`write_failed`) de unos datos inválidos al importar.
- **Cuando exista la migración 2:** decidir qué pasa si la base de datos es más nueva que la app, y preparar la actualización de copias de seguridad con un `schemaVersion` antiguo.
- **Menor:** si una descarga redondeada no baja el peso (cargas muy bajas), bajar un salto más.
