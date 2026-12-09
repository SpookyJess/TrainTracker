# Fase 3: Biblioteca de ejercicios. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> Autorizado por el autor el 2026-12-09, en una ejecución autónoma nocturna en la que pidió "decide tú las dudas y apúntalas". Las decisiones tomadas sin él están en **Decisiones (rulings)** al final.

**Goal:** incluir en la app una biblioteca de 245 ejercicios con nombre en español, músculos, instrucciones y dos fotos WebP cada uno. Funciona sin conexión, con ids estables y separados de los ejercicios propios.

**Architecture:** un script de Node (`scripts/build-library.js`) lee una copia local de free-exercise-db y la lista curada `scripts/library/selection.txt`. Con ellas genera:
- `src/library/exercises.json`: los datos.
- `assets/library/images/*.webp`: las fotos.
- `src/library/images.ts`: un mapa de clave a `require`, que solo usará la interfaz.

En el arranque, `syncLibrary` copia los datos a SQLite (upsert por id) cuando cambia `LIBRARY_VERSION`. La migración 2 añade las columnas de músculos y hace que los ejercicios propios empiecen en el id 100000.

**Tech Stack:** TypeScript, expo-sqlite / better-sqlite3 (tests) y sharp (solo en desarrollo, para comprimir a WebP).

**Spec:** `docs/superpowers/specs/2026-12-09-gym-app-design.md` (§5.6, §6, §7).

## Global Constraints

