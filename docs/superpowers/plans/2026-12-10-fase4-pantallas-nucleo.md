# Fase 4: Pantallas núcleo. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> Autorizado por el autor el 2026-12-09, en una ejecución autónoma nocturna ("haz la fase 4 si da tiempo, decide tú las dudas y apúntalas"). Las decisiones tomadas sin él están en **Decisiones (rulings)**.

**Goal:** la primera versión usable de la app. Incluye:
- navegación con pestañas;
- tema Grafito y lima en claro y oscuro;
- Inicio;
- Rutinas, con su editor y el selector de ejercicios;
- ficha de ejercicio;
- **entreno en curso** sin teclado, con temporizador de descanso y notificación local.

**Architecture:** el código de interfaz se reparte así:
- **Expo Router:** las rutas viven en `app/`.
- **Pantallas y componentes:** viven en `src/ui/`.
- **Capa de servicios:** vive en `src/services/`. Son funciones async puras sobre `SqlDatabase`, sin React y probadas con better-sqlite3.
- **Hooks de React** (`src/ui/hooks/`): son los únicos que llaman a los servicios. La interfaz **nunca** importa `src/db` ni `src/backup`; lo garantiza una regla de ESLint.
- **Tema:** tokens del spec §8 en `src/ui/theme/`.

**Tech Stack:**
- Expo SDK 58 y Expo Router;
- react-native-svg para los iconos;
- expo-font con @expo-google-fonts/inter;
- expo-notifications, expo-keep-awake y expo-haptics;
- expo-image para las fotos.

**Spec:** `docs/superpowers/specs/2026-12-09-gym-app-design.md` (§5.1, §5.2, §5.6, §6 y §8). Maquetas aprobadas: `docs/design/screenshots/*.png` y `docs/design/canvas/*.dc.html`.

## Global Constraints

- **Capas:**
  - `app/**` y `src/ui/**` no importan de `src/db/**`, `src/backup/**` ni `expo-sqlite`. Se añade una regla `no-restricted-imports`.
  - `src/services/**` no importa React, React Native ni Expo, salvo los tipos de `src/db`.
- **Tema:**
  - **Colores:** solo a través de `useTheme()`. Ningún color hexadecimal fuera de `src/ui/theme/`.
  - **Tokens** (claro / oscuro):

    | Token | Claro | Oscuro |
    |---|---|---|
    | bg | #F4F4F2 | #0E0E0F |
    | surface | #FFFFFF | #19191B |
    | surface2 | #ECECE8 | #232326 |
    | text | #111111 | #F2F2F0 |
    | muted | #5C5C58 | #A1A19C |
    | border | #E2E2DD | #2C2C30 |
    | accent | #C8F031 | #C8F031 |
    | onAccent | #111111 | #111111 |
    | tint | #EEF9C8 | #2A3312 |

  - **Forma:** radio de 14 en tarjetas, 12 en botones y 999 en píldoras. Los elementos táctiles miden ≥ 44 px.
  - **Tipografía:** Inter (400, 500, 600 y 700), con números tabulares en pesos, repeticiones y tiempos.
  - **El lima nunca es color de texto**, solo relleno con `onAccent` encima.
- **Entreno sin teclado:** peso y repeticiones se ajustan con −/+. El salto de peso sale del ajuste `weight_step_kg`, por defecto 2.5. Marcar una serie precargada cuesta **un toque**.
- **Descanso:**
  - Arranca al marcar una serie. La duración sale de `rest_s` del ejercicio, o del ajuste `default_rest_s` (90 s por defecto).
  - Lleva cuenta atrás visible, botón "+15 s" y vibración al acabar.
  - Programa una notificación local para el final del descanso. El permiso se pide **la primera vez que arranca un temporizador**. Si se deniega, el temporizador sigue dentro de la app.
- **Pantalla encendida:** se mantiene durante el entreno en curso (expo-keep-awake).
- **Entreno persistente:** todo cambio se guarda al momento en SQLite, así que cerrar la app no pierde nada. Al abrirla con un entreno activo, Inicio ofrece "Continuar entreno".
- **Pendientes heredados** (plan de la fase 1):
  - el servicio vuelve a enlazar los drop sets precargados;
  - los servicios no anidan transacciones;
  - `finishWorkout` no sobrescribe un entreno ya terminado;
  - el sufijo de duplicar rutina viene del servicio y está traducido ("(copia)");
  - un reordenado parcial no deja posiciones duplicadas.
- **Arranque:** `openExpoDatabase` → `migrate` → `syncLibrary(db, LIBRARY, LIBRARY_VERSION)`. Si falla, se muestra una pantalla de error con el mensaje, sin cerrarse la app.
- **Textos:** en español, centralizados en `src/ui/strings.ts`, con un objeto `es` y una función `t(key)`, para añadir el inglés en la fase 5.

