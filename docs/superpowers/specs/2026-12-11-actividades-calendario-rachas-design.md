# Actividades, calendario con planes y rachas

Fecha: 2026-12-11. Rama: `feature/actividades-calendario` (sale de `feature/rediseno`, la versión
oficial). Diseño "Cuaderno de hierro" (`2026-12-10-rediseno-cuaderno-de-hierro.md`) obligatorio para
todo lo visual.

## Por qué

El autor quiere que la app refleje todo lo que entrena, no solo el gym:

- Un partido de fútbol, pádel, vóley, baloncesto o boxeo **también es entrenar**, y hoy no hay dónde
  apuntarlo.
- Quiere **planear** días futuros ("el jueves, Pierna") y que la app se lo recuerde al abrirla, sin
  dar por hecho que entrenó.
- Quiere ver **constancia**: cuánto lleva esta semana, este mes y este año, y una racha.

Es una app personal: la verificación es simple, no hay nadie a quien demostrar nada.

## Objetivos

1. Apuntar **actividades** (deportes que no son levantar peso) en tres toques.
2. **Calendario** donde cada día se puede pulsar: pasado → lo hecho (o "No entrenaste"); futuro →
   planear.
3. **"Hoy toca"** en Inicio cuando hay un plan para hoy.
4. **Rachas** por semanas con objetivo semanal personalizable, y un **resumen** de semana, mes y año.

## No objetivos (por ahora)

- Planes que se repiten ("todos los lunes"). Cada plan es un día suelto.
- Notificaciones o recordatorios fuera de la app.
- Apuntar un entreno de gym con series en un día pasado.
- Calorías, pulso, distancia o mapas en las actividades.
- Exportar a otras apps.

## Anti-objetivos (sería un fracaso aunque funcione)

- Que una actividad aparezca en estadísticas de ejercicios, récords o sugerencias de peso.
- Que la app regañe: nada de mensajes de culpa por un plan no hecho o una racha rota.
- Que algo de esto pueda borrar o alterar entrenos de gym existentes.
- Que apuntar una actividad cueste más de tres toques en el caso normal.

## Enfoque elegido

Se consideraron dos formas de guardar los datos nuevos:

- **A. Tablas nuevas `activities` y `plans`** (elegida por el autor). Los entrenos de gym no cambian;
  calendario, Inicio y rachas juntan las tres fuentes al contar días. Lo existente (estadísticas,
  récords, sobrecarga) no se toca. Coste: los recuentos leen tres sitios.
- B. Meter todo en `workouts` con un campo de tipo. Recuentos más simples, pero cada consulta de
  estadísticas tendría que filtrar, y un descuido mezclaría un partido con los récords.

## Definiciones

- **Día local**: fecha `YYYY-MM-DD` en la zona horaria del móvil (como ya hace el historial).
- **Día entrenado**: un día local con al menos uno de:
  - un entreno de gym terminado (`workouts.finished_at` no nulo) que empezó ese día;
  - una actividad de ese día;
  - un plan de ese día marcado "Ya lo hice".
  Varias cosas el mismo día cuentan como **un** día.
- **Semana**: de lunes a domingo (como "Esta semana" en Inicio).
- **Objetivo semanal**: días por semana, de 1 a 7, por defecto 3. Ajuste en Perfil.
- **Semana cumplida**: días entrenados en esa semana ≥ objetivo actual. El objetivo actual se aplica a
  todas las semanas, también las pasadas (decisión de simplicidad: no se guarda historial de
  objetivos).
- **Racha actual**: número de semanas cumplidas seguidas que terminan en la semana pasada, más 1 si la
  semana en curso ya está cumplida. La semana en curso sin cumplir **no** rompe la racha hasta que
  termina el domingo.
- **Mejor racha**: la racha más larga de toda la historia.
- **Límites**: se cuentan las semanas desde la del primer día entrenado. Las semanas anteriores a
  ese día no existen para la racha.
- **Tiempo entrenado**: suma de la duración de los entrenos de gym (`finished_at − started_at`) más los
  minutos de las actividades. "Ya lo hice" sin actividad no suma tiempo.

## Actividades

### Deportes