- Fuente: free-exercise-db (https://github.com/yuhonas/free-exercise-db), licencia **Unlicense** (dominio público), verificada el 2026-12-09 en su LICENSE.md.
- Biblioteca: ids `1..99999`, permanentes, nunca se reutilizan. Ejercicios propios: id `>= 100000` (`CUSTOM_EXERCISE_ID_START = 100000`).
- Peso total de las imágenes: **≤ 15 MB**.
- Grupos musculares (claves estables): `chest, back, shoulders, biceps, triceps, legs, core, cardio`.
- `src/library/` no importa React ni Expo, salvo `images.ts`, que es solo para la interfaz.
- `importBackup` rechaza ejercicios propios con id < 100000. Las copias con `schemaVersion` 1 (sin columnas de músculos) siguen importándose.

## Review Focus

1. Una copia de seguridad antigua (schemaVersion 1, sin `primary_muscles`) debe importarse, no rechazarse.
2. Al crear un ejercicio propio después de la migración 2, su id es ≥ 100000, aunque la biblioteca ya esté cargada.
3. `syncLibrary` es idempotente: ejecutarla dos veces no duplica nada ni toca los ejercicios propios ni el historial.
4. Si un usuario tiene entrenos con un ejercicio de la biblioteca, una nueva versión de la biblioteca actualiza los textos sin romper las FK.
5. La búsqueda con `%` o `_` se trata como texto literal, y la Ñ y las tildes se ordenan bien.

---

### Task 1: Migración 2 y rango de ids

**Files:** `src/db/migrations.ts`, `src/db/exerciseRepo.ts`, `src/db/__tests__/migrations.test.ts`, `src/db/__tests__/exerciseRepo.test.ts`

- Migración 2:
  - `ALTER TABLE exercises ADD COLUMN primary_muscles TEXT` y `secondary_muscles TEXT`, como lista separada por comas.
  - Poner `sqlite_sequence` de `exercises` a `max(seq, 99999)`, insertando la fila si no existe.
- `export const CUSTOM_EXERCISE_ID_START = 100000` en `exerciseRepo.ts`.
- `Exercise` gana los campos `primaryMuscles: string[]` y `secondaryMuscles: string[]`.
- `listExercises` ordena por `name_search, id`.
- Tests:
  - un ejercicio propio nuevo recibe id 100000;
  - una migración de 1 a 2 conserva los datos existentes;
  - la búsqueda con `50%` y con `a_b` es literal;
  - el orden alfabético pone "Ñandú" después de "Nube" y "Ábaco" antes de "Bola".

### Task 2: Copias de seguridad con schema 2

**Files:** `src/backup/backup.ts`, `src/backup/__tests__/backup.test.ts`

- Añadir a `COLUMN_TYPES.exercises` las columnas `primary_muscles: 't'` y `secondary_muscles: 't'`.
- Una columna nullable ausente se trata como `null`, para aceptar copias antiguas.
- Rechazar con `invalid_data` un ejercicio propio con `id < CUSTOM_EXERCISE_ID_START`.
- Tests:
  - se importa una copia v1 sin las columnas nuevas;
  - se rechaza un ejercicio propio con id 5.

### Task 3: Script de construcción de la biblioteca

**Files:** `scripts/build-library.js`, `scripts/library/selection.txt` (ya creado, 245 entradas con id), `src/library/exercises.json`, `src/library/images.ts`, `assets/library/images/`, `assets/library/README.md`

- Uso: `node scripts/build-library.js <ruta a free-exercise-db>`.
- Valida la lista: ids únicos y crecientes, ids de origen existentes, grupo y tipo válidos.
- Equipamiento normalizado:

  | Origen | Clave |
  |---|---|
  | `body only` | `bodyweight` |
  | `e-z curl bar` | `ez_bar` |
  | `kettlebells` | `kettlebell` |
  | `bands` | `band` |
  | `medicine ball` | `medicine_ball` |
  | `exercise ball` | `exercise_ball` |
  | `foam roll` | `foam_roll` |
  | `null` | `null` |

- Músculos: espacios cambiados por `_`.
- Imágenes: ancho de 480 px, WebP con calidad 60, nombradas `<id>-0.webp` y `<id>-1.webp`.
- Falla si el total pasa de 15 MB.
- Genera `images.ts` ordenado y con cabecera "generated".

### Task 4: Datos de la biblioteca y sincronización

**Files:** `src/library/types.ts`, `src/library/index.ts`, `src/db/librarySync.ts`, `src/db/__tests__/librarySync.test.ts`, `src/library/__tests__/library.test.ts`

- `LibraryExercise`:
  - `id`, `slug`, `nameEs`, `nameEn`, `type`, `muscleGroup`, `equipment`;
  - `primaryMuscles`, `secondaryMuscles`;
  - `instructionsEn: string[]`, `instructionsEs: string[] | null`;
  - `images: [string, string]`.
- `LIBRARY_VERSION = 1`.
- `syncLibrary(db, entries, version): Promise<boolean>`:
  - no hace nada si la versión guardada en settings (`library_version`) es igual;
  - si no, hace un upsert de todo en una transacción, guarda la versión y devuelve `true`;
  - lanza un error si un id de la biblioteca está ocupado por un ejercicio propio.
- Tests:
  - la primera ejecución inserta 245 y la segunda devuelve `false`;
  - con una versión nueva cambia el nombre de un ejercicio que se usa en un entreno y la FK sigue intacta;
  - el ejercicio propio sigue intacto;
  - integridad de los datos: 245 entradas, ids únicos, todos los grupos tienen ejercicios, dos imágenes por ejercicio y todas las rutas existen.

## Decisiones (rulings)

- **Instrucciones en español:** al final sí se han incluido en esta fase, porque sobró presupuesto. No son una traducción literal de las de free-exercise-db (unas 1200 frases largas), sino pasos breves (3-4 por ejercicio) escritos para la app, en `scripts/library/instructions-es.json`. Las originales en inglés se conservan en `instructionsEn`. **Coste si es un error:** ampliar el texto de ese archivo y volver a generar la biblioteca.
- **Antebrazo:** va dentro del grupo `biceps`, y el cuello queda fuera. La interfaz solo tiene 8 chips (maqueta "Elegir ejercicios"). **Coste:** mover entradas de grupo en `selection.txt` y subir `LIBRARY_VERSION`.
- **Sincronización por upsert:** la biblioteca se sincroniza con upsert al arrancar, en lugar de con una migración SQL. Así los textos se pueden corregir sin migraciones. Los ejercicios que salgan de la lista no se borran, porque podrían estar en el historial.
- **Ejercicios propios de prueba:** no hay usuarios reales todavía, así que no se migran los ejercicios propios con id < 100000. `syncLibrary` falla con un mensaje claro si encuentra uno.
- **Ejecución:** la hago yo en la sesión (modo nativo), para ahorrar presupuesto, con una revisión al final.
- **Copias de seguridad del esquema 1:** se importan cambiando el id de sus ejercicios propios al rango ≥ 100000 y actualizando sus referencias. Viene de la revisión final.
- **`library_version`:** es estado del dispositivo. No se exporta en la copia de seguridad y se conserva al importar una.
- **Ejercicios sin fotos o sin instrucciones:** Burpees y Jumping jacks no tienen fotos en el origen; la interfaz muestra el icono. Push press, el swing con kettlebell y la plancha lateral no tenían instrucciones; se escribieron en `instructions-overrides.json`.
- **Pendiente para la fase 4:** llamar a `syncLibrary(db, LIBRARY, LIBRARY_VERSION)` al arrancar, después de `migrate`. Si falla (por ejemplo, porque una base de datos de desarrollo antigua tiene ejercicios propios con id < 100000), mostrar un error en lugar de cerrarse.