## Review Focus

1. **App cerrada a mitad de un entreno:** al reabrir aparece "Continuar entreno" con las series ya marcadas.
2. **Notificación de descanso:** si se marca otra serie antes de que acabe, se cancela la anterior y no quedan avisos duplicados. Al terminar el entreno se cancela cualquier aviso pendiente.
3. **Superseries:** después de marcar una serie de A, el siguiente ejercicio es B; no hay descanso entre A y B, sí después de B.
4. **Peso precargado:** sale de la última sesión, o de la sugerencia de sobrecarga si existe. Si no hay historial, el peso es `null` y el −/+ empieza en 0, sin errores.
5. **Modo oscuro:** cambia en vivo al cambiar el tema del sistema, sin textos ilegibles.

---

### Task 1: Esqueleto de la app, tema y arranque

**Files:**
- Crear: `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, `app/(tabs)/rutinas.tsx`, `app/(tabs)/historial.tsx`, `app/(tabs)/perfil.tsx`, `src/ui/theme/{tokens.ts,ThemeProvider.tsx,index.ts}`, `src/ui/strings.ts`, `src/ui/AppDataProvider.tsx`, `src/services/bootstrap.ts`, `src/services/__tests__/bootstrap.test.ts`
- Modificar: `package.json` (main `expo-router/entry`), `app.json` (scheme `traintracker`, plugins `expo-router` y `expo-font`, `userInterfaceStyle: "automatic"`), `eslint.config.js`
- Borrar: `App.tsx`, `index.ts`

- Instalar con `npx expo install`: expo-router, react-native-safe-area-context, react-native-screens, expo-linking, expo-constants, expo-font, @expo-google-fonts/inter, react-native-svg y expo-image.
- `bootstrap(db: SqlDatabase): Promise<void>` ejecuta `migrate` y luego `syncLibrary`. Probar que deja 245 ejercicios y que una segunda llamada no cambia nada.
- `AppDataProvider`:
  - abre la base de datos, llama a `bootstrap` y expone `db` por un contexto privado;
  - mientras carga, muestra un indicador sobre `bg`; si falla, muestra el texto del error.
- `ThemeProvider`: usa `useColorScheme()` y expone `useTheme(): { colors, radius, space, font }`.
- Barra de pestañas como en la maqueta:
  - Inicio, Rutinas, Historial y Perfil;
  - la activa con una píldora lima detrás del icono;
  - iconos de trazo de 2 px con react-native-svg, en `src/ui/components/Icon.tsx`.
- Historial y Perfil quedan como pantallas mínimas con el título (fase 5).
- Comprobación: `npx expo export --platform android` termina sin errores, y pasan tsc, lint y los tests.

### Task 2: Servicios (sin interfaz)

**Files:** `src/services/{routines.ts,exercises.ts,workout.ts,settings.ts,index.ts}`, `src/services/__tests__/*.test.ts`

**Routines**
- `listRoutineSummaries(db): Promise<{ id, name, exerciseCount, muscleGroups: string[], lastDoneAt: string | null }[]>`
- `getRoutineEditor(db, id): Promise<RoutineEditorModel>`
- `saveRoutine(db, model): Promise<number>`: crea o actualiza en una sola transacción.
- `duplicateRoutineNamed(db, id, suffix)`
- `deleteRoutine(db, id)`

**Exercises**
- `listExercisesBy(db, { muscleGroup?, search? })`, que devuelve `Exercise[]`.
- `getExerciseDetail(db, id)`, que devuelve el ejercicio y sus pasos ya separados:
  - `stepsEs: string[] | null` y `stepsEn: string[]`;
  - `images: string[]`.

**Settings**
- `getAppSettings(db)` devuelve `{ weightStepKg: 2.5, defaultRestS: 90, unit: 'kg' }` combinado con lo guardado.

**Workout**
- `startWorkoutFromRoutine(db, routineId, now)`:
  - crea el entreno y sus ejercicios con los objetivos de la rutina;
  - precarga las series con `prefillSets(last, suggestNext(...), targetSets)`;
  - vuelve a enlazar los drop sets a la serie normal anterior.
- `startEmptyWorkout(db, now)`
- `getActiveWorkoutView(db): Promise<WorkoutView | null>`. Cada ejercicio lleva:
  - nombre, tipo e imágenes;
  - las series con su valor "anterior", tomado de la última sesión en la misma posición;
  - la sugerencia: motivo y valores.
- Operaciones sobre series:
  - `completeSetAndGetRest(db, setId): Promise<{ restS: number | null }>` devuelve `null` si el ejercicio está en una superserie y no es el último del grupo;
  - `uncompleteSet`;
  - `adjustSet(db, setId, { weightDeltaKg?, repsDelta?, durationDeltaS? })`, con límite inferior en 0;
  - `addSetLike(db, workoutExerciseId)`, que copia la última serie;
  - `deleteSet`.
- Operaciones sobre ejercicios:
  - `addExercisesToWorkout(db, workoutId, exerciseIds)`;
  - `removeExercise`;
  - `moveExercise(db, workoutId, weId, direction)`, que reescribe todas las posiciones de 0 a n-1.
- `finishActiveWorkout(db, now)` es idempotente: no hace nada si el entreno ya está terminado.
- `discardActiveWorkout(db)` borra el entreno en curso.

**Tests**
- La precarga usa la sugerencia, y un drop set queda enlazado.
- Superseries: el descanso es `null` para A y la duración configurada para B.
- `adjustSet` no baja de 0.
- `moveExercise` deja posiciones únicas.
- `finishActiveWorkout` dos veces no cambia `finished_at`.

### Task 3: Componentes base

**Files:** `src/ui/components/{Screen.tsx,Text.tsx,Button.tsx,Card.tsx,Chip.tsx,Stepper.tsx,ListRow.tsx,SectionLabel.tsx,Icon.tsx,ExerciseImage.tsx}`

- Son primitivas sin estado de negocio que replican las maquetas:
  - botón primario lima, de 52 px de alto;
  - botón fantasma con borde;
  - tarjeta con radio 14 y borde;
  - chip tipo píldora;
  - **Stepper**: −, valor y +, con botones de 44 px y número tabular;
  - fila con chevron;
  - etiqueta en mayúsculas de 12 px.
- `ExerciseImage` resuelve la clave con `LIBRARY_IMAGES` mediante `expo-image`. Sin clave, muestra el icono de mancuerna sobre `surface2`.
- Todos los colores salen de `useTheme()`.

### Task 4: Inicio, Rutinas, editor, selector y ficha

**Files:**
- `app/(tabs)/index.tsx` y `app/(tabs)/rutinas.tsx`
- `app/rutina/[id].tsx`, donde `id = 'nueva'` crea una rutina
- `app/elegir-ejercicios.tsx` (modal) y `app/ejercicio/[id].tsx`
- `src/ui/screens/*` y `src/ui/hooks/{useRoutines.ts,useExercises.ts,useActiveWorkout.ts}`

**Inicio** (maqueta Inicio)
- Fecha y título.
- Tarjeta "Hoy toca", que muestra la rutina siguiente según la rotación (ver rulings), con "Empezar entreno" y "Entreno libre".
- Fila de la semana con los días entrenados.
- "Otras rutinas".
- Si hay un entreno activo, la tarjeta pasa a mostrar "Continuar entreno".

**Rutinas**
- Lista de tarjetas con un botón de play redondo lima que empieza el entreno.
- Botón "Nueva".

**Editor**
- Nombre: es el **único** campo de texto.
- Lista de ejercicios con −/+ de series y un selector de rango de repeticiones, hecho como hoja de opciones con rangos comunes (ver rulings).
- Agrupar en superserie con un toque largo y la acción "Unir con el siguiente".
- Subir y bajar ejercicios.
- "Añadir ejercicio".
- Guardar y Cancelar.

**Selector** (maqueta Elegir ejercicios)
- Búsqueda opcional y chips de grupo muscular.
- Lista con miniatura y check, con selección múltiple.
- Botón "Añadir N ejercicios".

**Ficha**
- Fotos de inicio y final.
- Chips de músculos traducidos: un mapa en `strings.ts`.
- Pasos (en español, o en inglés si faltan).
- Tabla de rangos de repeticiones: fuerza 1–5, hipertrofia 6–12 y resistencia 12 o más.

### Task 5: Entreno en curso

**Files:** `app/entreno.tsx`, `src/ui/screens/WorkoutScreen.tsx`, `src/ui/workout/{SetRow.tsx,RestBar.tsx,ExerciseCard.tsx}`, `src/ui/hooks/{useRestTimer.ts,useWorkout.ts}`, `src/ui/notifications.ts`

- Instalar expo-notifications, expo-keep-awake y expo-haptics.
- Maqueta "A · Grafito y lima":
  - **Cabecera:** "ENTRENO EN CURSO · mm:ss", con el tiempo transcurrido desde `started_at`, el nombre y el botón Terminar.
  - **Barra de descanso:** cuenta atrás, barra de progreso y "+15 s"; se oculta cuando no hay descanso.
  - **Tarjeta del ejercicio actual:**
    - nombre y subtítulo;
    - chip con la sugerencia;
    - filas de series con Serie, Anterior, kg, Reps y ✓. Calentamiento "C", serie activa con contorno lima y completadas con fondo `tint`;
    - steppers de peso y repeticiones de la serie activa;
    - "+ Añadir serie".
  - **"Siguiente":** el resto de ejercicios. Al tocar uno pasa a ser el actual.
- Las series de tiempo muestran un stepper de segundos en lugar de kg y reps. Las de cardio muestran minutos.
- **Marcar ✓:**
  - completa la serie y deja activa la siguiente;
  - con `restS`, arranca el temporizador;
  - programa la notificación y cancela la anterior;
  - da un toque háptico.
- **Terminar:** pide confirmación con un diálogo nativo y vuelve a Inicio. Si no hay ninguna serie completada, ofrece descartar el entreno.
- **Tipo de serie:** se cambia manteniendo pulsada la etiqueta de la serie. Abre una hoja con Normal, Calentamiento y Drop set.
- Hora de fin del descanso:
  - se guarda en el ajuste `rest_ends_at`, para que sobreviva a cerrar la app;
  - el hook recalcula lo que queda desde esa hora, sin acumular ticks.

## Decisiones (rulings)

- **"Hoy toca":**
  - es la rutina que menos tiempo lleva sin hacerse; si alguna no se ha hecho nunca, gana esa, por orden de creación;
  - sin rutinas, la tarjeta invita a crear una o a hacer un entreno libre;
  - **coste si es un error:** cambiar una función del servicio.
- **Rango de repeticiones en el editor:**
  - una hoja con rangos frecuentes: 1–5, 3–5, 5–8, 6–10, 8–12, 10–15, 12–20 y 15–25, más "Solo series", sin rango;
  - para los ejercicios por tiempo, la hoja ofrece duraciones (20, 30, 45, 60 y 90 s);
  - no hace falta teclado;
  - **coste:** añadir una rueda más adelante.
- **Superseries en el editor:** se forman con "Unir con el siguiente", dentro del menú del ejercicio (toque largo o botón ⋯). Más fácil que arrastrar.
- **Historial, estadísticas, perfil y ajustes:** quedan para la fase 5. Sus pestañas muestran por ahora una pantalla mínima.
- **Sin pruebas de interfaz:** la lógica se prueba en los servicios. Las pantallas se verifican con tsc, lint y `expo export`. **Coste:** añadir React Native Testing Library en la fase 5.
- **Prueba en dispositivo real:** no es posible sin el autor. Queda pendiente probar el adaptador de expo-sqlite en un móvil (pendiente heredado).
- **Descanso en superseries:** el descanso es `null` solo mientras a algún ejercicio posterior del grupo le quedan series sin hacer. Sale de la revisión de la Task 2.
- **"Anterior" y precarga:** solo cuentan las series **completadas** de la última sesión. Las series no hechas se conservan en el historial.

## Resultado de la ejecución (2026-12-10)

Las cinco tareas están hechas, con revisión por tarea y una revisión final. Pasan los 225 tests, tsc, lint, prettier y `expo export` para Android. **No se ha probado en un dispositivo.**

**Pendientes, para la fase 5 o la prueba en un dispositivo:**
- **Notificaciones y entrada:** comprobar en un móvil cuándo aparece el permiso de notificaciones, la puntualidad del aviso de descanso, keep-awake, la vibración y el aspecto general.
- **Carrera al recargar:** en `useRestTimer`, la carga al recuperar el foco puede pisar un temporizador recién arrancado si se marca ✓ en ese mismo instante.
- **Doble toque:** `toggleSet` lee `set.completed` del último render (doble toque en ✓). A `closeWorkout` le falta un guard con ref, así que dos toques rápidos en Terminar pueden abrir dos diálogos.
- **Ajustes finos:**
  - keep-awake sigue activo mientras el selector o la ficha están por encima del entreno;
  - el descanso solo se salta con una pulsación larga.
- **Arranque:**
  - falta la splash nativa mientras cargan las fuentes;
  - falta un botón de reintentar en la pantalla de error;
  - hay que cerrar la base de datos si `bootstrap` falla.
- **Inicio:** falta la estimación "unos 55 min" y el objetivo semanal ("N de 4").
- **Editor:** no se puede reordenar arrastrando (de momento Subir y Bajar) ni editar el descanso.
- **Dependencias:** react-dom 19.3.1 choca con react 19.3.0 (viene de expo-router), y la instalación necesitó `npm install --force`. Revisarlo al actualizar el SDK.
