# Fase 5: Historial, estadísticas, récords, perfil, unidades e inglés — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** completar la primera versión con:
- Historial (calendario y sesiones pasadas que se pueden corregir);
- estadísticas por ejercicio;
- récords de mejor serie con buscador;
- Perfil (datos corporales e IMC, ajustes, copia de seguridad);
- libras e inglés.

**Architecture:** igual que en la fase 4.
- La lógica pura va en `src/domain`, los casos de uso en `src/services` (con pruebas sobre better-sqlite3), y las pantallas en `src/ui/screens`, que usan hooks de `src/ui/hooks`.
- Las rutas de `app/` son finas.
- La interfaz nunca importa `src/db`, `src/backup` ni expo-sqlite. La única excepción es que la copia de seguridad entra por un servicio.

**Tech Stack:** Expo SDK 58, Expo Router, React Native 0.88, TypeScript estricto, expo-sqlite, react-native-svg (gráfica), expo-file-system + expo-sharing + expo-document-picker (copia de seguridad), expo-localization (idioma), Jest.

**Spec:** `docs/superpowers/specs/2026-12-09-gym-app-design.md` (§5.3, §5.4, §5.5, §5.7, §5.8, §6 Idiomas y §8). Bocetos: `docs/design/screenshots/Historial.png` y `Estadisticas.png`. Perfil no tiene boceto: se usa el esbozo de texto de la Tarea 4.

## Decisiones (2026-12-10)

- **Récord = mejor serie** (lo pidió el autor). Cada ejercicio guarda el peso más alto levantado y a cuántas repeticiones. Se calcula a partir de las series registradas, sin tabla nueva.
  - **Peso × reps:** la serie de más peso. Si hay empate, gana la de más repeticiones.
  - **Peso corporal:** la serie de más repeticiones. Si hay empate, gana la de más lastre.
  - **Tiempo:** la duración más larga.
  - **Cardio:** la distancia más larga.
  - Solo cuentan series completadas y no de calentamiento, y las sub-series de drop set no cuentan.
- **Aviso de récord:** al pulsar "Siguiente ejercicio" o "Terminar", si la mejor serie de ese ejercicio en este entreno supera al récord anterior, sale un aviso discreto que se cierra solo a los 3 s (por ejemplo "Nuevo récord: 85 kg × 6"). No bloquea ni pide toques.
- **Dónde se ven los récords:** en Perfil → "Récords", una lista con buscador por nombre de ejercicio. Al tocar uno se abre su pantalla de estadísticas. La ficha del ejercicio enlaza también a sus estadísticas.
- **Corregir sesiones pasadas:** se reutiliza la pantalla del entreno en modo edición, sin cronómetro.
  - Se pueden cambiar valores, tipos de serie, añadir o borrar series y quitar ejercicios.
  - No se pueden añadir ejercicios nuevos a una sesión pasada.
  - La sesión se puede borrar, con confirmación.
- **Unidades:** kg y lb.
  - Siempre se guarda en kg. Solo cambian lo que se muestra y el salto de los botones − y +.
  - Salto por defecto: 2,5 kg; al cambiar a lb pasa a 5 lb.
  - Los pesos en lb se muestran con un decimal como máximo, quitando el ",0".
- **Idioma:** español e inglés.
  - Por defecto se sigue el idioma del móvil: inglés si no es español. En Perfil se puede elegir "Sistema", "Español" o "English".
  - En inglés, los ejercicios usan `name_en` e `instructions_en`.
  - Los ejercicios propios conservan el nombre que les dio el usuario.
- **Ajuste de descanso:** desaparece `defaultRestS` de los ajustes, porque ya no hay temporizador. La columna `rest_s` de las rutinas se queda en la base de datos sin uso.

## Global Constraints

- Sin teclado salvo en el buscador de récords y en el nombre de rutina, que ya existía. Los datos corporales se ajustan con − y +.
- Colores solo con `useTheme()`. La lima nunca se usa como color de texto. Áreas táctiles de al menos 44 px. Números tabulares en cifras.
- Todo texto visible pasa por `t()`. Toda clave nueva existe en `es` y en `en`: lo comprueba un test.
- Las capas las vigila el lint. Una pantalla no importa `src/db`, `src/backup` ni expo-sqlite.
- **Commits:**
  - convencionales y sin ninguna atribución a IA (ni Co-Authored-By);
  - se añaden los archivos por ruta explícita;
  - no se hace push ni se toca main.