Lista fija con clave estable y pictograma propio (mismo lenguaje de los iconos de ejercicio:
silueta gruesa, tinta + acento):

`football` Fútbol · `padel` Pádel · `tennis` Tenis · `basketball` Baloncesto · `volleyball` Vóley ·
`boxing` Boxeo · `martial_arts` Artes marciales · `running` Correr · `cycling` Bici ·
`swimming` Natación · `hiking` Senderismo · `climbing` Escalada · `yoga` Yoga

más **"Otra…"**: el usuario escribe el nombre (máx. 40 caracteres). Los nombres propios ya usados
aparecen en la lista la próxima vez (los más recientes primero, tras los fijos). Comparación sin
distinguir mayúsculas ni acentos, para no duplicar "Surf" y "surf".

"Correr" es carrera fuera del gym; la cinta sigue siendo un ejercicio de rutina.

### Apuntar

Hoja "Apuntar actividad" (hoja inferior del rediseño, con arrastre para cerrar):

1. Rejilla de deportes (chips con pictograma). Al elegir uno se resalta.
2. Duración: stepper de 5 en 5 minutos, de 5 a 600, con escritura a mano al pulsar el número
   (el `EditableNumber` existente). Valor inicial: la última duración usada para ese deporte, o
   60 min.
3. Nota opcional (una línea, máx. 140).
4. Fecha: la del día desde el que se abre (hoy desde Inicio; el día pulsado desde el calendario). No
   se puede apuntar en un día futuro.
5. "Guardar".

Caso normal: deporte → Guardar (la duración ya viene puesta) = **2–3 toques**.

Una actividad se puede **editar** (deporte, duración, nota) y **borrar** desde la hoja del día en el
calendario. Borrar pide confirmación.

### Color

Las actividades usan el **disco blanco** (el de 5 kg / 10 lb de competición): relleno `plateWhite`
con borde de tinta, para distinguirlas de las cuatro familias del gym sin inventar un color nuevo.

## Planes

### Qué es un plan

Un día futuro (o hoy) con **una** cosa prevista: una rutina **o** un deporte. Un solo plan por día.

### Estados

Se derivan, no se escriben salvo dos:

| Estado | Cómo se llega |
| --- | --- |
| **Pendiente** | El día es hoy o futuro y no está cumplido |
| **Cumplido** | Plan de rutina: ese día hay un entreno terminado de esa rutina (empezado desde "Hoy toca" o desde Rutinas, da igual). Plan de deporte: ese día hay una actividad de ese deporte. O el usuario pulsó "Ya lo hice" |
| **Saltado** | El usuario pulsó "Hoy no" |
| **No hecho** | El día ya pasó y no está cumplido ni saltado |

Solo "Ya lo hice" y "Hoy no" se guardan (`status`). El resto se calcula.

Reglas (decisiones del diseñador, para que el estado sea siempre uno):

- **Precedencia**: Cumplido gana a todo. Si el usuario pulsó "Hoy no" y luego entrena esa rutina o
  apunta ese deporte, el plan pasa a Cumplido.
- **Deshacer**: "Ya lo hice" y "Hoy no" se pueden deshacer desde la hoja del día. El plan vuelve
  a Pendiente, o a No hecho si el día ya pasó.
- **Días pasados**: un plan No hecho se puede marcar "Ya lo hice" después, desde la hoja del día.
  Es una app personal y olvidar un toque no debe costar la racha. Lo que no se puede es crear un
  plan nuevo en un día pasado; para eso está "Apuntar actividad".
- **Planes de deporte**: no tienen "Ya lo hice" aparte. Su botón es **Apuntar**, que abre la hoja
  de actividad con el deporte y la duración ya puestos: confirmar es un toque más (Guardar), y así el
  tiempo queda registrado. En un día pasado, la hoja del día ofrece lo mismo. (Aclarado con el autor
  el 2026-12-11.)

### "Hoy toca" (Inicio)

Tarjeta arriba en Inicio, solo si hoy hay un plan **pendiente**:

```
Hoy toca
▌Pierna            6 ejercicios
[ Empezar entreno ]
Ya lo hice   ·   Hoy no
```