- **Verificación de cada tarea:**
  - `npx tsc --noEmit`, `npm run lint`, `npx prettier --check .`, `npx jest`;
  - `npx expo export --platform android --output-dir <tmp fuera del repo>`, borrando la salida después.
- Para instalar paquetes se usa `npx expo install <pkg>`. Tiene que bastar con `npm install` sin `--force`.

## Review Focus

1. **Sesión pasada editada:** si se corrige una sesión antigua, el "Anterior", la sugerencia y los récords de entrenos posteriores se recalculan con los datos nuevos. Nada se queda en caché obsoleto.
2. **Cambio kg ↔ lb:**
   - Cambiar de unidad no altera ningún dato guardado.
   - Un peso introducido en lb (por ejemplo 135 lb) se muestra igual al volver a abrirlo, sin derivas por redondeo.
   - El salto de lb es exacto: 5 lb, no 2,27 kg redondeado.
3. **Importar una copia:**
   - Un archivo inválido o de otra app muestra un error claro y no toca los datos.
   - Antes de importar se pide confirmación, porque reemplaza todo.
   - Si hay un entreno en curso, se avisa.
4. **Calendario:**
   - Cambio de mes, meses sin entrenos y el día de hoy.
   - La semana empieza en lunes.
   - Fechas en hora local: un entreno a las 23:30 cuenta en su día, no en el siguiente.
5. **Récords con datos raros:**
   - Ejercicios sin series completadas no aparecen.
   - Los empates se resuelven como dice la regla.
   - Los ejercicios de peso corporal sin lastre muestran solo las repeticiones.

---

### Task 1: Servicios de historial, récords, estadísticas y perfil

**Files:**
- Create:
  - `src/domain/records.ts` + test;
  - `src/services/history.ts` + test;
  - `src/services/records.ts` + test;
  - `src/services/stats.ts` + test.
- Modify:
  - `src/services/settings.ts`: añadir `bodyWeightKg: number | null`, `heightCm: number | null` y `language: 'system' | 'es' | 'en'`, y quitar `defaultRestS`;
  - `src/services/workout.ts`: aviso de récord y modo edición;
  - `src/db/workoutRepo.ts` (consultas nuevas);
  - `src/services/index.ts`.

**Interfaces (produce):**
- `bestSet(type: ExerciseType, sets: LoggedSet[]): LoggedSet | null`, en `src/domain/records.ts`, con las reglas de "Récord" de las Decisiones.
- `listMonthWorkouts(db, year: number, month: number /*1-12*/): Promise<{ days: number[]; sessions: SessionSummary[] }>`.
  - `SessionSummary = { id; name: string /* rutina o "Entreno libre" */; startedAt: string; durationMin: number | null; exerciseCount: number }`.
  - Solo entrenos terminados, en hora local y ordenados de más reciente a más antiguo.
- `deleteWorkoutSession(db, id)`: rechaza borrar el entreno en curso.
- Las escrituras de series (`adjustSet`, `setSetKind`, `addSetLike`, `deleteSet`, `removeExercise`) funcionan también sobre entrenos terminados. `addExercisesToWorkout` sigue rechazándolos.
- `listRecords(db, query?: string): Promise<RecordRow[]>`.
  - `RecordRow = { exerciseId; name; type; best: { weightKg: number | null; reps: number | null; durationS: number | null; distanceM: number | null }; date: string }`.
  - La búsqueda ignora tildes y mayúsculas (reutiliza `name_search`) y el orden es alfabético.
- `exerciseRecordAfter(db, workoutExerciseId): Promise<{ isNew: boolean; best: RecordRow['best'] } | null>`: compara la mejor serie de ese ejercicio en el entreno con las de todos los entrenos anteriores.
- `getExerciseStatsView(db, exerciseId): Promise<ExerciseStatsView>`, que contiene:
  - el tipo;
  - `series` por sesión para tres métricas: `oneRm`, `maxWeight` y `volume` (en el resto de tipos, la métrica principal de `exerciseStats`);
  - `change8w`, la diferencia de la métrica principal entre la última sesión y la primera de las últimas 8 semanas;
  - las tres fichas (peso máx., mejor serie, volumen de la última sesión);
  - `lastSessions`: las 5 más recientes, como texto compacto `"62,5 × 8 · 8 · 7"`, que se formatea en la interfaz a partir de los números.