- Plan de rutina:
  - **Empezar entreno** abre la rutina como "Empezar" en Rutinas.
  - **Ya lo hice** marca el plan como hecho: el día cuenta como entrenado, sin series y sin tiempo.
- Plan de deporte:
  - el botón principal es **Apuntar** y abre la hoja de actividad con ese deporte elegido;
  - no hay "Ya lo hice" aparte.
- **Hoy no** marca el plan como saltado y la tarjeta desaparece. Se puede deshacer desde el
  calendario.

La tarjeta no aparece si ya hay un entreno en curso (se muestra el entreno en curso, como hoy).

### Gestionar planes

Desde el calendario, en un día de hoy o futuro:

- **Sin plan**: "Planear" → elegir rutina (lista de rutinas) o deporte (rejilla de deportes).
- **Con plan**:
  - **Cambiar**;
  - **Mover a otro día** (elige otro día futuro sin plan);
  - **Quitar**.

Si se borra una rutina, sus planes de hoy y futuros se borran con ella. Los pasados conservan el
nombre que tenía la rutina (columna `routine_name`) y **una copia completa de la rutina**
(columna `routine_snapshot`, JSON con nombre y ejercicios tal como estaban al borrarla), para que
el usuario pueda recuperarla: en la hoja de ese día, **"Copiar rutina"** la crea de nuevo en Rutinas
(los ejercicios que ya no existan se omiten). Petición del autor del 2026-12-11. Un plan pasado de una rutina borrada cuenta
como Cumplido si ese día hubo algún entreno de gym terminado.

## Calendario (Historial)

- Se puede avanzar a meses futuros, hasta 12 meses por delante del actual.
- **Todos los días se pueden pulsar.**
- Aspecto de cada día:

| Día | Aspecto |
| --- | --- |
| Entrenado (gym) | Disco relleno del color de su familia (como ahora) |
| Entrenado solo con actividad | Disco blanco con borde de tinta |
| Con plan pendiente (hoy o futuro) | Aro (solo borde) del color del plan: familia de la rutina, o tinta para un plan de deporte |
| Plan no hecho (pasado) | Aro gris (`muted`), discreto |
| Saltado / sin nada | Número solo |
| Hoy | Contorno de hoy actual, combinable con lo anterior |

Si un día tiene gym y actividad, manda el color del gym (familia), con un punto blanco pequeño que
indica "también hubo actividad".

- **Hoja del día** al pulsar (hoja inferior, título "Martes 9 de diciembre"):
  - **Pasado u hoy**:
    - entrenos de gym (fila con nombre y duración, toca → sesión como ahora);
    - actividades (fila con pictograma, deporte y minutos, toca → editar);
    - el plan del día si lo hubo, con su estado.
    - Si no hay nada: **"No entrenaste este día"**.
    - Siempre: botón **"Apuntar actividad"** para ese día.
  - **Futuro**: el plan del día y sus acciones (ver "Gestionar planes"), o "Planear".
  - **Hoy**: lo del pasado más las acciones del plan.
- La lista "Sesiones" de debajo del calendario se queda como está.

## Rachas y resumen

### Inicio, "Esta semana"

- El encabezado pasa de "2 entrenos" a **"2 de 3"** (días entrenados de objetivo).
- Si la racha actual es ≥ 1, añade **"Racha: 5 semanas"**.
- El estante de siete días pinta también los días de actividad (disco blanco) y los planes de la
  semana (aro).

### Historial, "Resumen" (encima del calendario)

| | Semana | Mes | Año |
| --- | --- | --- | --- |
| Días entrenados | 2 de 3 | 9 | 41 |
| Tiempo | 2 h 10 min | 11 h 5 min | 52 h |

Debajo:

- **Racha actual: 5 semanas · Mejor: 8**;
- el reparto del mes en una barra de dos tramos: **Gym 7 h · Otras 4 h**.

Mes y año son los naturales en curso (no los del mes que muestra el calendario).

Sin datos: "Aún no hay entrenos este año" en vez de ceros.

### Perfil

Ajuste nuevo **"Días por semana"**: selector de 1 a 7, por defecto 3. Texto de ayuda: "Tu racha
cuenta las semanas en que llegas a este número."