- Ajustes:
  - el salto por defecto según la unidad (`5 lb` = `2.26796185 kg`);
  - `updateAppSettings({ unit })` ajusta el salto si sigue en el valor por defecto de la otra unidad.

- [ ] Tests primero en cada archivo de servicio:
  - **Historial:** días y sesiones del mes, el límite de medianoche en hora local y el borrado de sesión.
  - **Récords:** las reglas y empates, la búsqueda con y sin tildes, y que no salgan ejercicios sin series.
  - **Aviso de récord:** la primera vez es nuevo, al igualarlo no lo es y al superarlo sí.
  - **Estadísticas:** las tres series de valores, `change8w` y `lastSessions`.
  - **Ajustes:** valores inválidos y el salto al cambiar de unidad.
  - **Edición:** editar una serie de un entreno terminado cambia el "Anterior" del entreno siguiente.
- [ ] Implementar, verificar y hacer commit.

### Task 2: Historial y edición de sesiones

**Files:**
- `app/(tabs)/historial.tsx`
- `app/sesion/[id].tsx`
- `src/ui/screens/HistoryScreen.tsx`
- `src/ui/history/Calendar.tsx`
- `src/ui/hooks/useHistory.ts`
- `WorkoutScreen` con la prop `mode: 'active' | 'edit'`
- `src/ui/strings.ts`

- **Historial:**
  - Se sigue el boceto `Historial.png`: tarjeta con el calendario (flechas de mes, L–D, días entrenados con relleno lima y texto `onAccent`, hoy con contorno), "N entrenos en {mes}" y la lista de sesiones del mes.
  - Al tocar un día se desplaza o resalta su sesión. Al tocar una sesión se abre `/sesion/[id]`.
- **Modo edición:**
  - En la cabecera va la fecha de la sesión en lugar del cronómetro, y no hay "Siguiente ejercicio" ni "Terminar". Se navega entre ejercicios tocándolos.
  - En el menú ⋯: "Borrar sesión", con confirmación.
  - Los cambios se guardan al momento, como en el entreno en curso.
- [ ] Implementar, verificar y hacer commit.

### Task 3: Estadísticas por ejercicio y aviso de récord

**Files:**
- `app/estadisticas/[id].tsx`
- `src/ui/screens/ExerciseStatsScreen.tsx`
- `src/ui/stats/LineChart.tsx` (react-native-svg, sin librerías de gráficas)
- `src/ui/hooks/useExerciseStats.ts`
- `src/ui/components/Toast.tsx`
- `WorkoutScreen`
- `ExerciseDetailScreen` (enlace "Ver estadísticas")

- **Pantalla:** se sigue el boceto `Estadisticas.png`.
  - Control segmentado 1RM / Peso máx. / Volumen. Solo aparece en ejercicios de peso × reps; en los demás tipos se muestra su métrica principal.
  - Valor grande, más la píldora de cambio en 8 semanas con fondo `tint`.
  - Gráfica de líneas: línea en color `text` y último punto lima con borde.
  - Tres fichas y "Últimas sesiones".
  - Estado vacío: "Aún no hay datos de este ejercicio".
- **Aviso de récord en el entreno:** después de "Siguiente ejercicio" o "Terminar" se llama a `exerciseRecordAfter`. Si `isNew`, se muestra un Toast de 3 s, que no bloquea, más una vibración ligera.
- [ ] Implementar, verificar y hacer commit.

### Task 4: Perfil, récords y copia de seguridad

**Files:**
- `app/(tabs)/perfil.tsx`
- `app/records.tsx`
- `src/ui/screens/ProfileScreen.tsx`
- `src/ui/screens/RecordsScreen.tsx`
- `src/services/backupFiles.ts` (único sitio que toca expo-file-system, expo-sharing y expo-document-picker; llama a `exportBackup` e `importBackup`)
- hooks y strings

Esbozo del Perfil:
```
Perfil
┌ Tus datos ───────────────────┐
│ Peso   72,5 kg        [−][+] │   (paso 0,5 kg / 1 lb)
│ Altura 178 cm         [−][+] │   (paso 1 cm)
│ IMC 22,9 · Normal            │   (sin datos: "Añade peso y altura")
└──────────────────────────────┘
EJERCICIOS
  Récords                      >   → /records (buscador + lista)
AJUSTES
  Unidades          kg | lb        (control segmentado)
  Salto de peso     2,5 kg  >      (hoja: 1 · 1,25 · 2,5 · 5 kg  /  2,5 · 5 · 10 lb)
  Idioma            Sistema >      (hoja: Sistema · Español · English)
COPIA DE SEGURIDAD
  Exportar datos               >   (menú compartir del sistema, archivo traintracker-AAAA-MM-DD.json)
  Importar datos               >   (selector de archivos → confirmación → importa → recarga)
```

- **Récords:**
  - Buscador arriba; filas con nombre, mejor serie ("85 kg × 6", "15 reps + 10 kg", "1:30", "5,2 km") y fecha.
  - Al tocar una fila se abre `/estadisticas/[id]`.
  - Estado vacío.
- **Importar:**
  - Hay que confirmar "Esto reemplaza todos tus datos".
  - Si hay un entreno en curso, el aviso lo dice.
  - Los errores de `BackupError` se traducen a mensajes claros.
- [ ] Tests del servicio `backupFiles`, simulando los módulos de Expo: nombre del archivo, y que un error de importación no deja los datos a medias.
- [ ] Implementar, verificar y hacer commit.

### Task 5: Libras e inglés

**Files:**
- `src/ui/strings.ts` (objeto `en` con las mismas claves, más el test de claves completas)
- `src/ui/i18n.ts` (idioma efectivo: ajuste o `expo-localization`; `t` y fechas según el idioma)
- `src/ui/format.ts` (pesos según la unidad)
- servicios de ejercicios, para devolver el nombre y las instrucciones según el idioma
- steppers de peso

- Todos los textos con peso (entreno, Anterior, sugerencias, editor de rutinas, récords, estadísticas, Inicio) pasan por un único formateador que recibe la unidad.
- Los steppers de peso en lb usan el salto en lb y guardan en kg.
- Las fechas y los nombres de meses y días también se traducen. La semana sigue empezando en lunes.
- Al cambiar el idioma o la unidad en Perfil, todas las pantallas se actualizan sin reiniciar la app.
- [ ] Tests:
  - formateo kg/lb y la ida y vuelta 135 lb → kg → 135 lb;
  - claves `es`/`en` completas;
  - nombre del ejercicio según el idioma.
- [ ] Implementar, verificar y hacer commit.

## Resultado de la ejecución (2026-12-10)

Las cinco tareas están hechas, cada una con su revisión, y hay una revisión final de toda la rama sin fallos graves. Pasan los 338 tests, tsc, lint, prettier y `expo export` para Android. **No se ha probado en un móvil.**

Decisiones tomadas durante la ejecución:
- **Récords:** la primera sesión de un ejercicio no cuenta como récord, y cada ejercicio se anuncia una sola vez por entreno.
- **Modo edición:**
  - "Marcar como hecho" sirve para los ejercicios que se saltaron.
  - Al añadir una serie a una sesión pasada, la serie se crea ya completada.
- **Copia de seguridad:**
  - el menú de compartir del sistema no bloquea la app;
  - se borran las copias viejas de la caché.
- **El aviso de récord** se monta una sola vez en `app/_layout.tsx` y sigue visible al volver a Inicio después de Terminar.

**Pendientes menores:**
- **Libras:**
  - Un peso metido en kg no queda en la rejilla de libras: 60 kg se muestran como 132,3 lb y +5 lb da 137,3. Se podría ajustar al primer toque.
  - Un salto propio en kg, por ejemplo 1,25 kg, se mantiene al cambiar a lb.
  - La ficha "Mejor serie" no muestra la unidad ("80 × 8").
- **Idioma:**
  - El idioma actual se guarda en una variable del módulo que se actualiza en cada render, junto con `useLocale()`. Si se activa React Compiler o se usa `React.memo` con `t()` sin `useLocale()`, el texto podría quedarse desactualizado.
  - Las listas en inglés también se ordenan con la clave de orden española.
- **Arranque, heredado de la fase 4:**
  - falta la pantalla de carga nativa (splash);
  - falta un botón de reintentar en la pantalla de error;
  - hay que cerrar la base de datos si `bootstrap` falla.