## Datos

### Migración (versión de esquema 3)

```sql
CREATE TABLE activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,              -- día local YYYY-MM-DD
  sport TEXT NOT NULL,            -- clave fija, o 'custom'
  custom_name TEXT,               -- solo con sport = 'custom'
  duration_min INTEGER NOT NULL,  -- 5..600
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_activities_day ON activities(day);

CREATE TABLE plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL UNIQUE,       -- un plan por día
  routine_id INTEGER REFERENCES routines(id) ON DELETE SET NULL,
  routine_name TEXT,              -- copia del nombre al planear (se actualiza si se renombra)
  routine_snapshot TEXT,          -- JSON de la rutina, escrito al borrarla (solo planes pasados)
  sport TEXT,                     -- plan de deporte: clave fija o 'custom'
  custom_name TEXT,
  status TEXT,                    -- null | 'done' | 'skipped'
  created_at TEXT NOT NULL
);
```

Exactamente uno de `routine_id` / `sport` viene informado al crear el plan. Al borrar una rutina:

- un servicio borra sus planes futuros y de hoy;
- los pasados quedan con `routine_id` nulo y se muestran como "Rutina borrada".

Ajuste nuevo en `settings`: `weekly_goal` (entero 1–7, por defecto 3).

### Capas

- `src/domain`: lógica pura y probada:
  - día entrenado;
  - semana cumplida;
  - racha actual y mejor;
  - estado de un plan;
  - tiempo total;
  - normalizar nombres de deporte propios.
- `src/db`: repositorios `activityRepo`, `planRepo`.
- `src/services`: casos de uso:
  - apuntar, editar y borrar una actividad;
  - planear, mover, quitar, "Ya lo hice", "Hoy no";
  - resumen de un periodo;
  - días del mes para el calendario (entrenado, actividad, plan).
- `src/ui`: hojas, tarjeta "Hoy toca", resumen. `src/ui` sigue sin importar `src/db`.

### Copia de seguridad

- Las tablas `activities` y `plans` y el ajuste `weekly_goal` entran en la copia.
- Una copia antigua (esquema 1 o 2) sin esas tablas debe importarse bien: tablas ausentes = vacías.
  Importar sigue **reemplazando todo**, como hoy: las actividades y planes del móvil se sustituyen
  por los de la copia (vacíos si es antigua). La pantalla de importar ya avisa de que reemplaza los
  datos. Una prueba fija este comportamiento.
- Una copia nueva importada en una app antigua ya se rechaza por `future_version` (comportamiento
  actual).

## Textos

Todo en español e inglés vía `t()`, con la prueba de paridad existente. Sin mayúsculas de etiqueta ni
puntos medios decorativos (reglas del rediseño). Tono sin culpa: "No entrenaste este día", nunca
"Fallaste".

## Movimiento

Mismas reglas que el resto de la app (`src/ui/motion.ts`, skills expo-animation / animate-expo):

- las hojas suben con la curva de hoja y se cierran arrastrando;
- la tarjeta "Hoy toca" desaparece con un fundido de 150 ms al pulsar "Hoy no";
- vibración de éxito al guardar una actividad y al pulsar "Ya lo hice";
- los números del resumen no se animan.

## Pruebas

- Dominio:
  - racha con objetivo 1 y 7;
  - semana en curso sin cumplir que no rompe;
  - cambio de año a mitad de semana;
  - varias cosas el mismo día cuentan uno;
  - estados del plan en cada caso de la tabla.
- Servicios (better-sqlite3):
  - CRUD de actividades y planes;
  - un plan por día;
  - borrar una rutina con planes pasados y futuros;
  - mover un plan a un día ocupado (error);
  - resumen de semana, mes y año con gym y actividades mezclados.
- Copia: exportar e importar con las tablas nuevas; importar una copia de esquema 2.
- Que las actividades no aparecen en estadísticas de ejercicios ni récords.

## Lo que queda al constructor

- Dibujo exacto de los 13 pictogramas de deporte (estilo de `src/ui/icons`).
- Disposición fina de la hoja del día y del resumen dentro de las reglas del rediseño.
- Nombres de funciones y archivos dentro de la estructura indicada.
